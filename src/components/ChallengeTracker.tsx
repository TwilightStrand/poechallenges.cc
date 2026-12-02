"use client";

import { useRouter } from "next/navigation";
import {
	type ReactNode,
	useCallback,
	useEffect,
	useMemo,
	useState,
} from "react";
import * as v from "valibot";
import { useAuth } from "@/hooks/useAuth";
import { type FilteredChallenge, useFilters } from "@/hooks/useFilters";
import { useProgress } from "@/hooks/useProgress";
import { importTarget, type LeagueOption } from "@/lib/league-routes";
import { useProgressHistory } from "@/hooks/useProgressHistory";
import type { ChallengeGuide, League, LeagueGuide } from "@/schemas";
import { PlayerProgressSchema } from "@/schemas";
import { BookmarkletInfo } from "./BookmarkletInfo";
import { ChallengeList } from "./ChallengeList";
import styles from "./ChallengeTracker.module.css";
import { FilterBar } from "./FilterBar";
import { Footer } from "./Footer";
import { GuideCredit } from "./GuideCredit";
import { Header } from "./Header";
import { ImportModal } from "./ImportModal";
import { OverallProgress } from "./OverallProgress";

function payloadLeagueId(json: string): string | undefined {
	const parsed: unknown = JSON.parse(json);
	return typeof parsed === "object" &&
		parsed !== null &&
		"leagueId" in parsed &&
		typeof parsed.leagueId === "string"
		? parsed.leagueId
		: undefined;
}

interface ChallengeTrackerProps {
	league: League;
	guide?: LeagueGuide;
	leagueOptions: LeagueOption[];
	homeHref: string;
	fallback: ReactNode;
}

export function ChallengeTracker({
	league: currentLeague,
	guide: currentGuide,
	leagueOptions,
	homeHref,
	fallback,
}: ChallengeTrackerProps) {
	const router = useRouter();
	const setLeague = useCallback(
		(id: string) => {
			const option = leagueOptions.find((o) => o.id === id);
			if (option) router.push(option.href);
		},
		[leagueOptions, router],
	);

	const { user, isLoggedIn, loginGithub, loginPoe, loginDev, logout } =
		useAuth();

	const {
		isLoaded,
		toggleSubtask,
		updateCounter,
		updateSubtaskCounter,
		importProgress,
		completedCount,
		getProgress,
		savedCompletion,
	} = useProgress(currentLeague, isLoggedIn);

	const progressHistory = useProgressHistory(
		currentLeague.id,
		isLoggedIn,
		savedCompletion,
	);

	const {
		searchQuery,
		setSearchQuery,
		showCompleted,
		toggleCompleted,
		sortBy,
		setSortBy,
		filterAndSort,
	} = useFilters();

	const [importData, setImportData] = useState<string | null>(null);

	// Build guide lookup map
	const guideMap = useMemo(() => {
		const map = new Map<number, ChallengeGuide>();
		if (currentGuide) {
			for (const g of currentGuide.challenges) {
				map.set(g.challengeId, g);
			}
		}
		return map;
	}, [currentGuide]);

	// Build filtered challenge list
	const filteredChallenges = useMemo(() => {
		const items: FilteredChallenge[] = currentLeague.challenges.map((c) => ({
			challenge: c,
			guide: guideMap.get(c.id),
			progress: getProgress(c.id),
		}));
		return filterAndSort(items);
	}, [currentLeague, guideMap, getProgress, filterAndSort]);

	// Check for bookmarklet import via URL hash
	useEffect(() => {
		if (typeof window === "undefined") return;

		const hash = window.location.hash;
		if (hash.startsWith("#import=")) {
			const encoded = hash.slice("#import=".length);
			try {
				const decoded = decodeURIComponent(encoded);
				const target = importTarget(
					payloadLeagueId(decoded),
					currentLeague.id,
					leagueOptions,
				);
				if (target.kind === "other") {
					router.replace(`${target.href}${hash}`);
					return;
				}
				if (target.kind === "current") setImportData(decoded);
				setTimeout(() =>
					history.replaceState(
						null,
						"",
						window.location.pathname + window.location.search,
					),
				);
			} catch {
				// Invalid import data
			}
		}
	}, [currentLeague.id, leagueOptions, router]);

	const handleConfirmImport = useCallback(() => {
		if (!importData) return;
		try {
			const parsed = JSON.parse(importData);
			const result = v.safeParse(PlayerProgressSchema, parsed);
			if (result.success) {
				importProgress(result.output);
			}
		} catch {
			// Invalid JSON
		}
		setImportData(null);
	}, [importData, importProgress]);

	const handleCancelImport = useCallback(() => {
		setImportData(null);
	}, []);

	if (!isLoaded) {
		return fallback;
	}

	return (
		<main className="mx-auto max-w-4xl px-4 py-8">
			<div className={`${styles.panel} rounded-lg overflow-hidden`}>
				<Header
					league={currentLeague}
					homeHref={homeHref}
					leagues={leagueOptions}
					onLeagueChange={setLeague}
					user={user}
					onLoginGithub={loginGithub}
					onLoginDev={loginDev}
					onLinkPoe={loginPoe}
					onLogout={logout}
				/>

				<OverallProgress
					completedCount={completedCount}
					totalCount={currentLeague.challenges.length}
					rewards={currentLeague.rewards}
					history={progressHistory}
				/>

				<GuideCredit
					contributors={currentGuide?.contributors ?? []}
					lastUpdated={currentGuide?.lastUpdated}
				/>

				<div className={styles.separator} />

				<div className="px-4 py-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
					<FilterBar
						searchQuery={searchQuery}
						onSearchChange={setSearchQuery}
						showCompleted={showCompleted}
						onToggleCompleted={toggleCompleted}
						sortBy={sortBy}
						onSortChange={(s) =>
							setSortBy(s as "default" | "difficulty" | "completion")
						}
					/>
					<BookmarkletInfo />
				</div>

				<div className={styles.separator} />

				<div className="p-2 space-y-0.5">
					<ChallengeList
						items={filteredChallenges}
						onToggleSubtask={toggleSubtask}
						onSetCounter={updateCounter}
						onSetSubtaskCounter={updateSubtaskCounter}
						leagueName={currentLeague.name}
						ninjaLeague={currentLeague.ninjaLeague ?? currentLeague.name}
						leagueId={currentLeague.id}
						isLoggedIn={isLoggedIn}
						firstCompletedAt={progressHistory?.firstCompletedAt}
					/>
				</div>

				<div className={styles.separator} />

				<Footer />
			</div>

			{filteredChallenges.length === 0 && (
				<div className="mt-12 text-center text-poe-text-dim">
					<p className="text-lg">No challenges match your filters.</p>
					{!showCompleted && (
						<button
							type="button"
							onClick={toggleCompleted}
							className="mt-2 text-poe-gold underline hover:text-poe-gold-bright"
						>
							Show completed challenges
						</button>
					)}
				</div>
			)}

			{importData && (
				<ImportModal
					data={importData}
					onConfirm={handleConfirmImport}
					onCancel={handleCancelImport}
				/>
			)}
		</main>
	);
}
