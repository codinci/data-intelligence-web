import { describe, expect, it } from "vitest";

import type { Figure, FiguresResult } from "@/lib/engine";
import { rowsOf } from "@/lib/overview";

const MEASURE = { key: "a.b.c", unit: "ha" };
let id = 0;
const figure = (place_code: string | null, value: string, more: Partial<Figure> = {}) =>
  ({
    id: ++id,
    indicator_key: "a.b",
    measure_key: "c",
    place_code,
    value,
    unit: "ha",
    is_confirmed: false,
    conflicts: [],
    ...more,
  }) as unknown as Figure;
const rows = (...items: Figure[]) =>
  rowsOf(MEASURE, { items, places: [{ key: "KE", name: "Kenya", count: 1 }] } as unknown as FiguresResult);
const bars = (...items: Figure[]) => rows(...items).map((row) => row.bars.map(({ start, length }) => [start, length]));

describe("the rows of a measure", () => {
  it("are countries, the largest value first", () => {
    const found = rows(figure("UG", "9"), figure("KE", "10"), figure(null, "50"), figure("KE-30", "70"), figure("002", "90"), figure("KE", "5", { measure_key: "d" }));
    expect(found.map((row) => [row.code, row.name, row.bars.length])).toEqual([
      ["KE", "Kenya", 1],
      ["UG", "UG", 1],
    ]);
  });

  it("show every value that a source gives, and each once", () => {
    const other = { id: 1 } as Figure["conflicts"][number];
    const [row] = rows(
      figure("KE", "600"),
      figure("KE", "500", { conflicts: [other] }),
      figure("KE", "500.0", { is_confirmed: true }),
    );
    expect(row!.bars.map((one) => [one.figure.value, one.figure.is_confirmed])).toEqual([
      ["600", false],
      ["500.0", true],
    ]);
    const long = rows(figure("KE", "9007199254740992"), figure("KE", "9007199254740993"), figure("KE", "100"));
    expect(long[0]!.bars.map((one) => one.figure.value)).toEqual(["9007199254740993", "9007199254740992", "100"]);
    expect([row!.isDisputed, row!.more]).toEqual([true, 0]);
    expect(rows(...["1", "2", "3", "4", "5"].map((value) => figure("KE", value)))[0]).toMatchObject({ more: 2 });
  });

  it("are in order by every digit", () => {
    const values = ["-0.5", "9007199254740992", "0.25", "9007199254740993", "-2", "0.3"];
    const codes = ["AA", "BB", "CC", "DD", "EE", "FF"];
    const found = rows(...values.map((value, index) => figure(codes[index]!, value)));
    expect(found.map((row) => row.code)).toEqual(["DD", "BB", "FF", "CC", "AA", "EE"]);
  });

  it("have bars that start at zero", () => {
    expect(bars(figure("KE", "50"), figure("UG", "200"))).toEqual([[[0, 100]], [[0, 25]]]);
    expect(bars(figure("KE", "-50"), figure("UG", "150"))).toEqual([[[25, 75]], [[0, 25]]]);
    expect(bars(figure("KE", "-50"))).toEqual([[[0, 100]]]);
    expect(bars(figure("KE", "0"))).toEqual([[[0, null]]]);
  });

  it("do not compare another unit", () => {
    expect(bars(figure("KE", "900", { unit: "km²" }), figure("UG", "2"))).toEqual([[[0, null]], [[0, 100]]]);
  });
});
