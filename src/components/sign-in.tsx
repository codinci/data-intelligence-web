"use client";

import { usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";

/** Leads back to this page. In the browser, because the top of the page stays when the rest changes. */
export function SignIn({ children }: { children: ReactNode }) {
  const [path, params] = [usePathname(), useSearchParams().toString()];
  const to = path === "/session" ? "/" : `${path}${params && `?${params}`}`;
  // No link of Next.js: it could load the page in advance, and this one starts something.
  return <a href={`/sign-in?to=${encodeURIComponent(to)}`}>{children}</a>;
}
