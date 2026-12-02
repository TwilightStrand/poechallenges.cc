import { and, desc, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import * as v from "valibot";
import { leagues } from "@/data/leagues";
import { getDb } from "@/db";
import { progressSnapshots, userProgress } from "@/db/schema";
import { SESSION_COOKIE_NAME, validateSession } from "@/lib/auth";
import {
	applyImport,
	computeImportDiff,
	formatImportSummary,
	type ImportBaseline,
	importShapeError,
} from "@/lib/import-diff";
import { leagueMatchKeys, resolveLeague } from "@/lib/league-routes";
import { checkRateLimit, LIMITS, tooManyRequests } from "@/lib/rate-limit";
import { readBodyWithLimit } from "@/lib/read-body";
import { SITE_URL } from "@/lib/site-metadata";
import { PlayerProgressSchema, parseImportPayload } from "@/schemas";

const MAX_IMPORT_BYTES = 64 * 1024;

const ALLOWED_ORIGINS = new Set([
	"https://www.pathofexile.com",
	"https://pathofexile.com",
	new URL(SITE_URL).origin,
]);

const LEAGUE_CANDIDATES = Object.values(leagues).map((league) => ({
	league,
	matchKeys: leagueMatchKeys(league),
}));

const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1"]);

function isAllowedOrigin(origin: string): boolean {
	let parsed: URL;
	try {
		parsed = new URL(origin);
	} catch {
		return false;
	}
	if (parsed.origin !== origin) return false;
	if (ALLOWED_ORIGINS.has(parsed.origin)) return true;
	return (
		process.env.NODE_ENV !== "production" &&
		parsed.protocol === "http:" &&
		LOCAL_HOSTNAMES.has(parsed.hostname)
	);
}

function corsHeaders(origin: string | null): Record<string, string> {
	const base = {
		"Access-Control-Allow-Methods": "POST, OPTIONS",
		"Access-Control-Allow-Headers": "Content-Type",
		Vary: "Origin",
	};
	if (!origin || !isAllowedOrigin(origin)) return base;
	return {
		...base,
		"Access-Control-Allow-Origin": origin,
		"Access-Control-Allow-Credentials": "true",
	};
}

export async function OPTIONS(request: NextRequest) {
	const origin = request.headers.get("origin");
	return new NextResponse(null, { status: 204, headers: corsHeaders(origin) });
}

export async function POST(request: NextRequest) {
	const origin = request.headers.get("origin");
	const headers = corsHeaders(origin);

	const cookieStore = await cookies();
	const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

	if (!token) {
		return NextResponse.json(
			{ error: "Not logged in. Sign in at the tracker first." },
			{ status: 401, headers },
		);
	}

	const session = await validateSession(token);
	if (!session) {
		return NextResponse.json(
			{ error: "Session expired. Sign in again." },
			{ status: 401, headers },
		);
	}

	const rate = checkRateLimit(`write:${session.session.id}`, LIMITS.write);
	if (!rate.allowed) {
		const limited = tooManyRequests(rate);
		for (const [name, value] of Object.entries(headers)) {
			limited.headers.set(name, value);
		}
		return limited;
	}

	const text = await readBodyWithLimit(request, MAX_IMPORT_BYTES);
	if (text === null) {
		return NextResponse.json(
			{ error: "Import is too large." },
			{ status: 400, headers },
		);
	}

	let body: unknown;
	try {
		body = JSON.parse(text);
	} catch {
		return NextResponse.json(
			{ error: "Request body is not valid JSON." },
			{ status: 400, headers },
		);
	}

	const parsed = parseImportPayload(body);
	if (!parsed.ok) {
		return NextResponse.json(
			{ error: parsed.error, outdated: parsed.outdated },
			{ status: 400, headers },
		);
	}
	const match = resolveLeague(parsed.payload.leagueId, LEAGUE_CANDIDATES);
	if (!match) {
		return NextResponse.json(
			{
				error: `The tracker has no data for league "${parsed.payload.leagueId}". Only leagues listed on the tracker can be imported.`,
			},
			{ status: 400, headers },
		);
	}
	const league = match.league;
	const payload = parsed.payload;
	const shapeError = importShapeError(payload, league);
	if (shapeError) {
		return NextResponse.json({ error: shapeError }, { status: 400, headers });
	}

	const db = getDb();
	const [storedRow] = await db
		.select({ challengeData: userProgress.challengeData })
		.from(userProgress)
		.where(
			and(
				eq(userProgress.userId, session.user.id),
				eq(userProgress.leagueId, league.id),
			),
		)
		.limit(1);

	const [lastImport] = await db
		.select({ createdAt: progressSnapshots.createdAt })
		.from(progressSnapshots)
		.where(
			and(
				eq(progressSnapshots.userId, session.user.id),
				eq(progressSnapshots.leagueId, league.id),
				eq(progressSnapshots.source, "import"),
			),
		)
		.orderBy(desc(progressSnapshots.createdAt))
		.limit(1);

	const stored = storedRow
		? v.safeParse(PlayerProgressSchema, storedRow.challengeData)
		: null;
	const baseline: ImportBaseline = !stored
		? { kind: "none" }
		: stored.success
			? { kind: "stored", progress: stored.output }
			: { kind: "unreadable" };
	const previousSync = lastImport?.createdAt.toISOString() ?? null;

	const now = new Date();
	const progressData = applyImport(payload, league, {
		fallbackAccountName: session.user.displayName,
		lastSynced: now.toISOString(),
	});
	const diff = computeImportDiff(baseline, progressData, league);

	await db
		.insert(userProgress)
		.values({
			userId: session.user.id,
			leagueId: league.id,
			challengeData: progressData,
			lastSynced: now,
		})
		.onConflictDoUpdate({
			target: [userProgress.userId, userProgress.leagueId],
			set: {
				challengeData: progressData,
				lastSynced: now,
			},
		});

	await db.insert(progressSnapshots).values({
		userId: session.user.id,
		leagueId: league.id,
		challengeData: progressData,
		completedCount: diff.completedAfter,
		source: "import",
	});

	return NextResponse.json(
		{
			ok: true,
			imported: payload.challenges.length,
			user: session.user.displayName,
			previousSync,
			diff,
			summary: formatImportSummary(diff, previousSync, now),
		},
		{ headers },
	);
}
