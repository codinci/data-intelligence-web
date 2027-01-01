import "server-only";

import { config } from "./config";
import { currentReader } from "./session";

interface Resource {
  type: string;
  id: string;
  attributes?: Record<string, unknown>;
  relationships?: Record<string, { data?: Reference | Reference[] | null }>;
}

type Reference = { type: string; id: string };

export interface CmsDocument {
  title: string;
  isRestricted: boolean;
  summary: string | null;
  authors: string[];
  organisation: string | null;
  projects: string[];
  publicationDate: string | null;
  version: string | null;
  language: string | null;
  licence: string | null;
  sourceUrl: string | null;
  countries: string[];
  regions: string[];
  indicators: string[];
  topics: string[];
  file: { name: string; url: string; bytes: number | null } | null;
}

const INCLUDED = [
  "field_document",
  "field_organisation",
  "field_projects",
  "field_countries",
  "field_regions",
  "field_indicators",
  "field_research_topics",
];

const isWord = (value: string) => /^[a-z][a-z0-9_]{0,63}$/.test(value);
const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

/**
 * A document as this reader may see it.
 *
 * The CMS decides, at this moment. "missing" is the answer both for a document that does not
 * exist and for one that this reader may not see, so that the page does not tell which.
 */
export async function loadDocument(
  type: string,
  uuid: string,
): Promise<CmsDocument | "missing" | "unavailable"> {
  // Both come from the address, and become a part of another one.
  if (!isWord(type) || !isUuid(uuid)) {
    return "missing";
  }
  const reader = await currentReader();
  const url = new URL(`/jsonapi/node/${type}/${uuid}`, config.cmsUrl);
  url.searchParams.set("include", INCLUDED.join(","));
  try {
    const response = await fetch(url, {
      headers: {
        Accept: "application/vnd.api+json",
        ...(reader && { Authorization: `Bearer ${reader.token}` }),
      },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(12_000),
    });
    // 400: a type without these fields, such as an organisation. It is no document.
    if ([400, 401, 403, 404].includes(response.status)) {
      return "missing";
    }
    if (!response.ok) {
      throw new Error(`The CMS answered ${response.status}.`);
    }
    const body = (await response.json()) as { data: Resource; included?: Resource[] };
    // Authors can see their own drafts there. The portal shows what is published.
    return body.data.attributes?.status === true ? read(body) : "missing";
  } catch (error) {
    console.error("Loading failed:", error instanceof Error ? error.message : "unknown error");
    return "unavailable";
  }
}

export function read(body: { data: Resource; included?: Resource[] }): CmsDocument {
  const { attributes = {}, relationships = {} } = body.data;
  const included = new Map((body.included ?? []).map((one) => [`${one.type} ${one.id}`, one]));
  const related = (field: string) =>
    [relationships[field]?.data ?? []]
      .flat()
      // What this reader may not see is not included.
      .flatMap((one) => included.get(`${one.type} ${one.id}`) ?? []);
  const names = (field: string) =>
    related(field).flatMap((one) => text(one.attributes?.name) ?? text(one.attributes?.title) ?? []);
  const file = related("field_document")[0]?.attributes;
  const url = fileAddress(text((file?.uri as { url?: unknown } | undefined)?.url));
  return {
    title: text(attributes.title) ?? "",
    isRestricted: attributes.field_access_level !== "public",
    summary: text(attributes.field_summary),
    authors: [attributes.field_authors ?? []].flat().flatMap((one) => text(one) ?? []),
    organisation: names("field_organisation")[0] ?? null,
    projects: names("field_projects"),
    publicationDate: text(attributes.field_publication_date),
    version: text(attributes.field_document_version),
    language: text(attributes.field_document_language),
    licence: text(attributes.field_licence),
    sourceUrl: webAddress(text((attributes.field_source_url as { uri?: unknown } | null)?.uri)),
    countries: names("field_countries"),
    regions: names("field_regions"),
    indicators: names("field_indicators"),
    topics: names("field_research_topics"),
    file:
      file && url
        ? {
            name: text(file.filename) ?? "document",
            url,
            bytes: typeof file.filesize === "number" ? file.filesize : null,
          }
        : null,
  };
}

/** Plain text. A long text field has it as "value", without the format applied. */
function text(value: unknown): string | null {
  if (typeof value === "object" && value !== null && "value" in value) {
    return text(value.value);
  }
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

/** The address of a file of the CMS. "//other.example/a.pdf" is a path too, but leads elsewhere. */
function fileAddress(path: string | null): string | null {
  if (!path?.startsWith("/") || !URL.canParse(path, config.cmsPublicUrl)) {
    return null;
  }
  const url = new URL(path, config.cmsPublicUrl);
  return url.origin === new URL(config.cmsPublicUrl).origin ? url.href : null;
}

/** An address that is safe as a link: "javascript:" would run in our page. */
export function webAddress(value: string | null): string | null {
  try {
    const url = new URL(value ?? "");
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}
