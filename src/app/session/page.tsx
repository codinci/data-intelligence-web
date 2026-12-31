import type { Metadata } from "next";
import type { ReactNode } from "react";

import { Notice } from "@/components/notice";
import { PageLink } from "@/components/page-link";
import { SignOut } from "@/components/account";
import { config } from "@/lib/config";
import { type Params, valuesOf } from "@/lib/query";
import { localPath, session } from "@/lib/session";

export const metadata: Metadata = { title: "Your account" };

/** What happened to signing in or out, and what one can do now. */
export default async function SessionPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const to = localPath(valuesOf(params.to)[0]);
  const signIn = (text: string) => <a href={`/sign-in?to=${encodeURIComponent(to)}`}>{text}</a>;
  const found = await session();
  if (typeof found !== "string") {
    return (
      <Page title={`You are signed in as ${found.name}`}>
        <p>
          <PageLink href={to}>Go on</PageLink>
        </p>
      </Page>
    );
  }
  if (found === "unavailable") {
    return (
      <Page title="Your account cannot be checked at the moment">
        <p>
          <PageLink href={to}>Try again</PageLink> in a minute, or sign out to see what is public.
        </p>
        <SignOut />
      </Page>
    );
  }
  if (found === "ended") {
    return (
      <Page title="You are not signed in any more">
        <p>This happens after some hours, or when your account changes. {signIn("Sign in again")}, or sign out to see what is public.</p>
        <SignOut />
      </Page>
    );
  }
  if (params.out !== undefined) {
    return (
      <Page title="You are signed out of the portal">
        <p>
          On a computer that others use, <a href={new URL("/user/logout", config.cmsPublicUrl).href}>sign out of the CMS</a>{" "}
          too. Otherwise the next person can come back in without a password.
        </p>
        <p>
          <PageLink href="/">Public documents</PageLink>
        </p>
      </Page>
    );
  }
  return (
    <Page title={params.failed === undefined ? "You are not signed in" : "Signing in did not work"}>
      <p>
        {signIn(params.failed === undefined ? "Sign in" : "Try again")}, or see the{" "}
        <PageLink href="/">public documents</PageLink>.
      </p>
    </Page>
  );
}

function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Notice title={title} isPage>
      {children}
    </Notice>
  );
}
