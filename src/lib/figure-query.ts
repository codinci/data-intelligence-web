/** The address of a list of figures, and the question to the engine that it stands for. */

import { MAX_VALUES, type Params, readPage, valuesOf } from "@/lib/query";

export const FIGURES_PAGE_SIZE = 50;
/** The engine answers no further than this. */
export const LAST_FIGURES_PAGE = 10_000 / FIGURES_PAGE_SIZE + 1;
/** The most that one answer of the engine, and so one file, can hold. */
export const MAX_EXPORT = 5_000;

export interface FigureQuery {
  /** The figures of one document only. */
  document: string | null;
  measure: string[];
  place: string[];
  from: number | null;
  to: number | null;
  page: number;
  /** The address chose more values of a filter than the engine takes. */
  isCut: boolean;
}

/** Reads an address. Whatever is not understood is left out, so that no address is an error. */
export function readFigureQuery(params: Params): FigureQuery {
  const measure = valuesOf(params.measure).filter(
    (one) => one.length <= 200 && /^[a-z0-9_]+(\.[a-z0-9_]+){2}$/.test(one),
  );
  const place = valuesOf(params.place).filter((one) => /^[A-Z0-9-]{1,20}$/.test(one));
  const document = (valuesOf(params.document)[0] ?? "").toLowerCase();
  const [from, to] = [year(params.from), year(params.to)];
  const isReversed = from !== null && to !== null && from > to;
  return {
    document: /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(document) ? document : null,
    measure: measure.slice(0, MAX_VALUES),
    place: place.slice(0, MAX_VALUES),
    from: isReversed ? to : from,
    to: isReversed ? from : to,
    page: readPage(params.page, LAST_FIGURES_PAGE),
    isCut: measure.length > MAX_VALUES || place.length > MAX_VALUES,
  };
}

function year(value: Params[string]): number | null {
  const text = valuesOf(value)[0]?.trim() ?? "";
  return /^[1-9]\d{3}$/.test(text) && text !== "9999" ? Number(text) : null;
}

export function toFigures(query: FigureQuery, part: { offset: number; limit: number }): Record<string, unknown> {
  return {
    ...(query.document && { document_uuid: query.document }),
    measures: query.measure,
    places: query.place,
    ...(query.from && { from_year: query.from }),
    ...(query.to && { to_year: query.to }),
    ...part,
  };
}

/** The address of a list. Any change except of the page leads to the first page. */
export function figuresHref(query: FigureQuery, change: Partial<FigureQuery> = {}, path = "/figures"): string {
  const next = { ...query, page: 1, ...change };
  const params = new URLSearchParams();
  if (next.document) params.set("document", next.document);
  for (const one of next.measure) params.append("measure", one);
  for (const one of next.place) params.append("place", one);
  if (next.from) params.set("from", String(next.from));
  if (next.to) params.set("to", String(next.to));
  if (next.page > 1) params.set("page", String(next.page));
  const text = params.toString();
  return text ? `${path}?${text}` : path;
}
