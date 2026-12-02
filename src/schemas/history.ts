import * as v from "valibot";

const HistoryPointSchema = v.object({
	at: v.pipe(v.string(), v.isoTimestamp()),
	completedCount: v.pipe(v.number(), v.integer(), v.minValue(0)),
});

const ProgressHistorySchema = v.object({
	series: v.array(HistoryPointSchema),
	firstCompletedAt: v.record(
		v.pipe(v.string(), v.regex(/^\d+$/)),
		v.pipe(v.string(), v.isoTimestamp()),
	),
	snapshotCount: v.pipe(v.number(), v.integer(), v.minValue(0)),
	lastSnapshotAt: v.nullable(v.pipe(v.string(), v.isoTimestamp())),
	truncated: v.boolean(),
});

export type HistoryPoint = v.InferOutput<typeof HistoryPointSchema>;
export type ProgressHistory = v.InferOutput<typeof ProgressHistorySchema>;

export { HistoryPointSchema, ProgressHistorySchema };
