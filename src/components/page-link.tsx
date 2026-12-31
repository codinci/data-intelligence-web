"use client";

import Link, { useLinkStatus } from "next/link";
import type { ComponentProps } from "react";

/**
 * A link inside of the portal, which says that the next page is loading.
 *
 * There is no loading.tsx on purpose: with it, the server answers before it knows whether a
 * document exists, so a missing one would get 200, and nobody without scripts would see a page.
 */
export function PageLink({ children, ...props }: Omit<ComponentProps<typeof Link>, "prefetch">) {
  return (
    // Not in advance: twenty results would be twenty requests to the CMS.
    <Link {...props} prefetch={false}>
      {children}
      <Status />
    </Link>
  );
}

function Status() {
  const { pending } = useLinkStatus();
  return pending ? (
    <span role="status" className="busy">
      <span className="hidden">Loading</span>
    </span>
  ) : null;
}
