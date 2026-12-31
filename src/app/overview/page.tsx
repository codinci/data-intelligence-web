import type { Metadata } from "next";

import { addressOf, sourceHref, whereText } from "@/components/figures";
import { Notice } from "@/components/notice";
import { PageLink } from "@/components/page-link";
import { type DashboardMeasure, type FiguresResult, findNewest, loadDomains } from "@/lib/engine";
import { figuresHref, readFigureQuery } from "@/lib/figure-query";
import { numberText, shortText } from "@/lib/format";
import { type Bar, type Row, rowsOf, SHOWN_COUNTRIES } from "@/lib/overview";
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
        The newest figure for each country in public documents. The years differ, and so may the way of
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
      <div className="panels">
        {panels
          .filter((one) => one.rows.length > 0)
          .map((one) => (
            <Panel key={one.measure.key} {...one} found={found} isCut={isCut} />
          ))}
      </div>
      {empty.length > 0 && (
        <section className="empty">
          <h2>{isCut ? "No figure loaded" : "No public figure for a whole country yet"}</h2>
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
      <table className="bars">
        <caption>
          {measure.measure}
          {/* A unit of "1" means that there is none, as for an index. */}
          {measure.unit !== "1" && `, ${measure.unit}`}
        </caption>
        <thead className="hidden">
          <tr>
            <th scope="col">Country</th>
            <th scope="col">Value</th>
            <th scope="col">Year and source</th>
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, SHOWN_COUNTRIES).map((row) => (
            <CountryRows key={row.code} isCut={isCut} row={row} measure={measure} found={found} />
          ))}
        </tbody>
      </table>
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

function CountryRows({
  row,
  measure,
  found,
  isCut,
}: {
  row: Row;
  measure: DashboardMeasure;
  found: FiguresResult;
  isCut: boolean;
}) {
  const here = figuresHref(readFigureQuery({ measure: measure.key, place: row.code }));
  return row.bars.map((bar, index) => (
    <tr key={bar.figure.id} className={index === 0 ? "first" : undefined}>
      {index === 0 && (
        <th scope="row" rowSpan={row.bars.length}>
          <PageLink href={here}>{row.name}</PageLink>
          {row.isDisputed && <span className="warning">Sources disagree</span>}
          {row.more > 0 && <span className="warning">{isCut ? "More values" : `${row.more} more values`}</span>}
        </th>
      )}
      <td>
        <Value bar={bar} unit={measure.unit} />
      </td>
      <td>
        <Source bar={bar} found={found} />
      </td>
    </tr>
  ));
}

function Value({ bar: { figure, start, length }, unit }: { bar: Bar; unit: string }) {
  return (
    <>
      <span>
        {shortText(figure.value)}
        {figure.unit !== unit && ` ${figure.unit}`}
      </span>
      {/* The number above it says the same. */}
      <svg aria-hidden="true" width="100%" height="8">
        {length !== null && <rect x={`${start}%`} width={`${length}%`} height="8" rx="2" />}
      </svg>
    </>
  );
}

function Source({ bar: { figure }, found: { documents } }: { bar: Bar; found: FiguresResult }) {
  const address = addressOf(figure.document_uuid, documents);
  if (!address) return null;
  const place = whereText(figure).toLowerCase();
  return (
    <>
      <a href={sourceHref(address, figure.page)} title={documents[figure.document_uuid]!.title}>
        {figure.period}
        {place && `, ${place}`}
      </a>
      {!figure.is_confirmed && <span className="soft aside">read by machine</span>}
    </>
  );
}
