import { describe, expect, it } from "vitest";

import { cell, csvName, figuresCsv } from "@/lib/csv";
import { figuresHref, LAST_FIGURES_PAGE, readFigureQuery, toFigures } from "@/lib/figure-query";

const UUID = "7f1c0000-0000-4000-8000-000000000001";

describe("the address of a list of figures", () => {
  it("is the question to the engine", () => {
    const query = readFigureQuery({
      document: UUID,
      measure: ["a.b.c", "a.b", "A.b.c"],
      place: ["KE", "ke", "K\0"],
      from: "2010",
      to: "20x",
      page: "2",
    });
    expect(toFigures(query, { offset: 50, limit: 50 })).toEqual({
      document_uuid: UUID,
      measures: ["a.b.c"],
      places: ["KE"],
      from_year: 2010,
      offset: 50,
      limit: 50,
    });
    expect(figuresHref(query)).toBe(`/figures?document=${UUID}&measure=a.b.c&place=KE&from=2010`);
  });

  it("never asks for what the engine refuses", () => {
    expect(readFigureQuery({ from: "2020", to: "2010" })).toMatchObject({ from: 2010, to: 2020 });
    expect(readFigureQuery({ to: "9999", document: "x", page: "1e9" })).toMatchObject({
      to: null,
      document: null,
      page: LAST_FIGURES_PAGE,
    });
    expect((LAST_FIGURES_PAGE - 1) * 50).toBeLessThanOrEqual(10_000);
    const many = readFigureQuery({ measure: Array.from({ length: 51 }, (_, i) => `a.b.c${i}`) });
    expect([many.measure.length, many.isCut]).toEqual([50, true]);
  });
});

it("reads the ID of a document in any case", () => {
  expect(readFigureQuery({ document: UUID.toUpperCase() }).document).toBe(UUID);
});

it("exports no value without its source", () => {
  const other = { id: 2, document_uuid: "b", value: "600", unit: "ha", page: null, row: 4 };
  const figure = { document_uuid: "a", value: "500", unit: "ha", conflicts: [other, { ...other, document_uuid: "c" }] };
  const documents = { a: { title: "A", bundle: "dataset", is_restricted: false }, b: { title: "B", bundle: "dataset", is_restricted: true } };
  const found = { items: [figure], documents } as unknown as Parameters<typeof figuresCsv>[0];
  const row = figuresCsv(found, "https://portal.example.org").trim().split("\r\n")[1]!;
  expect(row).toMatch(/,machine,"600 ha \(https:\/\/portal\.example\.org\/documents\/dataset\/b, row 4, restricted\)"$/);
  expect(row).toContain("/documents/dataset/a,public,");
});

it("says in the name of the file when it does not hold everything", () => {
  expect(csvName(5000, 5001)).toBe("figures-first-5000-of-5001.csv");
  expect(csvName(3, 3)).toBe("figures.csv");
});

it.each([
  ["=1+1", "'=1+1"],
  ["+49", "'+49"],
  ["-1+cmd", "'-1+cmd"],
  ["@SUM(A1)", "'@SUM(A1)"],
  [" =1", "' =1"],
  ["\t=1", "'\t=1"],
  ["-3.5", "-3.5"],
  ['say "a", b', '"say ""a"", b"'],
  ["two\nlines", '"two\nlines"'],
  [null, ""],
  [4, "4"],
])("writes %j as a cell that runs nothing", (value, expected) => {
  expect(cell(value)).toBe(expected);
});
