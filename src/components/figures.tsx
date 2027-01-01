import { PageLink } from "@/components/page-link";
import { Restricted } from "@/components/restricted";
import type { Conflict, Figure, FiguresResult } from "@/lib/engine";
import { placeText, valueText } from "@/lib/format";

type Documents = FiguresResult["documents"];

/** Figures in one table for each measure, because only those can be compared. */
export function Figures({
  found: { items, documents, places },
  isOneDocument = false,
}: {
  found: FiguresResult;
  /** On the page of the document, its name in every row would say nothing. */
  isOneDocument?: boolean;
}) {
  const names = new Map(places.map((one) => [one.key, one.name ?? one.key]));
  const groups = new Map<string, Figure[]>();
  for (const one of items) {
    const key = `${one.indicator_key}.${one.measure_key}`;
    groups.set(key, [...(groups.get(key) ?? []), one]);
  }
  return [...groups].map(([key, figures]) => (
    // The roles, because on a narrow screen the style makes a list of the table.
    <table key={key} className="figures" role="table">
      <caption>
        {figures[0]!.measure} <span>{figures[0]!.indicator}</span>
      </caption>
      <thead role="rowgroup">
        <tr role="row">
          <th scope="col" role="columnheader">Place</th>
          <th scope="col" role="columnheader">Period</th>
          <th scope="col" role="columnheader" className="value">Value</th>
          <th scope="col" role="columnheader">Source</th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        {figures.map((one) => (
          <tr key={one.id} role="row">
            <td role="cell">
              <Place figure={one} names={names} />
            </td>
            <td role="cell">{one.period ?? <span className="soft">Period not stated</span>}</td>
            <td role="cell" className="value">
              {valueText(one.value)} {one.unit}
            </td>
            <td role="cell">
              <Source figure={one} documents={documents} isOneDocument={isOneDocument} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  ));
}

function Place({ figure: { place, place_code: code }, names }: { figure: Figure; names: Map<string, string> }) {
  if (place !== null) return place;
  if (code === null) return <span className="soft">Place not stated</span>;
  // The sentence names none, so the engine took the country that the document is about.
  return (
    <>
      {names.get(code) ?? code} <span className="soft aside">the document’s country</span>
    </>
  );
}

function Source({ figure, documents, isOneDocument }: { figure: Figure; documents: Documents; isOneDocument: boolean }) {
  const address = addressOf(figure.document_uuid, documents);
  return (
    <>
      {!isOneDocument && address && (
        <>
          <PageLink href={address}>{documents[figure.document_uuid]!.title}</PageLink>{" "}
          {documents[figure.document_uuid]!.is_restricted && <Restricted />}
        </>
      )}
      <p className="place">
        {address && <a href={sourceHref(address, figure.page)}>{whereText(figure) || "The file"}</a>}
        {" · "}
        {figure.is_confirmed ? "checked by a person" : "read by machine"}
      </p>
      <p className="quote">“{figure.quote}”</p>
      {figure.conflicts.map((other) => (
        <Other key={other.id} other={other} figure={figure} documents={documents} />
      ))}
    </>
  );
}

function Other({ other, figure, documents }: { other: Conflict; figure: Figure; documents: Documents }) {
  const address = addressOf(other.document_uuid, documents);
  if (!address) return null;
  const isSame = other.document_uuid === figure.document_uuid;
  return (
    <p className="warning">
      {isSame ? "The same document also says " : "Another document says "}
      {valueText(other.value)} {other.unit}:{" "}
      {!isSame && (
        <>
          <PageLink href={address}>{documents[other.document_uuid]!.title}</PageLink>
          {documents[other.document_uuid]!.is_restricted && " (restricted)"},{" "}
        </>
      )}
      <a href={sourceHref(address, other.page)}>{whereText({ ...other, block: null }).toLowerCase() || "the file"}</a>
    </p>
  );
}

export function addressOf(uuid: string, documents: Documents): string | null {
  const document = documents[uuid];
  return document ? `/documents/${document.bundle}/${uuid}` : null;
}

export function sourceHref(address: string, page: number | null): string {
  return `${address}/source${page === null ? "" : `?page=${page}`}`;
}

export function whereText({ page, block, row }: { page: number | null; block: number | null; row: number | null }): string {
  return placeText({ page, row_start: row, row_end: row, block_start: block, block_end: block });
}
