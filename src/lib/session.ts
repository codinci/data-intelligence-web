import "server-only";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { config } from "./config";

/** Somebody who signed in, as the CMS describes that person at this moment. */
export interface Reader {
  name: string;
  /** Which restricted documents. */
  restricted: "own" | "all";
  /** Tells the engine the same. The CMS signed it, so it cannot be changed here. */
  pass: string;
  /** For questions to the CMS. */
  token: string;
}

export type Session = Reader | "visitor" | "ended" | "unavailable";

/** With "__Host-", a browser takes it only from this host and over HTTPS. */
export const cookieName = (name: "session" | "sign-in") =>
  `${config.portalPublicUrl.startsWith("https:") ? "__Host-" : ""}nuruiq-${name}`;

export const cookieOptions = () => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: config.portalPublicUrl.startsWith("https:"),
  path: "/",
});

/** Who asks. The CMS is asked once for each page, so a right that was taken away is gone at once. */
export const session = cache(async (): Promise<Session> => {
  const token = (await cookies()).get(cookieName("session"))?.value;
  return token ? readerOf(token) : "visitor";
});

export async function readerOf(token: string): Promise<Session> {
  try {
    const response = await fetch(new URL("/portal/reader", config.cmsUrl), {
      headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(12_000),
    });
    if (response.status === 401 || response.status === 403) return "ended";
    if (!response.ok) throw new Error(`The CMS answered ${response.status}.`);
    const { name, restricted, pass } = (await response.json()) as Record<string, unknown>;
    if (typeof name !== "string" || typeof pass !== "string") throw new Error("The CMS gave no pass.");
    return { name, restricted: restricted === "all" ? "all" : "own", pass, token };
  } catch (error) {
    console.error("The account could not be checked:", error instanceof Error ? error.message : "unknown error");
    return "unavailable";
  }
}

/**
 * The person for whom something is loaded, or nobody for a visitor.
 *
 * If it is not clear, another page says so. Showing only what is public would look as if the
 * rest did not exist.
 */
export async function currentReader(): Promise<Reader | null> {
  const found = await session();
  if (found === "visitor") return null;
  if (typeof found === "string") {
    redirect(`/session?to=${encodeURIComponent(localPath((await headers()).get("x-path")))}`);
  }
  return found;
}

/** A place in the portal. An address like "//other.example" would lead elsewhere. */
export function localPath(value: string | null | undefined): string {
  const base = config.portalPublicUrl;
  if (!value?.startsWith("/") || !URL.canParse(value, base)) return "/";
  const url = new URL(value, base);
  const path = url.pathname + url.search;
  // "/.//other.example" becomes "//other.example" only now.
  return url.origin === new URL(base).origin && !path.startsWith("//") ? path : "/";
}
