import { CodeChallengeMethod } from "arctic";
import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { generateCodeVerifier, generateState, poe } from "@/lib/auth";
import { RETURN_TO_COOKIE, requestedReturnPath } from "@/lib/return-to";

export async function GET(request: NextRequest) {
	if (!poe) {
		return NextResponse.json(
			{ error: "PoE OAuth not configured. Waiting for GGG approval." },
			{ status: 503 },
		);
	}

	const state = generateState();
	const codeVerifier = generateCodeVerifier();

	const url = poe.createAuthorizationURLWithPKCE(
		"https://www.pathofexile.com/oauth/authorize",
		state,
		CodeChallengeMethod.S256,
		codeVerifier,
		["account:profile"],
	);

	const cookieStore = await cookies();
	cookieStore.set("poe_oauth_state", state, {
		httpOnly: true,
		secure: process.env.NODE_ENV === "production",
		sameSite: "lax",
		path: "/",
		maxAge: 60 * 10,
	});
	cookieStore.set("poe_code_verifier", codeVerifier, {
		httpOnly: true,
		secure: process.env.NODE_ENV === "production",
		sameSite: "lax",
		path: "/",
		maxAge: 60 * 10,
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
