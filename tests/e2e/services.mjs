/**
 * Stands for the engine and the CMS in the browser tests. Everything here is made up.
 *
 * It checks the signature as the engine does, and can be told to fail: a search for "down",
 * figures from 1999, the domain "down" and the document whose UUID ends in 3 get no answer.
 */
import { createHash, createHmac } from "node:crypto";
import { createServer } from "node:http";

const uuid = (last) => `7f1c0000-0000-4000-8000-00000000000${last}`;
const passage = (place, ...text) => ({
  page: null,
  row_start: null,
  row_end: null,
  block_start: null,
  block_end: null,
  headings: [],
  ...place,
  text: text.map((part, index) => ({ text: part, is_match: index % 2 === 1 })),
});
const hit = (last, title, more = {}) => ({
  document_uuid: uuid(last),
  title,
  bundle: "research_report",
  domain: "test",
  countries: ["KE"],
  indicators: [],
  language: "en",
  licence: null,
  publication_date: "2023-06-01",
  source_url: null,
  is_doubtful: false,
  is_cut: false,
  passages: [],
  ...more,
});
const documents = [
  hit(1, "Made-up report on trees", {
    passages: [
      passage({ page: 9, headings: ["Results"] }, "Here a ", "tree", " stands."),
      passage({ row_start: 1, row_end: 3 }, "<script>document.title='broken'</script> | ", "tree", " | <b>1</b>"),
    ],
  }),
  hit(2, "Made-up table", {
    bundle: "dataset",
    countries: ["KE", "UG", "TZ", "ET"],
    language: "sw",
    is_doubtful: true,
    is_cut: true,
  }),
  hit(3, "A report whose page does not load"),
];
const countries = ["Kenya", "Uganda", "Tanzania", "Ethiopia", "Rwanda", "Burundi", "Somalia", "Sudan", "Chad", "Mali"];
const codes = ["KE", "UG", "TZ", "ET", "RW", "BI", "SO", "SD", "TD", "ML"];

function search({ q, countries: chosen = [], offset }) {
  if (q === "nothing") return { total: 0, items: [], facets: {} };
  const items = documents.filter((one) => chosen.length === 0 || one.countries.some((code) => chosen.includes(code)));
  return {
    total: q === "many" ? 45 : items.length,
    items: q === "many" && offset > 40 ? [] : items,
    facets: {
      countries: codes.map((key, index) => ({ key, name: countries[index], count: 10 - index })),
      years: [{ key: 2023, name: null, count: 3 }],
      bundles: [
        { key: "research_report", name: null, count: 2 },
        { key: "dataset", name: null, count: 1 },
      ],
      languages: [{ key: "sw", name: null, count: 1 }],
    },
  };
}

const figure = (id, last, more = {}) => ({
  id,
  document_uuid: uuid(last),
  indicator_key: "test.trees",
  indicator: "Trees",
  measure_key: "number",
  measure: "Number of trees",
  value: "1234567.50",
  unit: "trees",
  quote: "A made-up sentence about <b>1,234,567.50</b> trees.",
  period: "2022",
  period_start: "2022-01-01",
  period_end: "2023-01-01",
  place: "Kenya",
  place_code: "KE",
  page: 9,
  block: null,
  row: null,
  is_confirmed: false,
  conflicts: [],
  ...more,
});
const figures = [
  figure(11, 1, {
    conflicts: [{ id: 12, document_uuid: uuid(2), value: "-3", unit: "trees", page: null, row: 4 }],
  }),
  figure(12, 2, { value: "-3", quote: "=1+1", page: null, row: 4, is_confirmed: true, place: "Uganda", place_code: "UG" }),
  figure(16, 1, { value: "7", unit: "old trees", place: "Rwanda", place_code: "RW" }),
  figure(14, 1, { measure_key: "height", measure: "Height", value: "13", unit: "m", place: null }),
  figure(13, 1, { measure_key: "height", measure: "Height", value: "12", unit: "m", place: null, place_code: null, period: null }),
];

function findFigures({ document_uuid, measures = [], places = [], newest: isNewest, from_year, to_year, offset, limit }) {
  if (from_year === 1998) return { total: 0, items: [], documents: {}, measures: [], places: [] };
  const items = (isNewest ? newest : figures).filter(
    (one) =>
      (!document_uuid || one.document_uuid === document_uuid) &&
      (!measures.length || measures.includes(`${one.indicator_key}.${one.measure_key}`)) &&
      (!places.length || places.includes(one.place_code)),
  );
  return {
    total: to_year === 2001 ? 120 : measures.includes("test.trees.last") || places.includes("ML") || places.includes("RW") ? 5001 : items.length,
    items: offset > 100 ? [] : items.slice(0, limit),
    documents: {
      [uuid(1)]: { title: "Made-up report on trees", bundle: "research_report" },
      [uuid(2)]: { title: "Made-up table", bundle: "dataset" },
    },
    measures: [
      { key: "test.trees.number", indicator: "Trees", measure: "Number of trees", count: 2 },
      { key: "test.trees.height", indicator: "Trees", measure: "Height", count: 1 },
    ],
    places: [
      { key: "KE", name: "Kenya", count: 1 },
      { key: "UG", name: "Uganda", count: 1 },
      { key: "RW", name: "Rwanda", count: 1 },
    ],
  };
}

const domains = [
  {
    key: "test",
    name: "Trees and shrubs",
    dashboard: [
      { key: "test.trees.number", indicator: "Trees", measure: "Number of trees", unit: "trees" },
      { key: "test.shrubs.number", indicator: "Shrubs", measure: "Number of shrubs", unit: "shrubs" },
    ],
  },
  {
    key: "other",
    name: "Heights",
    dashboard: [{ key: "test.trees.height", indicator: "Trees", measure: "Height", unit: "m" }],
  },
  {
    key: "large",
    name: "More than one answer holds",
    dashboard: [
      { key: "test.trees.height", indicator: "Trees", measure: "Height", unit: "m" },
      { key: "test.trees.last", indicator: "Trees", measure: "Last", unit: "m" },
    ],
  },
  { key: "none", name: "Without an overview", dashboard: [] },
  { key: "down", name: "Does not load", dashboard: [{ key: "test.trees.down", indicator: "x", measure: "x", unit: "x" }] },
];
/** For the overview, Kenya has two values that disagree. */
const newest = [...figures, figure(15, 2, { value: "900000", page: null, row: 5, is_confirmed: true })];

function isSigned(request, body) {
  const h = (name) => request.headers[`x-nuruiq-${name}`];
  const hash = createHash("sha256").update(body).digest("hex");
  const message = [request.method, request.url, h("key-id"), h("timestamp"), h("nonce"), hash].join("\n");
  const expected = createHmac("sha256", process.env.PORTAL_SECRET).update(message).digest("hex");
  return h("signature") === expected && h("content-sha256") === hash;
}

createServer(async (request, response) => {
  let body = "";
  for await (const chunk of request) body += chunk;
  const answer = (status, content) => {
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(JSON.stringify(content));
  };
  if (request.url === "/ready") return answer(200, {});
  if (request.url === "/v1/search") {
    const query = JSON.parse(body);
    if (!isSigned(request, body)) return answer(401, {});
    return query.q === "down" ? answer(503, {}) : answer(200, search(query));
  }
  if (request.url === "/v1/domains" && request.method === "GET") {
    return isSigned(request, body) ? answer(200, { domains }) : answer(401, {});
  }
  if (request.url === "/v1/observations/search") {
    const query = JSON.parse(body);
    if (!isSigned(request, body)) return answer(401, {});
    return query.from_year === 1999 || query.measures?.includes("test.trees.down") ? answer(503, {}) : answer(200, findFigures(query));
  }
  if (request.url.startsWith(`/jsonapi/node/research_report/${uuid(1)}?`)) {
    return answer(200, {
      data: {
        type: "node--research_report",
        id: uuid(1),
        attributes: {
          title: "Made-up report on trees",
          field_summary: "A summary that nobody wrote.\n\nWith <b>two</b> paragraphs.",
          field_publication_date: "2023-06-01",
          field_licence: "CC-BY-4.0",
          field_source_url: { uri: "https://example.org/trees" },
          field_authors: ["A. Writer", "B. Writer"],
        },
        relationships: { field_document: { data: { type: "file--file", id: "f" } } },
      },
      included: [
        {
          type: "file--file",
          id: "f",
          attributes: { filename: "trees.pdf", filesize: 2_340_000, uri: { url: "/system/files/trees.pdf" } },
        },
      ],
    });
  }
  return answer(request.url.includes(uuid(3)) ? 500 : 403, {});
}).listen(4100);
