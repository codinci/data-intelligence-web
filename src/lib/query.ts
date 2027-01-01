/** The address of a search page, and the question to the engine that it stands for. */

export const PAGE_SIZE = 20;
export const MAX_WORDS = 200;
export const MIN_QUESTION = 3;
export const MAX_QUESTION = 300;
/** The engine answers no further than this. */
export const LAST_PAGE = Math.floor(9_900 / PAGE_SIZE) + 1;
export const MAX_VALUES = 50;

/** The filters by their name in the address and at the engine, in the order of the page. */
export const FILTERS = {
  country: "countries",
  indicator: "indicators",
  year: "years",
  type: "bundles",
  domain: "domains",
  language: "languages",
} as const;

export type FilterName = keyof typeof FILTERS;
export const FILTER_NAMES = Object.keys(FILTERS) as FilterName[];

export type Sort = "relevance" | "newest";

export interface Search {
  q: string;
  filters: Record<FilterName, string[]>;
  sort: Sort;
  page: number;
  /** The address chose more values of a filter than the engine takes. */
  isCut: boolean;
}

export type Params = Record<string, string | string[] | undefined>;

/** All values of a name in the address, each once. */
export function valuesOf(value: Params[string]): string[] {
  return value === undefined ? [] : [...new Set([value].flat())];
}

export function readPage(value: Params[string], last: number): number {
  const page = Number(valuesOf(value)[0]);
  return Number.isInteger(page) ? Math.min(Math.max(page, 1), last) : 1;
}

/** Reads an address. Whatever is not understood is left out, so that no address is an error. */
export function readSearch(params: Params): Search {
  const words = valuesOf(params.q)[0] ?? "";
  let isCut = false;
  const filters = Object.fromEntries(
    FILTER_NAMES.map((name) => {
      const values = valuesOf(params[name]).filter((value) =>
        name === "year" ? /^[1-9]\d{0,3}$/.test(value) : value !== "" && !value.includes("\0") && [...value].length <= 255,
      );
      isCut ||= values.length > MAX_VALUES;
      return [name, values.slice(0, MAX_VALUES)];
    }),
  ) as Search["filters"];
  return {
    q: oneLine(words, MAX_WORDS),
    filters,
    sort: valuesOf(params.sort)[0] === "newest" ? "newest" : "relevance",
    page: readPage(params.page, LAST_PAGE),
    isCut,
  };
}

/** A question to the model. If somebody wrote one that is too short, they have to learn that. */
export function readQuestion(params: Params): { question: string; isShort: boolean } {
  const given = valuesOf(params.q)[0] ?? "";
  const question = oneLine(given, MAX_QUESTION);
  return { question, isShort: given !== "" && [...question].length < MIN_QUESTION };
}

/** As the field in the form has it. By characters, as the engine counts them. */
function oneLine(text: string, length: number): string {
  return [...text.replace(/[\0\r\n]/g, " ")].slice(0, length).join("").trim();
}

export function toEngine(search: Search): Record<string, unknown> {
  const filters = FILTER_NAMES.filter((name) => search.filters[name].length > 0).map((name) => [
    FILTERS[name],
    name === "year" ? search.filters.year.map(Number) : search.filters[name],
  ]);
  return {
    q: search.q,
    ...Object.fromEntries(filters),
    sort: search.sort,
    offset: (search.page - 1) * PAGE_SIZE,
    limit: PAGE_SIZE,
  };
}

/** The address of a search. Any change except of the page leads to the first page. */
export function searchHref(search: Search, change: Partial<Search> = {}): string {
  const next = { ...search, page: 1, ...change };
  const params = new URLSearchParams();
  if (next.q) params.set("q", next.q);
  for (const name of FILTER_NAMES) {
    for (const value of next.filters[name]) params.append(name, value);
  }
  if (next.sort !== "relevance") params.set("sort", next.sort);
  if (next.page > 1) params.set("page", String(next.page));
  const text = params.toString();
  return text ? `/?${text}` : "/";
}

export function without(search: Search, name: FilterName, value: string): Search["filters"] {
  return { ...search.filters, [name]: search.filters[name].filter((one) => one !== value) };
}

export function hasFilters(search: Search): boolean {
  return FILTER_NAMES.some((name) => search.filters[name].length > 0);
}
