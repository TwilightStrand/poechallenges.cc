import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { summarizeHistory } from "@/lib/progress-history";

const day = (n: number) => new Date(Date.UTC(2026, 10, n));

describe("summarizeHistory", () => {
	test("keeps the earliest completion date even after an untick and re-tick", () => {
		const history = summarizeHistory(
			[
				{ completedIds: [1], completedCount: 1, createdAt: day(1) },
				{ completedIds: [], completedCount: 0, createdAt: day(2) },
				{ completedIds: [1], completedCount: 1, createdAt: day(3) },
			],
			false,
		);
		assert.equal(history.firstCompletedAt["1"], day(1).toISOString());
	});

	test("collapses saves that didn't change the completed count", () => {
		const history = summarizeHistory(
			[
				{ completedIds: [1], completedCount: 1, createdAt: day(1) },
				{ completedIds: [1], completedCount: 1, createdAt: day(2) },
				{ completedIds: [1, 2], completedCount: 2, createdAt: day(3) },
			],
			false,
		);
		assert.deepEqual(
			history.series.map((point) => point.completedCount),
			[1, 2],
		);
		assert.equal(history.snapshotCount, 3);
	});

	test("skips malformed snapshot rows instead of failing the whole history", () => {
		const history = summarizeHistory(
			[
				{ completedIds: "nope", completedCount: 1, createdAt: day(1) },
				{ completedIds: [1], completedCount: 999, createdAt: day(2) },
				{ completedIds: [2], completedCount: 1, createdAt: day(3) },
			],
			true,
		);
		assert.equal(history.snapshotCount, 1);
		assert.deepEqual(Object.keys(history.firstCompletedAt), ["2"]);
		assert.equal(history.truncated, true);
	});
});
