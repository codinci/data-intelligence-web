/** One measure on a map and over time. */

import type { Figure } from "@/lib/engine";
import { distinct, type Row } from "@/lib/overview";
import { MAX_VALUES, type Params, valuesOf } from "@/lib/query";

export const MAX_COUNTRIES = 6;
export const STEPS = 4;

export interface Comparison {
  measure: string | null;
  countries: string[];
  /** The address chose more than can be shown. */
  isCut: boolean;
}

export function readComparison(params: Params): Comparison {
  const measure = valuesOf(params.measure)[0] ?? "";
  const countries = [...new Set(valuesOf(params.country).filter((one) => /^[A-Z]{2}$/.test(one)))].slice(0, MAX_VALUES);
  return {
    measure: /^[a-z0-9_]+(\.[a-z0-9_]+){2}$/.test(measure) && measure.length <= 200 ? measure : null,
    countries: countries.slice(0, MAX_COUNTRIES),
    isCut: countries.length > MAX_COUNTRIES,
  };
}

export function comparisonHref(measure: string, countries: string[] = []): string {
  return `/compare?${new URLSearchParams([["measure", measure], ...countries.map((one) => ["country", one])])}`;
}

export interface Step {
  /** The lowest and the highest value in it, as the figures have them. */
  from: string;
  to: string;
  codes: string[];
}

/**
 * The colours of the map: as many countries in each step as possible, and the same value always
 * in the same one. Countries whose sources disagree are in none, because that would pick a source.
 */
export function stepsOf(rows: Row[]): Step[] {
  const known = rows.filter((row) => !row.isDisputed && row.bars[0]!.length !== null).toReversed();
  const values = [...new Set(known.map((row) => row.bars[0]!.figure.value))];
  const count = Math.min(STEPS, values.length);
  const steps: Step[] = [];
  let last = -1;
  known.forEach((row, index) => {
    const value = row.bars[0]!.figure.value;
    const step = steps.at(-1);
    const wanted = Math.floor((index * count) / known.length);
    if (step && (wanted === last || step.to === value)) {
      step.to = value;
      step.codes.push(row.code);
    } else {
      steps.push({ from: value, to: value, codes: [row.code] });
      last = wanted;
    }
  });
  return steps;
}

export interface Point {
  figure: Figure;
  /** In percent from the left and from the top. */
  x: number;
  y: number;
}

export interface Line {
  code: string;
  points: Point[];
  /** Between two dates with one value each. */
  joins: [Point, Point][];
  /** Figures for more than a year, which are no point in time. */
  long: number;
}

export interface Chart {
  lines: Line[];
  firstYear: number;
  lastYear: number;
  /** What stands at the ends of the axis. Null if nothing is below zero, or above it. */
  bottom: string | null;
  top: string | null;
  /** In percent from the top. */
  zero: number;
}

const DAY = 86_400_000;

/** All charts have the same axes, so that they can be compared. */
export function chartOf(figures: Figure[], codes: string[], unit: string): Chart | null {
  const usable = figures.filter((one) => one.unit === unit && one.period_start && one.period_end);
  const isLong = (one: Figure) => Date.parse(one.period_end!) - Date.parse(one.period_start!) > 366 * DAY;
  const dated = usable.filter((one) => !isLong(one));
  if (dated.length === 0) return null;
  const middle = (one: Figure) => (Date.parse(one.period_start!) + Date.parse(one.period_end!)) / 2;
  const years = dated.map((one) => Number(one.period_start!.slice(0, 4)));
  const [firstYear, lastYear] = [Math.min(...years), Math.max(...years)];
  const [start, end] = [Date.UTC(firstYear, 0, 1), Date.UTC(lastYear + 1, 0, 1)];
  const values = dated.map((one) => Number(one.value));
  const lowest = Math.min(0, ...values);
  const highest = Math.max(0, ...values);
  const text = (end: number) => (end === 0 ? null : dated[values.indexOf(end)]!.value);
  const down = (value: number) => (highest === lowest ? 100 : ((highest - value) / (highest - lowest)) * 100);
  const lines = codes.map((code) => {
    const own = dated.filter((one) => one.place_code === code);
    const times = Map.groupBy(own, (one) => `${one.period_start} ${one.period_end}`);
    const groups = [...times.values()]
      .map((group) =>
        distinct(group).map((figure) => ({
          figure,
          x: ((middle(figure) - start) / (end - start)) * 100,
          y: down(Number(figure.value)),
        })),
      )
      .sort((a, b) => a[0]!.x - b[0]!.x);
    return {
      code,
      points: groups.flat(),
      joins: groups.slice(1).flatMap((group, index): [Point, Point][] => {
        const before = groups[index]!;
        return group.length === 1 && before.length === 1 ? [[before[0]!, group[0]!]] : [];
      }),
      long: usable.filter((one) => one.place_code === code && isLong(one)).length,
    };
  });
  return { lines, firstYear, lastYear, bottom: text(lowest), top: text(highest), zero: down(0) };
}
