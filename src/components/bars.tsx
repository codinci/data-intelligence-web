import type { ReactNode } from "react";

import { addressOf, sourceHref, whereText } from "@/components/figures";
import type { FiguresResult } from "@/lib/engine";
import { shortText } from "@/lib/format";
import type { Bar, Row } from "@/lib/overview";

/** Countries with their newest figures. A bar shows how they compare, and a link where they stand. */
export function Bars({
  title,
  unit,
  rows,
  found,
  isCut,
  country,
}: {
  title: string;
  unit: string;
  rows: Row[];
  found: FiguresResult;
  /** Not all figures were loaded, so nothing can be counted. */
  isCut: boolean;
  /** What stands in the first column. */
  country: (row: Row) => ReactNode;
}) {
  return (
    <table className="bars">
      <caption>
        {title}
        {/* A unit of "1" means that there is none, as for an index. */}
        {unit !== "1" && `, ${unit}`}
      </caption>
      <thead className="hidden">
        <tr>
          <th scope="col">Country</th>
          <th scope="col">Value</th>
          <th scope="col">Year and source</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) =>
          row.bars.map((bar, index) => (
            <tr key={bar.figure.id} className={index === 0 ? "first" : undefined}>
              {index === 0 && (
                <th scope="row" rowSpan={row.bars.length}>
                  {country(row)}
                  {row.isDisputed && <span className="warning">Sources disagree</span>}
                  {row.more > 0 && (
                    <span className="warning">{isCut ? "More values" : `${row.more} more values`}</span>
                  )}
                </th>
              )}
              <td>
                <Value bar={bar} unit={unit} />
              </td>
              <td>
                <Source bar={bar} found={found} />
              </td>
            </tr>
          )),
        )}
      </tbody>
    </table>
  );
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
