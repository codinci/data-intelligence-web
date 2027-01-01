import { type NextRequest, NextResponse } from "next/server";

import { config } from "@/lib/config";
import { cookieName } from "@/lib/session";

export async function POST(request: NextRequest): Promise<Response> {
  const token = request.cookies.get(cookieName("session"))?.value;
  if (token) {
    try {
      const response = await fetch(new URL("/portal/sign-out", config.cmsUrl), {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(12_000),
      });
      // 401 and 403: it had ended before.
      if (!response.ok && ![401, 403].includes(response.status)) throw new Error(`The CMS answered ${response.status}.`);
    } catch (error) {
      // This browser forgets it all the same, and it ends by itself after some hours.
      console.error("The token could not be ended:", error instanceof Error ? error.message : "unknown error");
    }
  }
  const response = NextResponse.redirect(new URL("/session?out", config.portalPublicUrl), 303);
  response.cookies.delete(cookieName("session"));
  response.headers.set("Cache-Control", "no-store");
  return response;
}
