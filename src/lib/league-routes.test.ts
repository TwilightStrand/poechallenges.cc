import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { defaultLeague, leagues, safeReturnPath } from "@/data/leagues";
import {
	importTarget,
	leagueMatchKeys,
	leaguePath,
	resolveLeague,
} from "@/lib/league-routes";

const candidates = Object.values(leagues).map((league) => ({
	id: league.id,
	matchKeys: leagueMatchKeys(league),
}));

describe("resolveLeague", () => {
	test("matches the season names the challenge page uses, in any case", () => {
		for (const name of ["covens", "Covens", " COVENS ", "Covens of Umbra"]) {
			assert.equal(resolveLeague(name, candidates)?.id, "coven", name);
		}
	});

	test("does not map Standard or Hardcore variants onto a challenge league", () => {
		for (const name of ["standard", "hardcore covens", ""]) {
			assert.equal(resolveLeague(name, candidates), undefined, name);
		}
	});
});

describe("importTarget", () => {
	const options = Object.values(leagues).map((league) => ({
		id: league.id,
		name: league.name,
		href: leaguePath(league),
		matchKeys: leagueMatchKeys(league),
	}));

	test("sends an import for another league to that league's page", () => {
		assert.deepEqual(importTarget("mirage", "coven", options), {
			kind: "other",
			href: "/poe1/league/mirage",
		});
	});

	test("refuses leagues the tracker has no data for", () => {
		assert.deepEqual(importTarget("standard", "coven", options), {
			kind: "unknown",
		});
	});
});

describe("safeReturnPath", () => {
	test("returns to a known league page after sign-in", () => {
		assert.equal(safeReturnPath("/poe1/league/mirage"), "/poe1/league/mirage");
	});

	test("never redirects off-site or to unknown paths", () => {
		for (const path of [
			"https://evil.example",
			"//evil.example",
			"/poe1/league/nope",
			"/poe1/league/mirage?x=1",
			null,
		]) {
			assert.equal(
				safeReturnPath(path),
				leaguePath(defaultLeague),
				String(path),
			);
		}
	});
});
