import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { loadDocument, read, webAddress } from "@/lib/cms";

const reader = vi.hoisted(() => ({ current: null as { token: string } | null }));
vi.mock("@/lib/session", () => ({ currentReader: async () => reader.current }));

const uuid = "7f1c0000-0000-4000-8000-000000000001";

beforeEach(() => {
  vi.stubEnv("CMS_URL", "http://cms:8080");
  vi.stubEnv("CMS_PUBLIC_URL", "https://cms.example.org");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  reader.current = null;
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("reads a document with what belongs to it", () => {
  const found = read({
    data: {
      type: "node--dataset",
      id: uuid,
      attributes: { title: "Rivers", field_authors: ["A. Writer"], field_source_url: { uri: "https://example.org/r" } },
      relationships: {
        field_document: { data: { type: "file--file", id: "f" } },
        // One of them is not included, because a visitor may not see it.
        field_countries: { data: [{ type: "t", id: "1" }, { type: "t", id: "2" }] },
        field_organisation: { data: null },
      },
    },
    included: [
      { type: "file--file", id: "f", attributes: { filename: "r.pdf", filesize: 10, uri: { url: "/system/files/r.pdf" } } },
      { type: "t", id: "1", attributes: { name: "Kenya" } },
    ],
  });
  expect(found).toMatchObject({
    title: "Rivers",
    authors: ["A. Writer"],
    countries: ["Kenya"],
    organisation: null,
    summary: null,
    sourceUrl: "https://example.org/r",
    file: { name: "r.pdf", url: "https://cms.example.org/system/files/r.pdf", bytes: 10 },
  });
});

it("links only to web addresses", () => {
  expect(webAddress("javascript:alert(1)")).toBeNull();
  expect(webAddress("data:text/html,x")).toBeNull();
  expect(webAddress("example")).toBeNull();
  expect(webAddress(null)).toBeNull();
  expect(webAddress("http://example.org")).toBe("http://example.org/");
});

it.each([
  [400, "missing"],
  [403, "missing"],
  [404, "missing"],
  [500, "unavailable"],
])("answers a %i of the CMS with %s", async (status, expected) => {
  vi.stubGlobal("fetch", async () => new Response("{}", { status }));
  expect(await loadDocument("dataset", uuid)).toBe(expected);
});

it("does not ask the CMS for anything else than a document", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  for (const [type, id] of [
    ["../user", uuid],
    ["dataset", "../../user/user"],
    ["dataset", ""],
    ["Dataset", uuid],
  ] as const) {
    expect(await loadDocument(type, id)).toBe("missing");
  }
  expect(fetch).not.toHaveBeenCalled();
});

it.each(["//other.example/a.pdf", "/\\other.example/a.pdf", "https://other.example/a.pdf", "//"])(
  "does not lead to a file elsewhere: %s",
  (url) => {
    const found = read({
      data: { type: "node--dataset", id: uuid, relationships: { field_document: { data: { type: "file--file", id: "f" } } } },
      included: [{ type: "file--file", id: "f", attributes: { filename: "a.pdf", uri: { url } } }],
    });
    expect(found.file).toBeNull();
  },
);

it("asks in the name of the reader, and shows only what is published", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  const answer = (attributes: object) =>
    fetch.mockResolvedValueOnce(new Response(JSON.stringify({ data: { type: "t", id: uuid, attributes } })));
  const authorization = () => fetch.mock.lastCall![1].headers.Authorization;
  answer({ title: "A", status: true, field_access_level: "public" });
  expect(await loadDocument("dataset", uuid)).toMatchObject({ isRestricted: false });
  expect(authorization()).toBeUndefined();
  reader.current = { token: "t1" };
  answer({ title: "A", status: true });
  expect(await loadDocument("dataset", uuid)).toMatchObject({ isRestricted: true });
  expect(authorization()).toBe("Bearer t1");
  for (const status of [false, undefined]) {
    answer({ title: "A", status, field_access_level: "restricted" });
    expect(await loadDocument("dataset", uuid)).toBe("missing");
  }
});
