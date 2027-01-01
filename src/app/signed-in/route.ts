import { type NextRequest, NextResponse } from "next/server";

import { CLIENT_ID, config, signedInUrl } from "@/lib/config";
import { cookieName, cookieOptions, localPath } from "@/lib/session";

/** Where the CMS sends people back, with a code that the server exchanges for a token. */
export async function GET(request: NextRequest): Promise<Response> {
  const params = request.nextUrl.searchParams;
  const started = read(request.cookies.get(cookieName("sign-in"))?.value);
  const code = params.get("code");
  const isMine = started !== null && params.get("state") === started.state;
  const token = isMine && code ? await exchange(code, started.verifier) : null;
  const to = localPath(started?.to);
  const response = NextResponse.redirect(
    new URL(token ? to : `/session?failed&to=${encodeURIComponent(to)}`, config.portalPublicUrl),
    303,
  );
  if (token) {
    response.cookies.set(cookieName("session"), token.value, { ...cookieOptions(), maxAge: token.seconds });
  }
  response.cookies.delete(cookieName("sign-in"));
  response.headers.set("Cache-Control", "no-store");
  return response;
}

function read(cookie: string | undefined): { state: string; verifier: string; to: string } | null {
  try {
    const { state, verifier, to } = JSON.parse(cookie ?? "") as Record<string, unknown>;
    return typeof state === "string" && state && typeof verifier === "string" && typeof to === "string"
      ? { state, verifier, to }
      : null;
  } catch {
    return null;
  }
}

async function exchange(code: string, verifier: string): Promise<{ value: string; seconds: number } | null> {
  try {
    const response = await fetch(new URL("/oauth/token", config.cmsUrl), {
      method: "POST",
      body: new URLSearchParams({
        grant_type: "authorization_code",
        client_id: CLIENT_ID,
        client_secret: config.oauthSecret,
        redirect_uri: signedInUrl(),
        code,
        code_verifier: verifier,
      }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) throw new Error(`The CMS answered ${response.status}.`);
    const { access_token: value, expires_in: seconds } = (await response.json()) as Record<string, unknown>;
    if (typeof value !== "string" || typeof seconds !== "number") throw new Error("The CMS gave no token.");
    return { value, seconds };
  } catch (error) {
    console.error("Signing in failed:", error instanceof Error ? error.message : "unknown error");
    return null;
  }
}
