import type { ImportPayload, PlayerProgress } from "@/schemas";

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

export interface ImportDiff {
	firstImport: boolean;
	completedBefore: number;
	completedAfter: number;
	total: number;
	completedChallenges: ChallengeRef[];
	completedSubtasks: SubtaskRef[];
	counterIncreases: CounterChange[];
	regressions: Regression[];
}

export function payloadToProgress(
	payload: ImportPayload,
	lastSynced: string,
): PlayerProgress {
	return {
		leagueId: payload.leagueId,
		accountName: payload.accountName,
		lastSynced,
		challenges: payload.challenges.map((c) => ({
			challengeId: c.challengeId,
			completed: c.completed,
			isComplete: c.isComplete,
			subtasks: c.subtasks.map((s) => ({
				id: s.id,
				completed: s.completed,
				...(s.counter === undefined ? {} : { counter: s.counter }),
			})),
		})),
	};
}

function challengeLabel(challengeId: number, name: string): string {
	return name.trim() || `Challenge ${challengeId}`;
}

export function computeImportDiff(
	previous: PlayerProgress | null,
	incoming: ImportPayload,
): ImportDiff {
	const diff: ImportDiff = {
		firstImport: previous === null,
		completedBefore:
			previous?.challenges.filter((c) => c.isComplete).length ?? 0,
		completedAfter: incoming.challenges.filter((c) => c.isComplete).length,
		total: incoming.challenges.length,
		completedChallenges: [],
		completedSubtasks: [],
		counterIncreases: [],
		regressions: [],
	};

	for (const inc of incoming.challenges) {
		const prev =
			previous?.challenges.find((c) => c.challengeId === inc.challengeId) ??
			null;
		const challengeName = challengeLabel(inc.challengeId, inc.name);
		const ref = { challengeId: inc.challengeId, name: challengeName };
		const wasComplete = prev?.isComplete ?? false;

		if (inc.isComplete && !wasComplete) diff.completedChallenges.push(ref);
		if (!inc.isComplete && wasComplete) {
			diff.regressions.push({ kind: "challenge", ...ref });
		}

		if (inc.subtasks.length === 0) {
			const from = prev?.completed ?? 0;
			const change = {
				challengeId: inc.challengeId,
				challengeName,
				subtaskId: null,
				name: challengeName,
				from,
				to: inc.completed,
			};
			if (inc.completed > from && !(inc.isComplete && !wasComplete)) {
				diff.counterIncreases.push(change);
			}
			if (inc.completed < from && !(wasComplete && !inc.isComplete)) {
				diff.regressions.push({ kind: "counter", ...change });
			}
			continue;
		}

		for (const sub of inc.subtasks) {
			const prevSub = prev?.subtasks.find((s) => s.id === sub.id);
			const wasDone = prevSub?.completed ?? false;
			const subRef = {
				challengeId: inc.challengeId,
				challengeName,
				subtaskId: sub.id,
				name: sub.name.trim() || sub.id,
			};

			if (sub.completed && !wasDone) diff.completedSubtasks.push(subRef);
			if (!sub.completed && wasDone) {
				diff.regressions.push({ kind: "subtask", ...subRef });
			}

			if (sub.counter === undefined) continue;
			const from = prevSub?.counter ?? 0;
			const change = { ...subRef, from, to: sub.counter };
			if (sub.counter > from && !(sub.completed && !wasDone)) {
				diff.counterIncreases.push(change);
			}
			if (sub.counter < from && !(wasDone && !sub.completed)) {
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
	if (diff.firstImport) {
		return `${header}\nFirst sync for this league. Later syncs will list what changed.`;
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
