const countries = new Intl.DisplayNames("en", { type: "region", fallback: "code" });

/** The name of a two-letter code, if the engine did not send one. */
export function countryName(code: string): string {
  return countries.of(code) ?? code;
}

const languages = new Intl.DisplayNames("en", { type: "language", fallback: "code" });

export function languageName(code: string): string {
  if (code === "und") return "Unknown language";
  try {
    return languages.of(code) ?? code;
  } catch {
    return code;
  }
}

/** "research_report" is "Research report". The CMS decides which types there are. */
export function typeName(key: string): string {
  const words = key.replaceAll("_", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** "2023-06-01" as "1 June 2023", in every time zone. */
export function dateText(date: string): string {
  const day = new Date(`${date}T00:00:00Z`);
  // 30 February would become a day in March.
  return Number.isNaN(day.getTime()) || !day.toISOString().startsWith(date)
    ? date
    : day.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

export function numberText(value: number): string {
  return value.toLocaleString("en");
}

/** A figure as the engine sends it. Never a number, which could not keep every digit. */
export function valueText(value: string): string {
  const [whole = "", fraction] = value.replace("-", "").split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+$)/g, ",");
  return `${value.startsWith("-") ? "−" : ""}${grouped}${fraction ? `.${fraction}` : ""}`;
}

/** The same without the fraction of a large number, for a glance. The list of figures has every digit. */
export function shortText(value: string): string {
  const [whole = "", fraction = ""] = value.replace("-", "").split(".");
  if (whole.length < 4) return valueText(value);
  // Not as a number, which could not keep every digit.
  const rounded = BigInt(whole) + (fraction >= "5" ? 1n : 0n);
  return valueText(`${value.startsWith("-") ? "-" : ""}${rounded}`);
}

export function sizeText(bytes: number): string {
  return bytes < 1_000_000
    ? `${numberText(Math.max(1, Math.round(bytes / 1000)))} kB`
    : `${(bytes / 1_000_000).toFixed(1)} MB`;
}

interface Place {
  page: number | null;
  row_start: number | null;
  row_end: number | null;
  block_start: number | null;
  block_end: number | null;
}

/** Where a passage stands, in the words that help to find it there. */
export function placeText(place: Place): string {
  const parts = [];
  if (place.page !== null) parts.push(`Page ${place.page}`);
  if (place.page === null && place.block_start !== null) {
    parts.push(range("Paragraph", place.block_start, place.block_end));
  }
  if (place.row_start !== null) parts.push(range("Row", place.row_start, place.row_end));
  return parts.join(", ");
}

function range(word: string, start: number, end: number | null): string {
  return end === null || end === start ? `${word} ${start}` : `${word}s ${start}–${end}`;
}

/** "CC-BY-SA-4.0" as people write it: "CC BY-SA 4.0". */
export function licenceName(code: string): string {
  if (code === "unknown") return "Not known. Ask the publisher before you reuse it.";
  if (code === "all-rights-reserved") return "All rights reserved";
  return code.replace(/^CC-/, "CC ").replace(/-(?=[\d.]+$)/, " ");
}
