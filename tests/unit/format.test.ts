import { expect, it } from "vitest";

import { dateText, languageName, licenceName, placeText, shortText, sizeText, typeName, valueText } from "@/lib/format";

const nowhere = { page: null, row_start: null, row_end: null, block_start: null, block_end: null };

it.each([
  [{ ...nowhere, page: 9 }, "Page 9"],
  [{ ...nowhere, row_start: 2, row_end: 40 }, "Rows 2–40"],
  [{ ...nowhere, block_start: 3, block_end: 3 }, "Paragraph 3"],
  [{ ...nowhere, block_start: 3, block_end: 3, row_start: 1, row_end: 5 }, "Paragraph 3, Rows 1–5"],
  [nowhere, ""],
])("says where a passage stands", (place, expected) => {
  expect(placeText(place)).toBe(expected);
});

it("writes names, dates and sizes", () => {
  expect(typeName("research_report")).toBe("Research report");
  expect(dateText("2023-06-01")).toBe("1 June 2023");
  expect(dateText("soon")).toBe("soon");
  expect(dateText("2025-02-29")).toBe("2025-02-29");
  expect(languageName("sw")).toBe("Swahili");
  expect(languageName("und")).toBe("Unknown language");
  expect(languageName("not a code")).toBe("not a code");
  expect(sizeText(20)).toBe("1 kB");
  expect(sizeText(2_340_000)).toBe("2.3 MB");
});

it("a licence reads as people write it, and an unknown one gives no permission", () => {
  expect(licenceName("CC-BY-SA-4.0")).toBe("CC BY-SA 4.0");
  expect(licenceName("CC0-1.0")).toBe("CC0 1.0");
  expect(licenceName("all-rights-reserved")).toBe("All rights reserved");
  expect(licenceName("unknown")).toMatch(/^Not known/);
});

it.each([
  ["808848", "808,848"],
  ["12345678901234567890.123456", "12,345,678,901,234,567,890.123456"],
  ["-1200.5", "−1,200.5"],
  ["0.0001", "0.0001"],
  ["100", "100"],
])("groups the digits of %s and loses none", (value, expected) => {
  expect(valueText(value)).toBe(expected);
});

it("leaves out the fraction of a large number only", () => {
  const values = ["265260817.976", "-1234.5", "1999.49", "9999.5", "999.75", "11.6", "9007199254740993.1"];
  expect(values.map(shortText)).toEqual([
    "265,260,818",
    "−1,235",
    "1,999",
    "10,000",
    "999.75",
    "11.6",
    "9,007,199,254,740,993",
  ]);
});
