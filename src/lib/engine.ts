import "server-only";

import { config } from "./config";
import { type FigureQuery, MAX_EXPORT, toFigures } from "./figure-query";
import { type Search, toEngine } from "./query";
import { currentReader } from "./session";
import { signedHeaders } from "./signing";

export interface Passage {
  page: number | null;
  row_start: number | null;
  row_end: number | null;
  block_start: number | null;
  block_end: number | null;
  headings: string[];
  text: { text: string; is_match: boolean }[];
}

export interface Hit {
  document_uuid: string;
  title: string;
  bundle: string;
  domain: string | null;
  countries: string[];
  indicators: string[];
  language: string | null;
  licence: string | null;
  publication_date: string | null;
  source_url: string | null;
  is_restricted: boolean;
  is_doubtful: boolean;
  is_cut: boolean;
  passages: Passage[];
}

export interface FacetValue {
  key: string | number;
  name: string | null;
  count: number;
}

export interface SearchResult {
  total: number;
  items: Hit[];
  facets: Record<string, FacetValue[]>;
}

export interface Conflict {
  id: number;
  document_uuid: string;
  value: string;
  unit: string;
  page: number | null;
  row: number | null;
}

export interface Figure extends Conflict {
  indicator_key: string;
  indicator: string;
  measure_key: string;
  measure: string;
  quote: string;
  period: string | null;
  period_start: string | null;
  /** The day after the last. */
  period_end: string | null;
  place: string | null;
  place_code: string | null;
  block: number | null;
  is_confirmed: boolean;
  /** Figures for the same measure, place and period that say something else. */
  conflicts: Conflict[];
}

export interface FiguresResult {
  total: number;
  items: Figure[];
  documents: Record<string, { title: string; bundle: string; is_restricted: boolean }>;
  measures: { key: string; indicator: string; measure: string; count: number }[];
  places: { key: string; name: string | null; count: number }[];
}

export interface DashboardMeasure {
  key: string;
  indicator: string;
  measure: string;
  unit: string;
}

export interface Domain {
  key: string;
  name: string;
  dashboard: DashboardMeasure[];
}

export interface AnswerSource {
  document_uuid: string;
  title: string;
  bundle: string;
  is_restricted: boolean;
  is_doubtful: boolean;
  page: number | null;
  row_start: number | null;
  row_end: number | null;
  block_start: number | null;
  block_end: number | null;
  headings: string[];
}

export interface Answer {
  /** "unverified": the model wrote something that the engine did not find in the passages. */
  status: "answered" | "insufficient" | "unverified";
  /** "quote" is what the document says, and "text" what the model makes of it. */
  statements: { text: string; quote: string; source: number }[];
  /** The passages that the model read. */
  sources: AnswerSource[];
  model: string;
}

export function searchDocuments(search: Search): Promise<SearchResult | null> {
  return ask("/v1/search", toEngine(search));
}

export function findFigures(
  query: FigureQuery,
  part: { offset: number; limit: number },
): Promise<FiguresResult | null> {
  return ask("/v1/observations/search", toFigures(query, part));
}

/** For each measure and place the figures of the newest period, also if they disagree. */
export function findNewest(measures: string[]): Promise<FiguresResult | null> {
  return ask("/v1/observations/search", { measures, newest: true, limit: MAX_EXPORT });
}

export async function loadDomains(): Promise<Domain[] | null> {
  return (await ask<{ domains: Domain[] }>("/v1/domains"))?.domains ?? null;
}

/** A model reads the passages, which takes much longer than a search. */
export async function askQuestion(question: string): Promise<Answer | "busy" | null> {
  return ask<Answer, "busy">("/v1/answers", { question }, { seconds: 110, known: { model_busy: "busy" } });
}

interface Patience<Known> {
  seconds: number;
  /** Errors that a page explains, by the code of the engine. */
  known: Record<string, Known>;
}

/** Returns nothing if there is no answer. The page then says so. */
async function ask<T, Known = never>(
  path: string,
  question?: Record<string, unknown>,
  { seconds, known }: Patience<Known> = { seconds: 12, known: {} },
): Promise<T | Known | null> {
  const method = question ? "POST" : "GET";
  // Only here, so no question can forget it. Outside of the block below, which would catch a redirect.
  const reader = question && (await currentReader())?.pass;
  const body = question ? JSON.stringify({ ...question, reader }) : "";
  try {
    const response = await fetch(new URL(path, config.engineUrl), {
      method,
      headers: {
        "Content-Type": "application/json",
        ...signedHeaders(config.secret, config.keyId, method, path, body),
      },
      ...(question && { body }),
      // A document can be withdrawn at any moment.
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(seconds * 1000),
    });
    if (!response.ok) {
      const { type } = (await response.json().catch(() => ({}))) as { type?: unknown };
      const reason = known[String(type).replace("urn:nuruiq:problem:", "")];
      if (reason) return reason;
      throw new Error(`The engine answered ${response.status}.`);
    }
    return (await response.json()) as T;
  } catch (error) {
    // Not what somebody asked for.
    console.error(`${path} failed:`, error instanceof Error ? error.message : "unknown error");
    return null;
  }
}
