import * as v from "valibot";
import type { HistoryPoint, ProgressHistory } from "@/schemas/history";
import { ChallengeProgressSchema } from "@/schemas/progress";

const CompletedIdsSchema = v.array(ChallengeProgressSchema.entries.challengeId);
const CompletedCountSchema = v.pipe(
	v.number(),
	v.integer(),
	v.minValue(0),
	v.maxValue(40),
);

export interface SnapshotRow {
	completedIds: unknown;
	completedCount: number;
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
		const ids = v.safeParse(CompletedIdsSchema, row.completedIds);
		const count = v.safeParse(CompletedCountSchema, row.completedCount);
		if (!ids.success || !count.success) continue;

		const at = row.createdAt.toISOString();
		for (const id of ids.output) {
			firstCompletedAt[String(id)] ??= at;
		}

		snapshotCount += 1;
		lastSnapshotAt = at;

		if (series.at(-1)?.completedCount !== count.output) {
			series.push({ at, completedCount: count.output });
		}
	}

	return { series, firstCompletedAt, snapshotCount, lastSnapshotAt, truncated };
}
