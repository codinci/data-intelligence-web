/**
 * Stands for the engine and the CMS in the browser tests. Everything here is made up.
 *
 * It checks the signature as the engine does, and can be told to fail: a search for "down"
 * and the document whose UUID ends in 3 get no answer.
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
