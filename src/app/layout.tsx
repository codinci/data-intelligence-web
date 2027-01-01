import type { Metadata } from "next";
import { Account } from "@/components/account";
import { PageLink } from "@/components/page-link";
import { connection } from "next/server";
import type { ReactNode } from "react";

import "./globals.css";

export const metadata: Metadata = {
  title: { default: "NuruIQ", template: "%s – NuruIQ" },
  description: "Search published reports and find the passage behind every result.",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // No page is made in advance: its scripts would lack the nonce of the request.
  await connection();
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">
          Skip to the content
        </a>
        <header className="site">
          <div className="wide">
            <PageLink href="/" className="brand">
              Nuru<span>IQ</span>
            </PageLink>
            <p>What reports say, and where they say it</p>
            <nav aria-label="Main">
              <PageLink href="/">Documents</PageLink>
              <PageLink href="/ask">Ask</PageLink>
              <PageLink href="/overview">Overview</PageLink>
              <PageLink href="/compare">Compare</PageLink>
              <PageLink href="/figures">Figures</PageLink>
            </nav>
            <Account />
          </div>
        </header>
        <main id="main" tabIndex={-1} className="wide">
          {children}
        </main>
        <footer className="site">
          <div className="wide">
            <p>
              Results show what a document states, not that it is true. Check the source before you
              use a figure.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
