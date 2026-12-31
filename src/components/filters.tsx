import type { FacetValue } from "@/lib/engine";
import { languageName, numberText, typeName } from "@/lib/format";
import { FILTER_NAMES, FILTERS, type FilterName, type Search } from "@/lib/query";

const TITLES: Record<FilterName, string> = {
  country: "Country",
  indicator: "Has figures on",
  year: "Year of publication",
  type: "Type",
  domain: "Subject",
  language: "Language",
};
const SHOWN = 8;

export function valueName(name: FilterName, value: FacetValue): string {
  const key = String(value.key);
  if (value.name) return value.name;
  if (name === "type") return typeName(key);
  if (name === "language") return languageName(key);
  return key;
}

/** The values to offer: what the engine counted, and what was chosen though nothing has it. */
export function choices(
  name: FilterName,
  chosen: string[],
  counted: FacetValue[],
): (FacetValue & { label: string; isChosen: boolean })[] {
  const known = new Set(counted.map((one) => String(one.key)));
  const missing = chosen.filter((key) => !known.has(key)).map((key) => ({ key, name: null, count: 0 }));
  const all = [...counted, ...missing].map((one) => ({
    ...one,
    label: valueName(name, one),
    isChosen: chosen.includes(String(one.key)),
  }));
  // The newest year first. The others as the engine sent them, the most frequent first.
  if (name === "year") all.sort((a, b) => Number(b.key) - Number(a.key));
  return all;
}

/** A part of the search form, so it needs no script. */
export function Filters({ search, facets }: { search: Search; facets: Record<string, FacetValue[]> }) {
  return FILTER_NAMES.map((name) => {
    const values = choices(name, search.filters[name], facets[FILTERS[name]] ?? []);
    if (values.length === 0) return null;
    const first = values.slice(0, SHOWN);
    const rest = values.slice(SHOWN);
    const boxes = (some: typeof values) =>
      some.map((value) => (
        <label key={value.key} className="choice">
          <input type="checkbox" name={name} value={value.key} defaultChecked={value.isChosen} />
          <span>{value.label}</span>
          <span className="count">
            {numberText(value.count)}
            <span className="hidden"> {value.count === 1 ? "document" : "documents"}</span>
          </span>
        </label>
      ));
    return (
      <fieldset key={name}>
        <legend>{TITLES[name]}</legend>
        {boxes(first)}
        {rest.length > 0 && (
          <details open={rest.some((value) => value.isChosen)}>
            <summary>
              {rest.length} more<span className="hidden"> in {TITLES[name]}</span>
            </summary>
            {boxes(rest)}
          </details>
        )}
      </fieldset>
    );
  });
}
