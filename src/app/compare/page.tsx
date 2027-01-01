import type { Metadata } from "next";

import { Bars } from "@/components/bars";
import { Notice } from "@/components/notice";
import { OverTime } from "@/components/over-time";
import { PageLink } from "@/components/page-link";
import { RestrictedNote } from "@/components/restricted";
import { WorldMap } from "@/components/world-map";
import { chartOf, type Comparison, comparisonHref, MAX_COUNTRIES, readComparison } from "@/lib/compare";
import { findFigures, findNewest, type FiguresResult, loadDomains } from "@/lib/engine";
import { figuresHref, MAX_EXPORT, readFigureQuery } from "@/lib/figure-query";
import { countryName } from "@/lib/format";
import { rowsOf } from "@/lib/overview";
import type { Params } from "@/lib/query";

export const metadata: Metadata = { title: "Compare" };

export default async function ComparePage({ searchParams }: { searchParams: Promise<Params> }) {
  const query = readComparison(await searchParams);
  // Without a choice, what the first domain shows first.
  const measure = query.measure ?? (await firstMeasure());
  if (measure === undefined) return <Unavailable query={query} />;
  const [newest, history] = await Promise.all([
    findNewest(measure ? [measure] : []),
    measure && query.countries.length > 0
      ? findFigures(readFigureQuery({ measure, place: query.countries }), { offset: 0, limit: MAX_EXPORT })
      : undefined,
  ]);
  if (!newest || history === null) return <Unavailable query={query} />;
  return (
    // The key makes a new form for each address: otherwise old boxes would stay ticked.
    <form action="/compare" method="get" key={comparisonHref(measure ?? "", query.countries)}>
      <h1>Compare</h1>
      <p className="intro">
        What documents say about countries, on a map and over time. Each figure links to the
        place where it stands.
      </p>
      <div className="pick">
        <label htmlFor="measure">Measure</label>
        <select id="measure" name="measure" defaultValue={measure ?? undefined}>
          {measure !== null && !newest.measures.some((one) => one.key === measure) && (
            <option value={measure}>{measure}</option>
          )}
          {newest.measures.map((one) => (
            <option key={one.key} value={one.key}>
              {one.indicator === one.measure ? one.measure : `${one.indicator}: ${one.measure}`}
            </option>
          ))}
        </select>
        <button type="submit">Show</button>
      </div>
      <Answer query={query} measure={measure ?? ""} newest={newest} history={history} />
    </form>
  );
}

/** Undefined without an answer, null if no domain has an overview. */
async function firstMeasure(): Promise<string | null | undefined> {
  const domains = await loadDomains();
  return domains ? (domains.flatMap((one) => one.dashboard)[0]?.key ?? null) : undefined;
}

function Unavailable({ query }: { query: Comparison }) {
  return (
    <Notice title="The comparison cannot be loaded at the moment" isPage>
      <p>
        <PageLink href={query.measure ? comparisonHref(query.measure, query.countries) : "/compare"}>Try again</PageLink>{" "}
        in a minute.
      </p>
    </Notice>
  );
}

function Answer({
  query,
  measure,
  newest,
  history,
}: {
  query: Comparison;
  measure: string;
  newest: FiguresResult;
  history?: FiguresResult;
}) {
  const unit = usualUnit(newest);
  const rows = rowsOf({ key: measure, unit }, newest);
  const isCut = newest.total > newest.items.length;
  const others = <PageLink href={figuresHref(readFigureQuery({ measure }))}>list of figures</PageLink>;
  if (rows.length === 0) {
    return (
      <Notice title={isCut ? "No figure was loaded" : "No figure to show for a whole country"}>
        <p>Those for other places, or without a year, are in the {others}.</p>
      </Notice>
    );
  }
  const title = newest.items[0]!.measure;
  const known = new Map(rows.map((row) => [row.code, row.name]));
  const names = new Map(query.countries.map((code) => [code, known.get(code) ?? countryName(code)]));
  return (
    <>
      {isCut && <p className="warning">Not all figures could be loaded. Some countries are missing.</p>}
      <RestrictedNote documents={{ ...newest.documents, ...history?.documents }} />
      {history && (
        <section aria-labelledby="time">
          <h2 id="time">Over time</h2>
          <p className="soft">
            {title}
            {unit !== "1" && `, ${unit}`}. A line joins two figures. What was between them is not known.
          </p>
          {query.isCut && (
            <p className="warning">You chose more than {MAX_COUNTRIES} countries. Only the first {MAX_COUNTRIES} are shown.</p>
          )}
          {history.total > history.items.length && <p className="warning">Not all figures could be loaded.</p>}
          <OverTime
            chart={chartOf(history.items, query.countries, unit)}
            names={names}
            measure={measure}
            unit={unit}
            found={history}
            isCut={history.total > history.items.length}
          />
        </section>
      )}
      <section aria-labelledby="newest">
        <h2 id="newest">Newest figures</h2>
        <WorldMap title={title} unit={unit} rows={rows} isCut={isCut} />
        <Bars
          title={title}
          unit={unit}
          rows={rows}
          found={newest}
          isCut={isCut}
          country={(row) => (
            <label className="choice">
              <input
                type="checkbox"
                name="country"
                value={row.code}
                defaultChecked={query.countries.includes(row.code)}
              />
              <span>{row.name}</span>
            </label>
          )}
        />
        <button type="submit">Compare the chosen countries over time</button>
        <p className="soft">Up to {MAX_COUNTRIES} countries. Other places are in the {others}.</p>
      </section>
    </>
  );
}

/** An older domain pack can have used another one. Its figures are named, and not compared. */
function usualUnit({ items }: FiguresResult): string {
  const counts = new Map<string, number>();
  for (const { unit } of items) counts.set(unit, (counts.get(unit) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "1";
}
