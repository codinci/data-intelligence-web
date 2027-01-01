import type { Metadata } from "next";
import { PageLink } from "@/components/page-link";
import { notFound } from "next/navigation";
import { cache, type ReactNode } from "react";

import { Figures } from "@/components/figures";
import { Notice } from "@/components/notice";
import { Restricted } from "@/components/restricted";
import { type CmsDocument, loadDocument } from "@/lib/cms";
import { config } from "@/lib/config";
import { findFigures } from "@/lib/engine";
import { figuresHref, readFigureQuery } from "@/lib/figure-query";
import { dateText, languageName, licenceName, numberText, sizeText, typeName } from "@/lib/format";

const SHOWN_FIGURES = 20;

interface Props {
  params: Promise<{ type: string; uuid: string }>;
}

// The title and the page need it, in one request.
const load = cache(loadDocument);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { type, uuid } = await params;
  const found = await load(type, uuid);
  return { title: typeof found === "string" ? "Document" : found.title };
}

export default async function DocumentPage({ params }: Props) {
  const { type, uuid } = await params;
  const found = await load(type, uuid);
  if (found === "missing") notFound();
  if (found === "unavailable") {
    return (
      <Notice isPage title="This document cannot be loaded at the moment">
        <p>
          <PageLink href={`/documents/${type}/${uuid}`}>Try again</PageLink> in a minute.
        </p>
      </Notice>
    );
  }
  return (
    <article className="document">
      <p>
        <PageLink href="/">All documents</PageLink>
      </p>
      <h1>{found.title}</h1>
      <p className="facts">
        {found.isRestricted && <Restricted />}{" "}
        {[typeName(type), found.organisation, found.publicationDate && dateText(found.publicationDate)]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {found.summary && <p className="lead">{found.summary}</p>}
      <Source found={found} />
      <h2>About this document</h2>
      <dl>
        <Fact name="Authors">{found.authors.join(", ")}</Fact>
        <Fact name="Countries">{found.countries.join(", ")}</Fact>
        <Fact name="Regions">{found.regions.join(", ")}</Fact>
        <Fact name="Indicators">{found.indicators.join(", ")}</Fact>
        <Fact name="Topics">{found.topics.join(", ")}</Fact>
        <Fact name="Projects">{found.projects.join(", ")}</Fact>
        <Fact name="Language">{found.language && languageName(found.language)}</Fact>
        <Fact name="Version">{found.version}</Fact>
        <Fact name="Licence">{found.licence && licenceName(found.licence)}</Fact>
      </dl>
      <KeyFigures uuid={uuid} />
    </article>
  );
}

/** Those that are certain or checked. The CMS has said before that this reader may see the document. */
async function KeyFigures({ uuid }: { uuid: string }) {
  const query = { ...readFigureQuery({}), document: uuid.toLowerCase() };
  const found = await findFigures(query, { offset: 0, limit: SHOWN_FIGURES });
  return (
    <section aria-labelledby="figures">
      <h2 id="figures">Figures</h2>
      {!found && <p className="facts">They cannot be loaded at the moment. Try again in a minute.</p>}
      {found?.total === 0 && (
        <p className="facts">None yet. Figures that still need a check are not shown.</p>
      )}
      {found && <Figures found={found} isOneDocument />}
      {found && found.total > SHOWN_FIGURES && (
        <p>
          <PageLink href={figuresHref(query)}>All {numberText(found.total)} figures of this document</PageLink>
        </p>
      )}
    </section>
  );
}

function Source({ found: { file, sourceUrl, isRestricted } }: { found: CmsDocument }) {
  if (!file && !sourceUrl) return null;
  return (
    <>
      <p className="source">
        {file && (
          <a className="button" href={file.url}>
            Open the file{" "}
            <span>
              {file.name}
              {file.bytes !== null && `, ${sizeText(file.bytes)}`}
            </span>
          </a>
        )}
        {sourceUrl && (
          <a href={sourceUrl} rel="noreferrer">
            Where it was published
          </a>
        )}
      </p>
      {/* The browser gets the file there, with a session that can end before this one. */}
      {file && isRestricted && (
        <p className="facts">
          The file is in the CMS. If it does not open, <a href={new URL("/user/login", config.cmsPublicUrl).href}>sign in there</a> again.
        </p>
      )}
    </>
  );
}

function Fact({ name, children }: { name: string; children: ReactNode }) {
  if (!children) return null;
  return (
    <div>
      <dt>{name}</dt>
      <dd>{children}</dd>
    </div>
  );
}
