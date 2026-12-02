import { and, asc, eq, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { leagues } from "@/data/leagues";
import { getDb } from "@/db";
import { progressSnapshots } from "@/db/schema";
import { SESSION_COOKIE_NAME, validateSession } from "@/lib/auth";
import { summarizeHistory } from "@/lib/progress-history";
import { checkRateLimit, LIMITS, tooManyRequests } from "@/lib/rate-limit";

const ROW_LIMIT = 5_000;
const MAX_CHALLENGES = 40;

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
			completedIds: sql<unknown>`jsonb_path_query_array(${challengeData}, '$.challenges[*] ? (@.isComplete == true).challengeId')`,
			completedCount: progressSnapshots.completedCount,
			createdAt: progressSnapshots.createdAt,
		})
		.from(progressSnapshots)
		.where(
			and(
				eq(progressSnapshots.userId, session.user.id),
				eq(progressSnapshots.leagueId, league),
				sql`case when jsonb_typeof(${challengeData}->'challenges') = 'array' then jsonb_array_length(${challengeData}->'challenges') <= ${MAX_CHALLENGES} else false end`,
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
