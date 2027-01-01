import { createHash, randomBytes } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";

import { CLIENT_ID, config, signedInUrl } from "@/lib/config";
import { cookieName, cookieOptions, localPath } from "@/lib/session";

const MINUTES = 15;

/** Sends somebody to the CMS, which asks for the password. The portal never sees it. */
export function GET(request: NextRequest): Response {
  // Both stay in this browser: a code that somebody else started or stole is worth nothing here.
  const state = randomBytes(24).toString("base64url");
  const verifier = randomBytes(48).toString("base64url");
  const url = new URL("/oauth/authorize", config.cmsPublicUrl);
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: CLIENT_ID,
    redirect_uri: signedInUrl(),
    scope: "portal",
    state,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
  }).toString();
  const response = NextResponse.redirect(url, 303);
  const to = localPath(request.nextUrl.searchParams.get("to"));
  response.cookies.set(cookieName("sign-in"), JSON.stringify({ state, verifier, to }), {
    ...cookieOptions(),
    maxAge: MINUTES * 60,
  });
  response.cookies.delete(cookieName("session"));
  response.headers.set("Cache-Control", "no-store");
  return response;
}
