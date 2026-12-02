import { and, asc, eq, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { leagues } from "@/data/leagues";
import { getDb } from "@/db";
import { progressSnapshots } from "@/db/schema";
import { SESSION_COOKIE_NAME, validateSession } from "@/lib/auth";
import { summarizeHistory } from "@/lib/progress-history";
import { checkRateLimit, LIMITS, tooManyRequests } from "@/lib/rate-limit";

const ROW_LIMIT = 10_000;

export async function GET(request: NextRequest) {
	const cookieStore = await cookies();
	const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
	if (!token) {
		return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
	}

	const session = await validateSession(token);
	if (!session) {
		return NextResponse.json({ error: "Invalid session" }, { status: 401 });
	}

	const rate = checkRateLimit(`history:${session.session.id}`, LIMITS.history);
	if (!rate.allowed) return tooManyRequests(rate);

	const league = request.nextUrl.searchParams.get("league");
	if (!league || !Object.hasOwn(leagues, league)) {
		return NextResponse.json({ error: "Unknown league" }, { status: 400 });
	}

	const challengeData = progressSnapshots.challengeData;
	const rows = await getDb()
		.select({
			challenges: sql<unknown>`case when jsonb_typeof(${challengeData}->'challenges') = 'array' then (select coalesce(jsonb_agg(jsonb_build_object('challengeId', e->'challengeId', 'isComplete', e->'isComplete')), '[]'::jsonb) from jsonb_array_elements(${challengeData}->'challenges') as e) end`,
			createdAt: progressSnapshots.createdAt,
		})
		.from(progressSnapshots)
		.where(
			and(
				eq(progressSnapshots.userId, session.user.id),
				eq(progressSnapshots.leagueId, league),
			),
		)
		.orderBy(asc(progressSnapshots.createdAt), asc(progressSnapshots.id))
		.limit(ROW_LIMIT + 1);

	const truncated = rows.length > ROW_LIMIT;
	const history = summarizeHistory(
		truncated ? rows.slice(0, ROW_LIMIT) : rows,
		truncated,
	);

	return NextResponse.json(history, {
		headers: { "Cache-Control": "private, no-store" },
	});
}
