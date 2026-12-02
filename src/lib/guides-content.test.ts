import assert from "node:assert/strict";
import { test } from "node:test";
import { leagues } from "@/data/leagues";
import { parseLeagueGuide } from "@/lib/guides-content";

test("a bad guide field fails the build naming the section and field", () => {
	const mirage = leagues.mirage;
	assert.ok(mirage);
	const sections = mirage.challenges
		.map(
			(challenge, index) =>
				`## ${challenge.name}\ndifficulty: easy${index === 0 ? "\ncategory: nope" : ""}\n\nTip.`,
		)
		.join("\n\n");
	const first = mirage.challenges[0];
	assert.ok(first);
	assert.throws(
		() => parseLeagueGuide("mirage", mirage, sections),
		new RegExp(`"${first.name}" has an invalid category`),
	);
});
