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
import { useProgressHistory } from "@/hooks/useProgressHistory";
import {
	applyImport,
	computeImportDiff,
	type ImportBaseline,
	importShapeError,
} from "@/lib/import-diff";
import { importTarget, type LeagueOption } from "@/lib/league-routes";
import type {
	ChallengeGuide,
	ImportParseResult,
	League,
	LeagueGuide,
} from "@/schemas";
import { PlayerProgressSchema, parseImportPayload } from "@/schemas";
import { BookmarkletInfo } from "./BookmarkletInfo";
import { ChallengeList } from "./ChallengeList";
import styles from "./ChallengeTracker.module.css";
import { EmptyChallengeList } from "./EmptyChallengeList";
import { FilterBar } from "./FilterBar";
import { Footer } from "./Footer";
import { GuideCredit } from "./GuideCredit";
import { Header } from "./Header";
import { ImportModal } from "./ImportModal";
import { OverallProgress } from "./OverallProgress";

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
		progress,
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

	const [importResult, setImportResult] = useState<ImportParseResult | null>(
		null,
	);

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

	useEffect(() => {
		const hash = window.location.hash;
		if (!hash.startsWith("#import=")) return;

		let parsed: ImportParseResult;
		try {
			const raw: unknown = JSON.parse(
				decodeURIComponent(hash.slice("#import=".length)),
			);
			parsed = parseImportPayload(raw);
		} catch {
			parsed = {
				ok: false,
				outdated: false,
				error:
					"The import link is damaged and could not be read. Click PoE Import again.",
			};
		}

		if (parsed.ok) {
			const target = importTarget(
				parsed.payload.leagueId,
				currentLeague.id,
				leagueOptions,
			);
			if (target.kind === "other") {
				router.replace(`${target.href}${hash}`);
				return;
			}
			const shapeError =
				target.kind === "current"
					? importShapeError(parsed.payload, currentLeague)
					: `The tracker has no data for league "${parsed.payload.leagueId}", so this import can't be shown.`;
			if (shapeError) {
				parsed = { ok: false, outdated: false, error: shapeError };
			}
		}

		setTimeout(() =>
			history.replaceState(
				null,
				"",
				window.location.pathname + window.location.search,
			),
		);
		setImportResult(parsed);
	}, [currentLeague, leagueOptions, router]);

	const importPlan = useMemo(() => {
		if (!importResult?.ok) return null;
		const stored = v.safeParse(PlayerProgressSchema, progress);
		const baseline: ImportBaseline = stored.success
			? { kind: "stored", progress: stored.output }
			: { kind: "unreadable" };
		const applied = applyImport(importResult.payload, currentLeague, {
			fallbackAccountName: stored.success ? stored.output.accountName : "",
			lastSynced: new Date().toISOString(),
		});
		return {
			applied,
			diff: computeImportDiff(baseline, applied, currentLeague),
			previousSync: stored.success ? (stored.output.lastSynced ?? null) : null,
		};
	}, [importResult, progress, currentLeague]);

	const handleConfirmImport = useCallback(() => {
		if (importPlan) {
			importProgress({
				...importPlan.applied,
				lastSynced: new Date().toISOString(),
			});
		}
		setImportResult(null);
	}, [importPlan, importProgress]);

	const handleCancelImport = useCallback(() => {
		setImportResult(null);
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
						emptyState={
							<EmptyChallengeList
								leagueName={currentLeague.name}
								totalCount={currentLeague.challenges.length}
								completedCount={completedCount}
								searchQuery={searchQuery}
								showCompleted={showCompleted}
								onShowCompleted={toggleCompleted}
								onClearSearch={() => setSearchQuery("")}
							/>
						}
					/>
				</div>

				<div className={styles.separator} />

				<Footer />
			</div>

			{importResult && (
				<ImportModal
					error={importResult.ok ? null : importResult.error}
					plan={importPlan}
					leagueName={currentLeague.name}
					onConfirm={handleConfirmImport}
					onCancel={handleCancelImport}
				/>
			)}
		</main>
	);
}
