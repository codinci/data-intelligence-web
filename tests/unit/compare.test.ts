import { describe, expect, it } from "vitest";

import { chartOf, comparisonHref, readComparison, stepsOf } from "@/lib/compare";
import type { Figure, FiguresResult } from "@/lib/engine";
import { rowsOf } from "@/lib/overview";

let id = 0;
const figure = (place_code: string, value: string, more: Partial<Figure> = {}) =>
  ({
    id: ++id,
    indicator_key: "a.b",
    measure_key: "c",
    place_code,
    value,
    unit: "ha",
    period_start: "2020-01-01",
    period_end: "2021-01-01",
    conflicts: [],
    ...more,
  }) as unknown as Figure;
const year = (one: number) => ({ period_start: `${one}-01-01`, period_end: `${one + 1}-01-01` });
const steps = (...items: Figure[]) =>
  stepsOf(rowsOf({ key: "a.b.c", unit: "ha" }, { items, places: [] } as unknown as FiguresResult)).map((one) => [
    one.from,
    one.to,
    one.codes.join(" "),
  ]);

it("reads an address, and never fails", () => {
  const query = readComparison({ measure: "a.b.c", country: ["KE", "ke", "KE-30", "UG", "KE"] });
  expect(query).toEqual({ measure: "a.b.c", countries: ["KE", "UG"], isCut: false });
  expect(comparisonHref("a.b.c", query.countries)).toBe("/compare?measure=a.b.c&country=KE&country=UG");
  expect(readComparison({ measure: "<a>" })).toEqual({ measure: null, countries: [], isCut: false });
  const many = readComparison({ country: ["AA", "BB", "CC", "DD", "EE", "FF", "GG"] });
  expect([many.countries.length, many.isCut]).toEqual([6, true]);
});

describe("the steps of the map", () => {
  it("have about as many countries each, from the least to the most", () => {
    const values = ["1", "2", "3", "4", "100", "200", "300", "9000"];
    expect(steps(...values.map((value, index) => figure(`A${"ABCDEFGH"[index]}`, value)))).toEqual([
      ["1", "2", "AA AB"],
      ["3", "4", "AC AD"],
      ["100", "200", "AE AF"],
      ["300", "9000", "AG AH"],
    ]);
  });

  it("have equal values in one", () => {
    expect(steps(figure("AA", "5"), figure("AB", "5"), figure("AC", "5"), figure("AD", "7"))).toEqual([
      ["5", "5", "AC AB AA"],
      ["7", "7", "AD"],
    ]);
    expect(steps(figure("AA", "5"))).toEqual([["5", "5", "AA"]]);
  });

  it("leave out countries whose sources disagree", () => {
    const other = { id: 1 } as Figure["conflicts"][number];
    expect(steps(figure("AA", "5", { conflicts: [other] }), figure("AB", "6"))).toEqual([["6", "6", "AB"]]);
  });
});

describe("the charts over time", () => {
  it("share their axes, which contain zero", () => {
    const chart = chartOf(
      [figure("AA", "50", year(2010)), figure("AA", "100", year(2019)), figure("BB", "-100", year(2014))],
      ["AA", "BB", "CC"],
      "ha",
    )!;
    expect(chart).toMatchObject({ firstYear: 2010, lastYear: 2019, top: "100", bottom: "-100", zero: 50 });
    expect(chart.lines.map((line) => line.points.map((point) => [Math.round(point.x), point.y]))).toEqual([
      [
        [5, 25],
        [95, 0],
      ],
      [[45, 100]],
      [],
    ]);
    expect(chart.lines[0]!.joins).toHaveLength(1);
  });

  it("join nothing where sources disagree", () => {
    const [line] = chartOf(
      [figure("AA", "1", year(2010)), figure("AA", "2", year(2011)), figure("AA", "3", year(2011)), figure("AA", "4", year(2012))],
      ["AA"],
      "ha",
    )!.lines;
    expect([line!.points.length, line!.joins.length]).toEqual([4, 0]);
  });

  it("keep figures for many years and in other units out", () => {
    const long = figure("AA", "1", { period_start: "1990-01-01", period_end: "2020-01-01" });
    const chart = chartOf([long, figure("AA", "2"), figure("AA", "3", { unit: "km²" })], ["AA"], "ha")!;
    expect([chart.lines[0]!.points.length, chart.lines[0]!.long, chart.firstYear]).toEqual([1, 1, 2020]);
    expect(chartOf([long], ["AA"], "ha")).toBeNull();
    expect(chartOf([figure("AA", "0")], ["AA"], "ha")).toMatchObject({ top: null, bottom: null, zero: 100 });
  });
});
