import { recalculateChallenge } from "@/lib/progress-store";
import type { ImportPayload, League, PlayerProgress } from "@/schemas";

export interface ChallengeRef {
	challengeId: number;
	name: string;
}

export interface SubtaskRef {
	challengeId: number;
	challengeName: string;
	subtaskId: string;
	name: string;
}

export interface CounterChange {
	challengeId: number;
	challengeName: string;
	subtaskId: string | null;
	name: string;
	from: number;
	to: number;
}

export type Regression =
	| ({ kind: "challenge" } & ChallengeRef)
	| ({ kind: "subtask" } & SubtaskRef)
	| ({ kind: "counter" } & CounterChange);

export type ImportBaseline =
	| { kind: "stored"; progress: PlayerProgress }
	| { kind: "none" }
	| { kind: "unreadable" };

export interface ImportDiff {
	baseline: ImportBaseline["kind"];
	completedBefore: number;
	completedAfter: number;
	total: number;
	completedChallenges: ChallengeRef[];
	completedSubtasks: SubtaskRef[];
	counterIncreases: CounterChange[];
	regressions: Regression[];
}

export function importShapeError(
	payload: ImportPayload,
	league: League,
): string | null {
	const retry =
		"The challenges page didn't load fully. Wait for it to finish loading and click PoE Import again.";
	if (payload.challenges.length !== league.challenges.length) {
		return `${retry} (Found ${payload.challenges.length} of ${league.challenges.length} ${league.name} challenges.)`;
	}
	for (const [index, def] of league.challenges.entries()) {
		if (def.subtasks.length === 0) continue;
		const found = payload.challenges[index]?.subtasks.length ?? 0;
		if (found !== def.subtasks.length) {
			return `${retry} (${def.name} has ${found} subtasks on the page; the tracker expects ${def.subtasks.length}. If this keeps happening, the tracker's data for ${league.name} may be out of date.)`;
		}
	}
	return null;
}

export function applyImport(
	payload: ImportPayload,
	league: League,
	options: { fallbackAccountName: string; lastSynced: string },
): PlayerProgress {
	return {
		leagueId: league.id,
		accountName: payload.accountName || options.fallbackAccountName,
		lastSynced: options.lastSynced,
		challenges: league.challenges.map((def, index) => {
			const scraped = payload.challenges[index];
			const scrapedCount = scraped?.completed ?? 0;
			const pageSaysDone = scraped?.isComplete ?? false;
			return recalculateChallenge(
				{
					challengeId: def.id,
					completed:
						def.type === "counter" && pageSaysDone
							? Math.max(scrapedCount, def.required)
							: scrapedCount,
					isComplete: false,
					subtasks: def.subtasks.map((sub, si) => {
						const s = scraped?.subtasks[si];
						const done = s?.completed ?? false;
						if (s?.counter === undefined || sub.counterTarget === undefined) {
							return { id: sub.id, completed: done };
						}
						const counter = Math.min(sub.counterTarget, s.counter);
						return {
							id: sub.id,
							completed: done || counter >= sub.counterTarget,
							counter,
						};
					}),
				},
				league,
			);
		}),
	};
}

export function computeImportDiff(
	baseline: ImportBaseline,
	applied: PlayerProgress,
	league: League,
): ImportDiff {
	const previous = baseline.kind === "stored" ? baseline.progress : null;
	const diff: ImportDiff = {
		baseline: baseline.kind,
		completedBefore:
			previous?.challenges.filter((c) => c.isComplete).length ?? 0,
		completedAfter: applied.challenges.filter((c) => c.isComplete).length,
		total: league.challenges.length,
		completedChallenges: [],
		completedSubtasks: [],
		counterIncreases: [],
		regressions: [],
	};

	for (const def of league.challenges) {
		const next = applied.challenges.find((c) => c.challengeId === def.id);
		if (!next) continue;
		const prev =
			previous?.challenges.find((c) => c.challengeId === def.id) ?? null;
		const ref = { challengeId: def.id, name: def.name };
		const wasComplete = prev?.isComplete ?? false;
		const becameComplete = next.isComplete && !wasComplete;
		const becameIncomplete = !next.isComplete && wasComplete;

		if (becameComplete) diff.completedChallenges.push(ref);
		if (becameIncomplete) diff.regressions.push({ kind: "challenge", ...ref });

		if (def.subtasks.length === 0) {
			const change = {
				challengeId: def.id,
				challengeName: def.name,
				subtaskId: null,
				name: def.name,
				from: prev?.completed ?? 0,
				to: next.completed,
			};
			if (change.to > change.from && !becameComplete) {
				diff.counterIncreases.push(change);
			}
			if (change.to < change.from && !becameIncomplete) {
				diff.regressions.push({ kind: "counter", ...change });
			}
			continue;
		}

		for (const subDef of def.subtasks) {
			const sub = next.subtasks.find((s) => s.id === subDef.id);
			if (!sub) continue;
			const prevSub = prev?.subtasks.find((s) => s.id === subDef.id);
			const wasDone = prevSub?.completed ?? false;
			const subRef = {
				challengeId: def.id,
				challengeName: def.name,
				subtaskId: subDef.id,
				name: subDef.name,
			};
			const ticked = sub.completed && !wasDone;
			const unticked = !sub.completed && wasDone;

			if (ticked) diff.completedSubtasks.push(subRef);
			if (unticked) diff.regressions.push({ kind: "subtask", ...subRef });

			if (sub.counter === undefined) continue;
			const change = {
				...subRef,
				from: prevSub?.counter ?? 0,
				to: sub.counter,
			};
			if (change.to > change.from && !ticked) {
				diff.counterIncreases.push(change);
			}
			if (change.to < change.from && !unticked) {
				diff.regressions.push({ kind: "counter", ...change });
			}
		}
	}

	return diff;
}

export function isEmptyDiff(diff: ImportDiff): boolean {
	return (
		diff.completedChallenges.length === 0 &&
		diff.completedSubtasks.length === 0 &&
		diff.counterIncreases.length === 0 &&
		diff.regressions.length === 0
	);
}

export function formatTimeAgo(iso: string, now: Date = new Date()): string {
	const then = new Date(iso).getTime();
	if (Number.isNaN(then)) return "unknown";
	const minutes = Math.floor((now.getTime() - then) / 60_000);
	if (minutes < 1) return "just now";
	if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
	const hours = Math.floor(minutes / 60);
	if (hours < 48) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
	const days = Math.floor(hours / 24);
	return `${days} days ago`;
}

export function describeRegression(r: Regression): string {
	if (r.kind === "challenge") return `${r.name} is no longer complete`;
	if (r.kind === "subtask") return `${r.challengeName}: ${r.name} unticked`;
	const label = r.subtaskId === null ? r.name : `${r.challengeName}: ${r.name}`;
	return `${label} ${r.from} → ${r.to}`;
}

export function describeCounter(c: CounterChange): string {
	const label = c.subtaskId === null ? c.name : `${c.challengeName}: ${c.name}`;
	return `${label} ${c.from} → ${c.to}`;
}

const MAX_LINES_PER_SECTION = 8;

function section(title: string, lines: string[]): string[] {
	if (lines.length === 0) return [];
	const shown = lines.slice(0, MAX_LINES_PER_SECTION).map((l) => `  - ${l}`);
	const rest = lines.length - shown.length;
	return [
		"",
		`${title} (${lines.length}):`,
		...shown,
		...(rest > 0 ? [`  ...and ${rest} more`] : []),
	];
}

export function formatImportSummary(
	diff: ImportDiff,
	previousSync: string | null,
	now: Date = new Date(),
): string {
	const header = `Synced: ${diff.completedAfter}/${diff.total} challenges complete.`;
	if (diff.baseline === "none") {
		return `${header}\nFirst sync for this league. Later syncs will list what changed.`;
	}
	if (diff.baseline === "unreadable") {
		return `${header}\nYour previous progress for this league couldn't be read, so this sync can't list what changed.`;
	}

	const lines = [
		header,
		previousSync
			? `Previous sync: ${formatTimeAgo(previousSync, now)}.`
			: "Previous sync: unknown.",
	];

	if (isEmptyDiff(diff)) {
		lines.push("", "Nothing new since the previous sync.");
		return lines.join("\n");
	}

	lines.push(
		...section(
			"Newly completed",
			diff.completedChallenges.map((c) => c.name),
		),
		...section(
			"New subtasks",
			diff.completedSubtasks.map((s) => `${s.challengeName}: ${s.name}`),
		),
		...section("Counters up", diff.counterIncreases.map(describeCounter)),
		...section("Went backwards", diff.regressions.map(describeRegression)),
	);
	return lines.join("\n");
}
