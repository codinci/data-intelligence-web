import type { Metadata } from "next";

import { Bars } from "@/components/bars";
import { Notice } from "@/components/notice";
import { PageLink } from "@/components/page-link";
import { RestrictedNote } from "@/components/restricted";
import { comparisonHref } from "@/lib/compare";
import { type DashboardMeasure, type FiguresResult, findNewest, loadDomains } from "@/lib/engine";
import { figuresHref, readFigureQuery } from "@/lib/figure-query";
import { numberText } from "@/lib/format";
import { type Row, rowsOf, SHOWN_COUNTRIES } from "@/lib/overview";
import { type Params, valuesOf } from "@/lib/query";

export const metadata: Metadata = { title: "Overview" };

export default async function OverviewPage({ searchParams }: { searchParams: Promise<Params> }) {
  const chosen = valuesOf((await searchParams).domain)[0];
  const domains = (await loadDomains())?.filter((one) => one.dashboard.length > 0);
  if (!domains) return <Unavailable domain={chosen} />;
  const domain = domains.find((one) => one.key === chosen) ?? domains[0];
  if (!domain) {
    return (
      <Notice title="There is no overview yet" isPage>
        <p>
          All figures are in the <PageLink href="/figures">list of figures</PageLink>.
        </p>
      </Notice>
    );
  }
  const found = await findNewest(domain.dashboard.map((one) => one.key));
  if (!found) return <Unavailable domain={domain.key} />;
  const panels = domain.dashboard.map((measure) => ({ measure, rows: rowsOf(measure, found) }));
  // Then nothing is known about what is missing.
  const isCut = found.total > found.items.length;
  const empty = panels.filter((one) => one.rows.length === 0);
  return (
    <>
      <h1>{domain.name}</h1>
      <p className="intro">
        The newest figure for each country. The years differ, and so may the way of
        measuring. Follow a year to its source.
      </p>
      {domains.length > 1 && (
        <nav aria-label="Domains" className="domains">
          {domains.map((one) => (
            <PageLink
              key={one.key}
              href={`/overview?domain=${one.key}`}
              aria-current={one === domain ? "page" : undefined}
            >
              {one.name}
            </PageLink>
          ))}
        </nav>
      )}
      {isCut && (
        <p className="warning">
          There are {numberText(found.total)} of these figures, and only {numberText(found.items.length)} were
          loaded. Some countries are missing.
        </p>
      )}
      <RestrictedNote documents={found.documents} />
      <div className="panels">
        {panels
          .filter((one) => one.rows.length > 0)
          .map((one) => (
            <Panel key={one.measure.key} {...one} found={found} isCut={isCut} />
          ))}
      </div>
      {empty.length > 0 && (
        <section className="empty">
          <h2>{isCut ? "No figure loaded" : "No figure to show for a whole country"}</h2>
          <ul>
            {empty.map(({ measure }) => (
              <li key={measure.key}>
                {measure.indicator}: <PageLink href={allOf(measure)}>{measure.measure}</PageLink>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function Unavailable({ domain }: { domain?: string }) {
  return (
    <Notice title="The overview cannot be loaded at the moment" isPage>
      <p>
        <PageLink href={domain ? `/overview?domain=${encodeURIComponent(domain)}` : "/overview"}>Try again</PageLink> in a minute.
      </p>
    </Notice>
  );
}

const allOf = (measure: DashboardMeasure) => figuresHref(readFigureQuery({ measure: measure.key }));

function Panel({
  measure,
  rows,
  found,
  isCut,
}: {
  measure: DashboardMeasure;
  rows: Row[];
  found: FiguresResult;
  isCut: boolean;
}) {
  return (
    <section className="panel" aria-labelledby={measure.key}>
      <h2 id={measure.key}>{measure.indicator}</h2>
      <Bars
        title={measure.measure}
        unit={measure.unit}
        rows={rows.slice(0, SHOWN_COUNTRIES)}
        found={found}
        isCut={isCut}
        country={(row) => (
          <PageLink href={figuresHref(readFigureQuery({ measure: measure.key, place: row.code }))}>{row.name}</PageLink>
        )}
      />
      <p>
        <PageLink href={comparisonHref(measure.key)}>
          Map and comparison<span className="hidden">: {measure.measure}</span>
        </PageLink>
      </p>
      <p>
        <PageLink href={allOf(measure)}>
          {rows.length > SHOWN_COUNTRIES
            ? `All ${isCut ? "" : `${rows.length} `}countries, other places and years`
            : "Other places and years"}
          <span className="hidden">: {measure.measure}</span>
        </PageLink>
      </p>
    </section>
  );
}
