/** What a dashboard shows of the newest figures. The domain pack says which measures. */

import type { Figure, FiguresResult } from "@/lib/engine";

export const SHOWN_COUNTRIES = 8;
const SHOWN_VALUES = 3;

export interface Bar {
  figure: Figure;
  /** Where the bar starts and how long it is, in percent. Null if the unit is another one. */
  start: number;
  length: number | null;
}

export interface Row {
  code: string;
  name: string;
  bars: Bar[];
  /** Different values that are not shown. */
  more: number;
  isDisputed: boolean;
}

/** A country is "KE". Its parts are "KE-30", and regions of the world are numbers. */
const isCountry = (code: string | null): code is string => /^[A-Z]{2}$/.test(code ?? "");

/** The countries of one measure, the largest value first. Nothing is chosen between sources that disagree. */
export function rowsOf(measure: { key: string; unit: string }, { items, places }: FiguresResult): Row[] {
  const names = new Map(places.map((one) => [one.key, one.name ?? one.key]));
  const found = new Map<string, Figure[]>();
  for (const one of items) {
    if (`${one.indicator_key}.${one.measure_key}` === measure.key && isCountry(one.place_code)) {
      found.set(one.place_code, [...(found.get(one.place_code) ?? []), one]);
    }
  }
  // Only for the length of the bars. The value itself stays text.
  const sizes = [...found.values()].flat().filter((one) => one.unit === measure.unit).map((one) => Number(one.value));
  const lowest = Math.min(0, ...sizes);
  const range = Math.max(0, ...sizes) - lowest;
  const bar = (figure: Figure): Bar => {
    if (figure.unit !== measure.unit || range === 0) return { figure, start: 0, length: null };
    const value = Number(figure.value);
    return {
      figure,
      start: ((Math.min(0, value) - lowest) / range) * 100,
      length: (Math.abs(value) / range) * 100,
    };
  };
  return [...found]
    .map(([code, figures]) => {
      const different = distinct(figures);
      return {
        code,
        name: names.get(code) ?? code,
        bars: different.slice(0, SHOWN_VALUES).map(bar),
        more: Math.max(0, different.length - SHOWN_VALUES),
        isDisputed: figures.some((one) => one.conflicts.length > 0),
      };
    })
    // The first bar is the largest.
    .sort((a, b) => descending(a.bars[0]!.figure, b.bars[0]!.figure) || a.name.localeCompare(b.name));
}

/** The largest first, by every digit: a number would lose the last ones. */
export function descending(a: Figure, b: Figure): number {
  const digits = Math.max(...[a, b].map((one) => one.value.split(".")[1]?.length ?? 0));
  const whole = ({ value }: Figure) => {
    const [before, after = ""] = value.split(".");
    return BigInt(before + after.padEnd(digits, "0"));
  };
  const [one, other] = [whole(a), whole(b)];
  return one === other ? 0 : one < other ? 1 : -1;
}

/** Each value once, the largest first. Of the same one, that which a person checked. */
export function distinct(figures: Figure[]): Figure[] {
  const values = new Map<string, Figure>();
  for (const one of figures) {
    // "500.0" is "500". Not as a number, which could not keep every digit.
    const value = one.value.includes(".") ? one.value.replace(/\.?0+$/, "") : one.value;
    const key = `${value} ${one.unit}`;
    if (!values.has(key) || (one.is_confirmed && !values.get(key)!.is_confirmed)) values.set(key, one);
  }
  return [...values.values()].sort(descending);
}
