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
  "page",
  "paragraph",
  "row",
  "quote",
  "checked_by",
  "other_documents_say",
];

/** A table for a spreadsheet, in which every figure still names its source. */
export function figuresCsv({ items, documents }: FiguresResult, portalUrl: string): string {
  const rows = items.map((one) => {
    const document = documents[one.document_uuid];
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
      document?.title,
      document && new URL(`/documents/${document.bundle}/${one.document_uuid}`, portalUrl).href,
      one.page,
      one.block,
      one.row,
      one.quote,
      one.is_confirmed ? "person" : "machine",
      one.conflicts.map((other) => `${other.value} ${other.unit}`).join("; "),
    ];
  });
  // The mark at the beginning tells Excel that this is UTF-8.
  return `\ufeff${[COLUMNS, ...rows].map((row) => row.map(cell).join(",")).join("\r\n")}\r\n`;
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
