import * as v from "valibot";
import type { HistoryPoint, ProgressHistory } from "@/schemas/history";
import { ChallengeProgressSchema } from "@/schemas/progress";

const SnapshotCompletionSchema = v.array(
	v.pick(ChallengeProgressSchema, ["challengeId", "isComplete"]),
);

export interface SnapshotRow {
	challenges: unknown;
	createdAt: Date;
}

export function summarizeHistory(
	rows: SnapshotRow[],
	truncated: boolean,
): ProgressHistory {
	const series: HistoryPoint[] = [];
	const firstCompletedAt: Record<string, string> = {};
	let snapshotCount = 0;
	let lastSnapshotAt: string | null = null;

	for (const row of rows) {
		const parsed = v.safeParse(SnapshotCompletionSchema, row.challenges);
		if (!parsed.success) continue;

		const at = row.createdAt.toISOString();
		const completedIds = new Set<number>();
		for (const challenge of parsed.output) {
			if (challenge.isComplete) completedIds.add(challenge.challengeId);
		}
		for (const id of completedIds) {
			firstCompletedAt[String(id)] ??= at;
		}

		snapshotCount += 1;
		lastSnapshotAt = at;

		if (series.at(-1)?.completedCount !== completedIds.size) {
			series.push({ at, completedCount: completedIds.size });
		}
	}

	return { series, firstCompletedAt, snapshotCount, lastSnapshotAt, truncated };
}
