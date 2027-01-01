/**
 * Stands for the engine and the CMS in the browser tests. Everything here is made up.
 *
 * It checks the signature as the engine does, and can be told to fail: a search for "down",
 * figures from 1999, the domain "down" and the document whose UUID ends in 3 get no answer.
 *
 * People sign in without a password here. Who comes next is set at /next: "ada" sees her own
 * restricted report, "eve" all of them, and "down" makes the check of the account fail.
 */
import { createHash, createHmac, randomBytes } from "node:crypto";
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
  is_restricted: false,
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

const restricted = {
  own: [hit(4, "Ada’s restricted report", { is_restricted: true })],
  all: [hit(4, "Ada’s restricted report", { is_restricted: true }), hit(5, "Another restricted report", { is_restricted: true })],
};

function search({ q, countries: chosen = [], offset, reader }) {
  if (q === "nothing") return { total: 0, items: [], facets: {} };
  const items = [...(restricted[passes.get(reader)] ?? []), ...documents].filter((one) => chosen.length === 0 || one.countries.some((code) => chosen.includes(code)));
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

function findFigures({ document_uuid, measures = [], places = [], newest: isNewest, from_year, to_year, offset, limit, reader }) {
  if (from_year === 1998) return { total: 0, items: [], documents: {}, measures: [], places: [] };
  const mine = passes.has(reader) ? [figure(17, 4, { value: "42", place: "Tanzania", place_code: "TZ" })] : [];
  const items = [...(isNewest ? newest : figures), ...mine].filter(
    (one) =>
      (!document_uuid || one.document_uuid === document_uuid) &&
      (!measures.length || measures.includes(`${one.indicator_key}.${one.measure_key}`)) &&
      (!places.length || places.includes(one.place_code)),
  );
  return {
    total: to_year === 2001 ? 120 : measures.includes("test.trees.last") || places.includes("ML") || places.includes("RW") ? 5001 : items.length,
    items: offset > 100 ? [] : items.slice(0, limit),
    documents: {
      [uuid(1)]: { title: "Made-up report on trees", bundle: "research_report", is_restricted: false },
      [uuid(2)]: { title: "Made-up table", bundle: "dataset", is_restricted: false },
      ...(mine.length > 0 && { [uuid(4)]: { title: "Ada’s restricted report", bundle: "research_report", is_restricted: true } }),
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

const source = (last, title, place, more = {}) => {
  const where = passage(place);
  delete where.text;
  return { document_uuid: uuid(last), title, bundle: "research_report", is_restricted: false, is_doubtful: false, ...where, ...more };
};
const sources = [
  source(1, "Made-up report on trees", { page: 9, headings: ["2022", "Results"] }),
  source(2, "Made-up table", { row_start: 1, row_end: 3 }, { bundle: "dataset", is_doubtful: true }),
];

/** What comes back depends on a word of the question. */
function answerTo({ question, reader }) {
  if (question.includes("down")) return [503, { type: "urn:nuruiq:problem:answers_unavailable" }];
  if (question.includes("busy")) return [503, { type: "urn:nuruiq:problem:model_busy" }];
  const empty = { statements: [], sources, model: "made-up:1b" };
  if (question.includes("unknown")) return [200, { ...empty, status: "insufficient" }];
  if (question.includes("nothing")) return [200, { ...empty, status: "insufficient", sources: [] }];
  if (question.includes("invented")) return [200, { ...empty, status: "unverified" }];
  const mine = passes.has(reader) ? [source(4, "Ada’s restricted report", { page: 2 }, { is_restricted: true })] : [];
  const statements = [
    { text: "There are 1,234 made-up trees.", quote: "In all, <b>1,234</b> trees stand here.", source: 0 },
    { text: "Two of them are old.", quote: "old | 2\nyoung | 1,232", source: 1 },
    ...mine.map(() => ({ text: "One is Ada’s.", quote: "One of them belongs to Ada.", source: 2 })),
  ];
  return [200, { status: "answered", statements, sources: [...sources, ...mine], model: "made-up:1b" }];
}

function isSigned(request, body) {
  const h = (name) => request.headers[`x-nuruiq-${name}`];
  const hash = createHash("sha256").update(body).digest("hex");
  const message = [request.method, request.url, h("key-id"), h("timestamp"), h("nonce"), hash].join("\n");
  const expected = createHmac("sha256", process.env.PORTAL_SECRET).update(message).digest("hex");
  return h("signature") === expected && h("content-sha256") === hash;
}

const passes = new Map([["pass-own", "own"], ["pass-all", "all"]]);
const people = {
  ada: { name: "Ada", restricted: "own", pass: "pass-own" },
  eve: { name: "Eve", restricted: "all", pass: "pass-all" },
};
let next = "ada";
const codes_given = new Map();
const tokens = new Map();

/** The parts of the CMS about people. Returns nothing for another address. */
function account(request, body) {
  const url = new URL(request.url, "http://cms");
  const token = request.headers.authorization?.replace("Bearer ", "");
  if (url.pathname === "/next") {
    next = url.searchParams.get("name");
    return [200, {}];
  }
  if (url.pathname === "/oauth/authorize") {
    const given = Object.fromEntries(url.searchParams);
    if (given.client_id !== "portal" || given.response_type !== "code" || given.scope !== "portal" || given.code_challenge_method !== "S256") return [400, {}];
    const code = randomBytes(8).toString("hex");
    codes_given.set(code, given);
    return [303, {}, `${given.redirect_uri}?${new URLSearchParams({ code, state: given.state })}`];
  }
  if (url.pathname === "/oauth/token") {
    const given = Object.fromEntries(new URLSearchParams(body));
    const started = codes_given.get(given.code);
    codes_given.delete(given.code);
    const isRight =
      started?.redirect_uri === given.redirect_uri &&
      given.client_secret === process.env.PORTAL_OAUTH_SECRET &&
      createHash("sha256").update(given.code_verifier).digest("base64url") === started.code_challenge;
    if (!isRight) return [400, {}];
    const value = `token-${randomBytes(8).toString("hex")}`;
    tokens.set(value, next);
    return [200, { access_token: value, token_type: "Bearer", expires_in: 3600 }];
  }
  if (url.pathname === "/portal/reader") {
    if (tokens.get(token) === "down") return [500, {}];
    return people[tokens.get(token)] ? [200, people[tokens.get(token)]] : [401, {}];
  }
  if (url.pathname === "/portal/sign-out") return tokens.delete(token) ? [204] : [401, {}];
  if (url.pathname === "/end-all") {
    tokens.clear();
    return [200, {}];
  }
  return null;
}

createServer(async (request, response) => {
  let body = "";
  for await (const chunk of request) body += chunk;
  const answer = (status, content) => {
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(JSON.stringify(content));
  };
  if (request.url === "/ready") return answer(200, {});
  const [status, content, location] = account(request, body) ?? [];
  if (status) {
    response.writeHead(status, { "Content-Type": "application/json", ...(location && { Location: location }) });
    return response.end(content && JSON.stringify(content));
  }
  if (request.url === "/v1/search") {
    const query = JSON.parse(body);
    if (!isSigned(request, body)) return answer(401, {});
    return query.q === "down" ? answer(503, {}) : answer(200, search(query));
  }
  if (request.url === "/v1/answers") {
    if (!isSigned(request, body)) return answer(401, {});
    const [code, content] = answerTo(JSON.parse(body));
    // Long enough to see that the page says so.
    return setTimeout(() => answer(code, content), 400);
  }
  if (request.url === "/v1/domains" && request.method === "GET") {
    return isSigned(request, body) ? answer(200, { domains }) : answer(401, {});
  }
  if (request.url === "/v1/observations/search") {
    const query = JSON.parse(body);
    if (!isSigned(request, body)) return answer(401, {});
    return query.from_year === 1999 || query.measures?.includes("test.trees.down") ? answer(503, {}) : answer(200, findFigures(query));
  }
  const relationships = { field_document: { data: { type: "file--file", id: "f" } } };
  const attributesOfFile = { filename: "trees.pdf", filesize: 2_340_000, uri: { url: "/system/files/trees.pdf" } };
  const file = { type: "file--file", id: "f", attributes: attributesOfFile };
  // One of Ada's, and a draft of hers.
  for (const [last, isPublished] of [[4, true], [6, false]]) {
    if (request.url.startsWith(`/jsonapi/node/research_report/${uuid(last)}?`) && people[tokens.get(request.headers.authorization?.slice(7))]) {
      const attributes = { title: "Ada’s restricted report", status: isPublished, field_access_level: "restricted" };
      return answer(200, { data: { type: "node--research_report", id: uuid(last), attributes, relationships }, included: [file] });
    }
  }
  if (request.url.startsWith(`/jsonapi/node/research_report/${uuid(1)}?`)) {
    return answer(200, {
      data: {
        type: "node--research_report",
        id: uuid(1),
        attributes: {
          title: "Made-up report on trees",
          status: true,
          field_access_level: "public",
          field_summary: "A summary that nobody wrote.\n\nWith <b>two</b> paragraphs.",
          field_publication_date: "2023-06-01",
          field_licence: "CC-BY-4.0",
          field_source_url: { uri: "https://example.org/trees" },
          field_authors: ["A. Writer", "B. Writer"],
        },
        relationships,
      },
      included: [file],
    });
  }
  return answer(request.url.includes(uuid(3)) ? 500 : 403, {});
}).listen(4100);
