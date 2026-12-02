import { and, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import * as v from "valibot";
import { leagues } from "@/data/leagues";
import { getDb } from "@/db";
import { progressSnapshots, userProgress } from "@/db/schema";
import { SESSION_COOKIE_NAME, validateSession } from "@/lib/auth";
import { checkRateLimit, LIMITS, tooManyRequests } from "@/lib/rate-limit";
import { readBodyWithLimit } from "@/lib/read-body";
import {
	ChallengeProgressSchema,
	PlayerProgressSchema,
	SubtaskProgressSchema,
} from "@/schemas/progress";

const MAX_BODY_BYTES = 64 * 1024;

const KnownLeagueIdSchema = v.pipe(
	v.string(),
	v.check((id) => Object.hasOwn(leagues, id), "Unknown league"),
);

const BoundedProgressSchema = v.object({
	...PlayerProgressSchema.entries,
	leagueId: KnownLeagueIdSchema,
	accountName: v.pipe(v.string(), v.maxLength(100)),
	lastSynced: v.optional(v.pipe(v.string(), v.maxLength(40))),
	challenges: v.pipe(
		v.array(
			v.object({
				...ChallengeProgressSchema.entries,
				subtasks: v.pipe(
					v.array(
						v.object({
							...SubtaskProgressSchema.entries,
							id: v.pipe(v.string(), v.maxLength(32)),
						}),
					),
					v.maxLength(50),
				),
			}),
		),
		v.maxLength(40),
	),
});

const SaveProgressSchema = v.pipe(
	v.object({
		leagueId: KnownLeagueIdSchema,
		challengeData: BoundedProgressSchema,
	}),
	v.check(
		(body) => body.leagueId === body.challengeData.leagueId,
		"leagueId does not match challengeData.leagueId",
	),
);

function parseJson(text: string): unknown {
	try {
		return JSON.parse(text);
	} catch {
		return undefined;
	}
}

export async function GET(request: NextRequest) {
	const cookieStore = await cookies();
	const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
	if (!token) {
		return NextResponse.json({ progress: null });
	}

	const session = await validateSession(token);
	if (!session) {
		return NextResponse.json({ progress: null });
	}

	const league = request.nextUrl.searchParams.get("league");
	if (!league) {
		return NextResponse.json(
			{ error: "Missing league param" },
			{ status: 400 },
		);
	}

	const result = await getDb()
		.select()
		.from(userProgress)
		.where(
			and(
				eq(userProgress.userId, session.user.id),
				eq(userProgress.leagueId, league),
			),
		)
		.limit(1);

	return NextResponse.json({
		progress: result[0]?.challengeData ?? null,
	});
}

export async function PUT(request: NextRequest) {
	const cookieStore = await cookies();
	const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
	if (!token) {
		return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
	}

	const session = await validateSession(token);
	if (!session) {
		return NextResponse.json({ error: "Invalid session" }, { status: 401 });
	}

	const rate = checkRateLimit(`write:${session.session.id}`, LIMITS.write);
	if (!rate.allowed) return tooManyRequests(rate);

	const text = await readBodyWithLimit(request, MAX_BODY_BYTES);
	if (text === null) {
		return NextResponse.json({ error: "Body too large" }, { status: 400 });
	}

	const parsed = v.safeParse(SaveProgressSchema, parseJson(text));
	if (!parsed.success) {
		return NextResponse.json(
			{ error: "Invalid progress data" },
			{ status: 400 },
		);
	}

	const { leagueId, challengeData } = parsed.output;

	await getDb()
		.insert(userProgress)
		.values({
			userId: session.user.id,
			leagueId,
			challengeData,
			lastSynced: new Date(),
		})
		.onConflictDoUpdate({
			target: [userProgress.userId, userProgress.leagueId],
			set: {
				challengeData,
				lastSynced: new Date(),
			},
		});

	const completedCount = challengeData.challenges.filter(
		(c) => c.isComplete,
	).length;

	await getDb().insert(progressSnapshots).values({
		userId: session.user.id,
		leagueId,
		challengeData,
		completedCount,
		source: "manual",
	});

	return NextResponse.json({ ok: true });
}
