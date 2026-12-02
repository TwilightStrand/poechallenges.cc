"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as v from "valibot";
import {
	createDefaultProgress,
	loadProgress,
	recalculateChallenge,
	saveProgress,
} from "@/lib/progress-store";
import {
	type ChallengeProgress,
	type League,
	type PlayerProgress,
	PlayerProgressSchema,
} from "@/schemas";

const ServerProgressSchema = v.object({
	progress: v.nullish(PlayerProgressSchema),
});

function hasServerRow(data: unknown): boolean {
	return (
		typeof data === "object" &&
		data !== null &&
		"progress" in data &&
		data.progress !== null &&
		data.progress !== undefined
	);
}

function findSubtaskTarget(
	league: League,
	challengeId: number,
	subtaskId: string,
): number | undefined {
	return league.challenges
		.find((c) => c.id === challengeId)
		?.subtasks.find((s) => s.id === subtaskId)?.counterTarget;
}

function completionKey(progress: PlayerProgress): string {
	const completed = progress.challenges
		.filter((c) => c.isComplete)
		.map((c) => c.challengeId)
		.sort((a, b) => a - b)
		.join(",");
	return `${progress.leagueId}:${completed}`;
}

export function useProgress(league: League, isLoggedIn: boolean) {
	const [progress, setProgress] = useState<PlayerProgress>(() =>
		createDefaultProgress(league),
	);
	const [isLoaded, setIsLoaded] = useState(false);
	const [savedCompletion, setSavedCompletion] = useState<string | null>(null);
	const saveTimeoutRef = useRef<ReturnType<typeof setTimeout>>(undefined);
	const serverRowUnreadable = useRef(false);

	// Load progress: from API if logged in, localStorage otherwise
	useEffect(() => {
		serverRowUnreadable.current = false;
		if (isLoggedIn) {
			const applyLoaded = (loaded: PlayerProgress) => {
				setProgress(loaded);
				setSavedCompletion(completionKey(loaded));
				setIsLoaded(true);
			};
			fetch(`/api/progress?league=${encodeURIComponent(league.id)}`)
				.then((r) => r.json())
				.then((data: unknown) => {
					const parsed = v.safeParse(ServerProgressSchema, data);
					const server = parsed.success ? parsed.output.progress : null;
					if (server && server.leagueId === league.id) {
						applyLoaded(server);
						saveProgress(server);
						return;
					}
					if (hasServerRow(data)) {
						serverRowUnreadable.current = true;
						console.warn(
							`Saved ${league.id} progress on the server couldn't be read; manual changes stay local until the next import.`,
						);
					}
					applyLoaded(loadProgress(league));
				})
				.catch(() => {
					// API failed, fall back to localStorage
					applyLoaded(loadProgress(league));
				});
		} else {
			setProgress(loadProgress(league));
			setIsLoaded(true);
		}
	}, [league, isLoggedIn]);

	// Debounced save — writes to localStorage always, API if logged in
	const debouncedSave = useCallback(
		(newProgress: PlayerProgress) => {
			if (saveTimeoutRef.current) {
				clearTimeout(saveTimeoutRef.current);
			}
			saveTimeoutRef.current = setTimeout(() => {
				// Always save to localStorage (offline fallback)
				saveProgress(newProgress);

				if (isLoggedIn && !serverRowUnreadable.current) {
					fetch("/api/progress", {
						method: "PUT",
						headers: { "Content-Type": "application/json" },
						body: JSON.stringify({
							leagueId: newProgress.leagueId,
							challengeData: newProgress,
						}),
					})
						.then((response) => {
							if (response.ok) setSavedCompletion(completionKey(newProgress));
						})
						.catch(() => {
							// Silent fail — localStorage has the data
						});
				}
			}, 300);
		},
		[isLoggedIn],
	);

	const updateProgress = useCallback(
		(updater: (prev: PlayerProgress) => PlayerProgress) => {
			setProgress((prev) => {
				const next = updater(prev);
				debouncedSave(next);
				return next;
			});
		},
		[debouncedSave],
	);

	const toggleSubtask = useCallback(
		(challengeId: number, subtaskId: string) => {
			updateProgress((prev) => {
				const challenges = prev.challenges.map((cp) => {
					if (cp.challengeId !== challengeId) return cp;

					const updatedSubtasks = cp.subtasks.map((s) => {
						if (s.id !== subtaskId) return s;

						const completed = !s.completed;
						const target = findSubtaskTarget(league, challengeId, subtaskId);
						if (target === undefined) return { ...s, completed };

						// Ticking a counted subtask means its counter is full; unticking
						// resets it, or the row would read "30/30" beside an empty box.
						return { ...s, completed, counter: completed ? target : 0 };
					});

					const updated = { ...cp, subtasks: updatedSubtasks };
					return recalculateChallenge(updated, league);
				});

				return { ...prev, challenges };
			});
		},
		[league, updateProgress],
	);

	const updateCounter = useCallback(
		(challengeId: number, value: number) => {
			updateProgress((prev) => {
				const challenges = prev.challenges.map((cp) => {
					if (cp.challengeId !== challengeId) return cp;
					const updated = { ...cp, completed: value };
					return recalculateChallenge(updated, league);
				});
				return { ...prev, challenges };
			});
		},
		[league, updateProgress],
	);

	const updateSubtaskCounter = useCallback(
		(challengeId: number, subtaskId: string, value: number) => {
			const target = findSubtaskTarget(league, challengeId, subtaskId);
			if (target === undefined) return;

			const next = Math.min(target, Math.max(0, Math.trunc(value)));

			updateProgress((prev) => {
				const challenges = prev.challenges.map((cp) => {
					if (cp.challengeId !== challengeId) return cp;

					const subtasks = cp.subtasks.map((s) =>
						s.id === subtaskId
							? { ...s, counter: next, completed: next >= target }
							: s,
					);
					return recalculateChallenge({ ...cp, subtasks }, league);
				});
				return { ...prev, challenges };
			});
		},
		[league, updateProgress],
	);

	const importProgress = useCallback(
		(incoming: PlayerProgress) => {
			serverRowUnreadable.current = false;
			updateProgress(() => incoming);
		},
		[updateProgress],
	);

	const resetAll = useCallback(() => {
		const fresh = createDefaultProgress(league);
		serverRowUnreadable.current = false;
		setProgress(fresh);
		saveProgress(fresh);
		if (isLoggedIn) {
			fetch("/api/progress", {
				method: "PUT",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					leagueId: league.id,
					challengeData: fresh,
				}),
			})
				.then((response) => {
					if (response.ok) setSavedCompletion(completionKey(fresh));
				})
				.catch(() => {});
		}
	}, [league, isLoggedIn]);

	const completedCount = progress.challenges.filter((c) => c.isComplete).length;

	const getProgress = useCallback(
		(challengeId: number): ChallengeProgress => {
			return (
				progress.challenges.find((c) => c.challengeId === challengeId) ?? {
					challengeId,
					completed: 0,
					isComplete: false,
					subtasks: [],
				}
			);
		},
		[progress],
	);

	return {
		progress,
		isLoaded,
		toggleSubtask,
		updateCounter,
		updateSubtaskCounter,
		importProgress,
		resetAll,
		completedCount,
		getProgress,
		savedCompletion,
	};
}
