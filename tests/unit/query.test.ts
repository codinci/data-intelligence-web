import { describe, expect, it } from "vitest";

import { LAST_PAGE, MAX_QUESTION, readQuestion, readSearch, searchHref, toEngine, without } from "@/lib/query";

it("reads a question, and tells if it is too short", () => {
  expect(readQuestion({ q: " How much\nforest? " })).toEqual({ question: "How much forest?", isShort: false });
  expect(readQuestion({ q: ["first one", "second"] }).question).toBe("first one");
  expect([...readQuestion({ q: "🌳".repeat(400) }).question]).toHaveLength(MAX_QUESTION);
  for (const q of [undefined, ""]) expect(readQuestion({ q })).toEqual({ question: "", isShort: false });
  expect(readQuestion({ q: " a " })).toEqual({ question: "a", isShort: true });
  expect(readQuestion({ q: "   " })).toEqual({ question: "", isShort: true });
});

describe("reading an address", () => {
  it("understands words, filters, order and page", () => {
    const search = readSearch({ q: " forest ", country: ["KE", "UG"], year: "2023", sort: "newest", page: "3" });
    expect(toEngine(search)).toEqual({
      q: "forest",
      countries: ["KE", "UG"],
      years: [2023],
      sort: "newest",
      offset: 40,
      limit: 20,
    });
  });

  it("leaves out what the engine would refuse", () => {
    const search = readSearch({
      q: "🌳".repeat(300),
      year: ["2023", "20x", "0", "-1", "20233"],
      country: ["", "KE", "KE", "\0", "x".repeat(256)],
      type: Array.from({ length: 60 }, (_, i) => `t${i}`),
      sort: "worst",
      page: "1e9",
    });
    expect([...search.q]).toHaveLength(200);
    expect(search.filters.year).toEqual(["2023"]);
    expect(search.filters.country).toEqual(["KE"]);
    expect(search.filters.type).toHaveLength(50);
    expect(search.isCut).toBe(true);
    expect(readSearch({ q: "a\0b\nc" })).toMatchObject({ q: "a b c", isCut: false });
    expect(search.sort).toBe("relevance");
    expect(search.page).toBe(LAST_PAGE);
    expect(toEngine(search).offset).toBeLessThanOrEqual(9_900);
  });

  it.each([undefined, "", "0", "-3", "1.5", "two"])("starts at the first page for %s", (page) => {
    expect(readSearch({ page }).page).toBe(1);
  });
});

describe("writing an address", () => {
  const search = readSearch({ q: 'a "b" & c', country: ["KE", "UG"], page: "4" });

  it("is read as the same search", () => {
    const params = new URL(searchHref(search, { page: 4 }), "http://x").searchParams;
    expect(readSearch({ q: params.get("q")!, country: params.getAll("country"), page: params.get("page")! })).toEqual(
      search,
    );
  });

  it("goes to the first page when anything else changes", () => {
    expect(searchHref(search, { sort: "newest" })).not.toContain("page=");
    expect(searchHref(search, { filters: without(search, "country", "KE") })).toBe(
      "/?q=a+%22b%22+%26+c&country=UG",
    );
  });

  it("is short for all documents", () => {
    expect(searchHref(readSearch({}))).toBe("/");
  });
});
