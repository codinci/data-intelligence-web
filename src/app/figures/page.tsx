import type { Metadata } from "next";

import { type Choice, Choices } from "@/components/choices";
import { Figures } from "@/components/figures";
import { Notice } from "@/components/notice";
import { PageLink } from "@/components/page-link";
import { Pages } from "@/components/pages";
import { RestrictedNote } from "@/components/restricted";
import { findFigures, type FiguresResult } from "@/lib/engine";
import {
  FIGURES_PAGE_SIZE,
  type FigureQuery,
  figuresHref,
  LAST_FIGURES_PAGE,
  MAX_EXPORT,
  readFigureQuery,
} from "@/lib/figure-query";
import { numberText } from "@/lib/format";
import { MAX_VALUES, type Params } from "@/lib/query";

export const metadata: Metadata = { title: "Figures" };

export default async function FiguresPage({ searchParams }: { searchParams: Promise<Params> }) {
  const query = readFigureQuery(await searchParams);
  const found = await findFigures(query, {
    offset: (query.page - 1) * FIGURES_PAGE_SIZE,
    limit: FIGURES_PAGE_SIZE,
  });
  return (
    // The key makes a new form for each address: otherwise "Clear all" would leave the old boxes.
    <form action="/figures" method="get" key={figuresHref(query)} role="search" aria-label="Figures">
      <h1>Figures</h1>
      <p className="intro">
        Each one was read from a document and links to the place where it stands. Those that
        still need a check are not shown.
      </p>
      {found ? (
        <Answer query={query} found={found} />
      ) : (
        <Notice title="The figures cannot be loaded at the moment">
          <p>
            <PageLink href={figuresHref(query, { page: query.page })}>Try again</PageLink> in a minute.
          </p>
        </Notice>
      )}
    </form>
  );
}

function Answer({ query, found }: { query: FigureQuery; found: FiguresResult }) {
  const measures = choices(
    query.measure,
    found.measures.map((one) => ({
      key: one.key,
      label: one.indicator === one.measure ? one.measure : `${one.indicator}: ${one.measure}`,
      count: one.count,
    })),
  );
  const places = choices(
    query.place,
    found.places.map((one) => ({ key: one.key, label: one.name ?? one.key, count: one.count })),
  );
  return (
    <div className="columns">
      <section aria-labelledby="results">
        <div className="summary">
          <h2 id="results">
            {numberText(found.total)} {found.total === 1 ? "figure" : "figures"}
          </h2>
          {found.total > 0 && (
            <p className="sort">
              <a href={figuresHref(query, {}, "/figures.csv")}>Download as CSV</a>
              {found.total > MAX_EXPORT && ` (the first ${numberText(MAX_EXPORT)})`}
            </p>
          )}
        </div>
        <p className="narrow">
          <a href="#filters">Go to the filters</a>
        </p>
        {query.isCut && (
          <p className="warning">
            You chose more than {MAX_VALUES} values of one filter. Only the first {MAX_VALUES} were used.
          </p>
        )}
        <Chosen query={query} found={found} measures={measures} places={places} />
        <RestrictedNote documents={found.documents} />
        <Figures found={found} />
        {found.items.length === 0 && <Nothing query={query} total={found.total} />}
        <Pages
          page={query.page}
          last={Math.min(Math.ceil(found.total / FIGURES_PAGE_SIZE), LAST_FIGURES_PAGE)}
          href={(page) => figuresHref(query, { page })}
        />
      </section>
      <section className="filters" aria-labelledby="filters">
        <h2 id="filters" tabIndex={-1}>Filters</h2>
        {query.document && <input type="hidden" name="document" value={query.document} />}
        <Choices name="measure" title="Measure" unit={["figure", "figures"]} values={measures} />
        <Choices name="place" title="Place" unit={["figure", "figures"]} values={places} />
        <fieldset>
          <legend>Years</legend>
          <div className="years">
            <label>
              From
              <input name="from" inputMode="numeric" maxLength={4} size={4} defaultValue={query.from ?? ""} />
            </label>
            <label>
              To
              <input name="to" inputMode="numeric" maxLength={4} size={4} defaultValue={query.to ?? ""} />
            </label>
          </div>
        </fieldset>
        <button type="submit" className="quiet">
          Apply filters
        </button>
      </section>
    </div>
  );
}

/** What the engine counted, and what else was chosen. */
function choices(chosen: string[], counted: { key: string; label: string; count: number }[]): Choice[] {
  const known = new Set(counted.map((one) => one.key));
  const missing = chosen.filter((key) => !known.has(key)).map((key) => ({ key, label: key, count: null }));
  return [...counted, ...missing].map((one) => ({ ...one, isChosen: chosen.includes(one.key) }));
}

function Chosen({
  query,
  found,
  measures,
  places,
}: {
  query: FigureQuery;
  found: FiguresResult;
  measures: Choice[];
  places: Choice[];
}) {
  const chosen: { label: string; change: Partial<FigureQuery> }[] = [
    ...(query.document
      ? [{ label: found.documents[query.document]?.title ?? "One document", change: { document: null } }]
      : []),
    ...measures
      .filter((one) => one.isChosen)
      .map((one) => ({ label: one.label, change: { measure: query.measure.filter((key) => key !== one.key) } })),
    ...places
      .filter((one) => one.isChosen)
      .map((one) => ({ label: one.label, change: { place: query.place.filter((key) => key !== one.key) } })),
    ...(query.from ? [{ label: `From ${query.from}`, change: { from: null } }] : []),
    ...(query.to ? [{ label: `To ${query.to}`, change: { to: null } }] : []),
  ];
  if (chosen.length === 0) return null;
  return (
    <ul className="chosen" aria-label="Chosen filters">
      {chosen.map((one) => (
        <li key={one.label}>
          <PageLink href={figuresHref(query, one.change)}>
            <span className="hidden">Remove </span>
            {one.label}
            <span aria-hidden="true"> ×</span>
          </PageLink>
        </li>
      ))}
      <li>
        <PageLink href="/figures">Clear all</PageLink>
      </li>
    </ul>
  );
}

function Nothing({ query, total }: { query: FigureQuery; total: number }) {
  if (total > 0) {
    return (
      <Notice title="There are fewer pages than that">
        <p>
          <PageLink href={figuresHref(query)}>Go to the first page</PageLink>
        </p>
      </Notice>
    );
  }
  return (
    <Notice title="No figures found">
      <p>There may be some that nobody has checked yet.</p>
    </Notice>
  );
}
