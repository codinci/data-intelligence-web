import type { Metadata } from "next";
import { PageLink } from "@/components/page-link";
import { SignIn } from "@/components/sign-in";
import { session } from "@/lib/session";

export const metadata: Metadata = { title: "Not found" };

export default async function NotFound() {
  const isVisitor = (await session()) === "visitor";
  return (
    <div className="notice">
      <h1>Not found</h1>
      <p>
        {/* The same words for what is missing and what is restricted. */}
        There is nothing here, or you may not see it.{" "}
        {isVisitor && (
          <>
            If you have an account, <SignIn>sign in</SignIn>.
          </>
        )}
      </p>
      <p>
        <PageLink href="/">Search all documents</PageLink>
      </p>
    </div>
  );
}
