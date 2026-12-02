import type { NextRequest } from "next/server";
import { safeReturnPath } from "@/data/leagues";

export const RETURN_TO_COOKIE = "oauth_return_to";

function refererPath(request: NextRequest): string | undefined {
	const referer = request.headers.get("referer");
	return referer && URL.canParse(referer)
		? new URL(referer).pathname
		: undefined;
}

export function requestedReturnPath(request: NextRequest): string {
	return safeReturnPath(
		request.nextUrl.searchParams.get("returnTo"),
		refererPath(request),
	);
}
