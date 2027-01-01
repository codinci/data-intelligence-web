import type { FiguresResult } from "@/lib/engine";

const COLUMNS = [
  "indicator",
  "measure",
  "value",
  "unit",
  "place",
  "place_code",
  "period",
  "period_start",
  "period_end_exclusive",
  "document",
  "document_address",
  "access",
  "page",
  "paragraph",
  "row",
  "quote",
  "checked_by",
  "other_sources_say",
];

/** A table for a spreadsheet, in which every figure still names its source. */
export function figuresCsv({ items, documents }: FiguresResult, portalUrl: string): string {
  const addressOf = (uuid: string) => {
    const document = documents[uuid];
    return document && new URL(`/documents/${document.bundle}/${uuid}`, portalUrl).href;
  };
  const rows = items.map((one) => {
    return [
      one.indicator,
      one.measure,
      one.value,
      one.unit,
      one.place,
      one.place_code,
      one.period,
      one.period_start,
      one.period_end,
      documents[one.document_uuid]?.title,
      addressOf(one.document_uuid),
      documents[one.document_uuid]?.is_restricted === false ? "public" : "restricted",
      one.page,
      one.block,
      one.row,
      one.quote,
      one.is_confirmed ? "person" : "machine",
      one.conflicts
        .flatMap((other) => {
          const address = addressOf(other.document_uuid);
          if (!address) return [];
          const place = other.page !== null ? `, page ${other.page}` : other.row !== null ? `, row ${other.row}` : "";
          return `${other.value} ${other.unit} (${address}${place}${documents[other.document_uuid]?.is_restricted === false ? "" : ", restricted"})`;
        })
        .join("; "),
    ];
  });
  // The mark at the beginning tells Excel that this is UTF-8.
  return `\ufeff${[COLUMNS, ...rows].map((row) => row.map(cell).join(",")).join("\r\n")}\r\n`;
}

/** The name of the file. It stays with the table, so it says when figures are missing. */
export function csvName(count: number, total: number): string {
  return count < total ? `figures-first-${count}-of-${total}.csv` : "figures.csv";
}

/**
 * One cell. A text from a document that begins like a formula would run in a spreadsheet,
 * so it gets an apostrophe before it. A negative number does not need one.
 */
export function cell(value: string | number | null | undefined): string {
  const text = String(value ?? "");
  const isNumber = /^-?\d+(\.\d+)?$/.test(text);
  const safe = !isNumber && /^\s*[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}
