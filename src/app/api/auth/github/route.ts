import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { generateState, github } from "@/lib/auth";
import { RETURN_TO_COOKIE, requestedReturnPath } from "@/lib/return-to";

export async function GET(request: NextRequest) {
	if (!github) {
		return NextResponse.json(
			{ error: "GitHub OAuth not configured" },
			{ status: 503 },
		);
	}

	const state = generateState();
	const url = github.createAuthorizationURL(state, ["user:email"]);

	const cookieStore = await cookies();
	cookieStore.set("github_oauth_state", state, {
		httpOnly: true,
		secure: process.env.NODE_ENV === "production",
		sameSite: "lax",
		path: "/",
		maxAge: 60 * 10, // 10 minutes
	});
	cookieStore.set(RETURN_TO_COOKIE, requestedReturnPath(request), {
		httpOnly: true,
		secure: process.env.NODE_ENV === "production",
		sameSite: "lax",
		path: "/",
		maxAge: 60 * 10,
	});

	return NextResponse.redirect(url.toString());
}
