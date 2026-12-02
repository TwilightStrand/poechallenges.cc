import * as v from "valibot";

export const IMPORT_PAYLOAD_VERSION = 2;

export const OUTDATED_BOOKMARKLET_MESSAGE =
	'Your PoE Import bookmarklet is out of date. Open the tracker, click "Import from PoE" and drag the new PoE Import link to your bookmarks bar, replacing the old one.';

const ImportSubtaskSchema = v.object({
	id: v.pipe(v.string(), v.minLength(1), v.maxLength(16)),
	completed: v.boolean(),
	counter: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0))),
});

const ImportChallengeSchema = v.object({
	challengeId: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(40)),
	completed: v.pipe(v.number(), v.integer(), v.minValue(0)),
	isComplete: v.boolean(),
	subtasks: v.pipe(
		v.array(ImportSubtaskSchema),
		v.maxLength(50),
		v.check(
			(subtasks) => new Set(subtasks.map((s) => s.id)).size === subtasks.length,
			"Subtask ids must be unique",
		),
	),
});

const ImportPayloadSchema = v.object({
	version: v.literal(IMPORT_PAYLOAD_VERSION),
	leagueId: v.pipe(v.string(), v.minLength(1), v.maxLength(64)),
	accountName: v.pipe(v.string(), v.maxLength(64)),
	challenges: v.pipe(
		v.array(ImportChallengeSchema),
		v.minLength(1),
		v.maxLength(40),
		v.check(
			(challenges) => challenges.every((c, i) => c.challengeId === i + 1),
			"Challenges must be numbered 1, 2, 3, ... in page order",
		),
	),
});

const VersionedSchema = v.object({
	version: v.literal(IMPORT_PAYLOAD_VERSION),
});

export type ImportSubtask = v.InferOutput<typeof ImportSubtaskSchema>;
export type ImportChallenge = v.InferOutput<typeof ImportChallengeSchema>;
export type ImportPayload = v.InferOutput<typeof ImportPayloadSchema>;

export type ImportParseResult =
	| { ok: true; payload: ImportPayload }
	| { ok: false; outdated: boolean; error: string };

export function parseImportPayload(input: unknown): ImportParseResult {
	if (!v.is(VersionedSchema, input)) {
		return { ok: false, outdated: true, error: OUTDATED_BOOKMARKLET_MESSAGE };
	}
	const result = v.safeParse(ImportPayloadSchema, input);
	if (!result.success) {
		const issue = result.issues[0];
		const path = issue ? v.getDotPath(issue) : null;
		return {
			ok: false,
			outdated: false,
			error: `Invalid import data${path ? ` at ${path}` : ""}: ${issue?.message ?? "unknown problem"}`,
		};
	}
	return { ok: true, payload: result.output };
}

export { ImportChallengeSchema, ImportPayloadSchema, ImportSubtaskSchema };
