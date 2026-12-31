import type { Metadata } from "next";
import { PageLink } from "@/components/page-link";

export const metadata: Metadata = { title: "Not found" };

export default function NotFound() {
  return (
    <div className="notice">
      <h1>Not found</h1>
      <p>There is nothing here, or it is not public.</p>
      <p>
        <PageLink href="/">Search all documents</PageLink>
      </p>
    </div>
  );
}
