import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { leagues } from "@/data/leagues";
import {
	applyImport,
	computeImportDiff,
	importShapeError,
	isEmptyDiff,
} from "@/lib/import-diff";
import { createDefaultProgress } from "@/lib/progress-store";
import type { ImportPayload, League } from "@/schemas";
import { parseImportPayload } from "@/schemas";

function requireLeague(id: string): League {
	const league = leagues[id];
	if (!league) throw new Error(`missing league ${id}`);
	return league;
}

const mirage = requireLeague("mirage");
const options = { fallbackAccountName: "", lastSynced: "2026-01-01T00:00:00Z" };

function payloadFor(
	league: League,
	tick: (challengeId: number, subtaskIndex: number) => boolean,
): ImportPayload {
	return {
		version: 2,
		leagueId: league.id,
		accountName: "Exile",
		challenges: league.challenges.map((challenge, index) => ({
			challengeId: index + 1,
			completed: 0,
			isComplete: false,
			subtasks: challenge.subtasks.map((subtask, si) => ({
				id: subtask.id,
				completed: tick(challenge.id, si),
			})),
		})),
	};
}

const firstAll = mirage.challenges.find(
	(c) => c.type === "all" && c.subtasks.length >= 2,
);
const firstCounter = mirage.challenges.find((c) => c.type === "counter");
const counterSubtask = mirage.challenges
	.flatMap((c) => c.subtasks.map((s) => ({ challenge: c, subtask: s })))
	.find(({ subtask }) => subtask.counterTarget !== undefined);

describe("parseImportPayload", () => {
	test("rejects payloads without version 2 as an outdated bookmarklet", () => {
		const result = parseImportPayload({ leagueId: "mirage", challenges: [] });
		assert.equal(result.ok, false);
		assert.equal(!result.ok && result.outdated, true);
	});

	test("accepts a full v2 payload", () => {
		const result = parseImportPayload(payloadFor(mirage, () => false));
		assert.equal(result.ok, true);
	});

	test("rejects challenges that are not numbered in page order", () => {
		const payload = payloadFor(mirage, () => false);
		const [first, second, ...rest] = payload.challenges;
		assert.ok(first && second);
		const result = parseImportPayload({
			...payload,
			challenges: [second, first, ...rest],
		});
		assert.equal(result.ok, false);
		assert.equal(!result.ok && result.outdated, false);
	});
});

describe("importShapeError", () => {
	test("rejects a partial scrape so missing challenges are not wiped", () => {
		const payload = payloadFor(mirage, () => false);
		const short = { ...payload, challenges: payload.challenges.slice(0, 5) };
		assert.match(importShapeError(short, mirage) ?? "", /Found 5 of 40/);
	});

	test("ignores page subtasks under counter challenges", () => {
		assert.ok(firstCounter);
		const payload = payloadFor(mirage, () => false);
		const index = mirage.challenges.indexOf(firstCounter);
		const target = payload.challenges[index];
		assert.ok(target);
		target.subtasks = [{ id: "x-1", completed: true }];
		assert.equal(importShapeError(payload, mirage), null);
	});
});

describe("applyImport", () => {
	test("derives completion from ticked subtasks, not the page flag", () => {
		assert.ok(firstAll);
		const payload = payloadFor(mirage, () => false);
		const index = mirage.challenges.indexOf(firstAll);
		const scraped = payload.challenges[index];
		assert.ok(scraped);
		scraped.isComplete = true;
		const applied = applyImport(payload, mirage, options);
		assert.equal(applied.challenges[index]?.isComplete, false);
	});

	test("keeps a counter challenge the page marks complete when its count did not scrape", () => {
		assert.ok(firstCounter);
		const payload = payloadFor(mirage, () => false);
		const index = mirage.challenges.indexOf(firstCounter);
		const scraped = payload.challenges[index];
		assert.ok(scraped);
		scraped.isComplete = true;
		const applied = applyImport(payload, mirage, options);
		assert.equal(applied.challenges[index]?.isComplete, true);
		assert.equal(applied.challenges[index]?.completed, firstCounter.required);
	});

	test("caps subtask counters at their target and marks them done", () => {
		assert.ok(counterSubtask?.subtask.counterTarget);
		const { challenge, subtask } = counterSubtask;
		const target = subtask.counterTarget;
		const payload = payloadFor(mirage, () => false);
		const index = mirage.challenges.indexOf(challenge);
		const si = challenge.subtasks.indexOf(subtask);
		const scraped = payload.challenges[index]?.subtasks[si];
		assert.ok(scraped && target);
		scraped.counter = target * 10;
		const applied = applyImport(payload, mirage, options);
		const saved = applied.challenges[index]?.subtasks[si];
		assert.equal(saved?.counter, target);
		assert.equal(saved?.completed, true);
	});
});

describe("computeImportDiff", () => {
	test("re-importing the same page reports nothing new", () => {
		const applied = applyImport(
			payloadFor(mirage, () => true),
			mirage,
			options,
		);
		const diff = computeImportDiff(
			{ kind: "stored", progress: applied },
			applied,
			mirage,
		);
		assert.equal(isEmptyDiff(diff), true);
	});

	test("lists unticked subtasks as regressions because the page wins", () => {
		assert.ok(firstAll);
		const before = applyImport(
			payloadFor(mirage, () => true),
			mirage,
			options,
		);
		const after = applyImport(
			payloadFor(mirage, (id, si) => !(id === firstAll.id && si === 0)),
			mirage,
			options,
		);
		const diff = computeImportDiff(
			{ kind: "stored", progress: before },
			after,
			mirage,
		);
		assert.ok(diff.regressions.length > 0);
	});

	test("a first import counts completions from zero", () => {
		const applied = applyImport(
			payloadFor(mirage, () => true),
			mirage,
			options,
		);
		const diff = computeImportDiff({ kind: "none" }, applied, mirage);
		assert.equal(diff.completedBefore, 0);
		assert.equal(diff.baseline, "none");
		assert.ok(
			diff.completedAfter >
				createDefaultProgress(mirage).challenges.filter((c) => c.isComplete)
					.length,
		);
	});
});
