import "server-only";

import { config } from "./config";
import { type Search, toEngine } from "./query";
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

/** Returns nothing if there is no answer. The page then says so. */
export async function searchDocuments(search: Search): Promise<SearchResult | null> {
  const path = "/v1/search";
  const body = JSON.stringify(toEngine(search));
  try {
    const response = await fetch(new URL(path, config.engineUrl), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...signedHeaders(config.secret, config.keyId, "POST", path, body),
      },
      body,
      // A document can be withdrawn at any moment.
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) {
      throw new Error(`The engine answered ${response.status}.`);
    }
    return (await response.json()) as SearchResult;
  } catch (error) {
    // Not what somebody searched for.
    console.error("Search failed:", error instanceof Error ? error.message : "unknown error");
    return null;
  }
}
