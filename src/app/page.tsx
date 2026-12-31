import type { Metadata } from "next";
import { PageLink } from "@/components/page-link";

import { Scope } from "@/components/account";
import { choices, Filters } from "@/components/filters";
import { Notice } from "@/components/notice";
import { Pages } from "@/components/pages";
import { Result } from "@/components/result";
import { type SearchResult, searchDocuments } from "@/lib/engine";
import { numberText } from "@/lib/format";
import {
  FILTER_NAMES,
  FILTERS,
  hasFilters,
  LAST_PAGE,
  MAX_VALUES,
  MAX_WORDS,
  PAGE_SIZE,
  type Params,
  readSearch,
  type Search,
  searchHref,
  without,
} from "@/lib/query";

interface Props {
  searchParams: Promise<Params>;
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { q } = readSearch(await searchParams);
  return q ? { title: { absolute: `“${q}” – NuruIQ` }, robots: { index: false } } : { title: { absolute: "NuruIQ – documents" } };
}

export default async function SearchPage({ searchParams }: Props) {
  const search = readSearch(await searchParams);
  const found = await searchDocuments(search);
  return (
    // A form that is sent as an address, so a search can be shared and works without a script.
    // The key makes a new form for each search: otherwise "Clear" would leave the old boxes.
    <form action="/" method="get" key={searchHref(search)} role="search" aria-label="Documents">
      <h1>{search.q ? "Search results" : "Documents"}</h1>
      <Scope />
      <div className="ask">
        <label htmlFor="q">Words, or a “phrase” in quotation marks</label>
        <div>
          <input id="q" name="q" type="search" defaultValue={search.q} maxLength={MAX_WORDS} />
          <button type="submit">Search</button>
        </div>
      </div>
      {found ? (
        <Answer search={search} found={found} />
      ) : (
        <Notice title="The search does not answer at the moment">
          <p>
            Nothing is lost. <PageLink href={searchHref(search, { page: search.page })}>Try again</PageLink>{" "}
            in a minute.
          </p>
        </Notice>
      )}
    </form>
  );
}

function Answer({ search, found }: { search: Search; found: SearchResult }) {
  const countries = new Map(
    (found.facets.countries ?? []).flatMap((one) => (one.name ? [[String(one.key), one.name]] : [])),
  );
  return (
    <div className="columns">
      <section aria-labelledby="results">
        <div className="summary">
          <h2 id="results">
            {numberText(found.total)} {found.total === 1 ? "document" : "documents"}
          </h2>
          {search.q && (
            <p className="sort">
              Sorted by{" "}
              {search.sort === "newest" ? (
                <>
                  <strong>date</strong> · <PageLink href={searchHref(search, { sort: "relevance" })}>best match</PageLink>
                  <input type="hidden" name="sort" value="newest" />
                </>
              ) : (
                <>
                  <strong>best match</strong> · <PageLink href={searchHref(search, { sort: "newest" })}>date</PageLink>
                </>
              )}
            </p>
          )}
        </div>
        <p className="narrow">
          <a href="#filters">Go to the filters</a>
        </p>
        {search.isCut && (
          <p className="warning">
            You chose more than {MAX_VALUES} values of one filter. Only the first {MAX_VALUES} were used.
          </p>
        )}
        <Chosen search={search} found={found} />
        {found.items.map((hit) => (
          <Result key={hit.document_uuid} hit={hit} names={countries} />
        ))}
        {found.items.length === 0 && <Nothing search={search} total={found.total} />}
        <Pages
          page={search.page}
          last={Math.min(Math.ceil(found.total / PAGE_SIZE), LAST_PAGE)}
          href={(page) => searchHref(search, { page })}
        />
      </section>
      <section className="filters" aria-labelledby="filters">
        <h2 id="filters" tabIndex={-1}>Filters</h2>
        <Filters search={search} facets={found.facets} />
        <button type="submit" className="quiet">
          Apply filters
        </button>
      </section>
    </div>
  );
}

function Chosen({ search, found }: { search: Search; found: SearchResult }) {
  if (!hasFilters(search)) return null;
  return (
    <ul className="chosen" aria-label="Chosen filters">
      {FILTER_NAMES.flatMap((name) =>
        choices(name, search.filters[name], found.facets[FILTERS[name]] ?? [])
          .filter((value) => value.isChosen)
          .map((value) => (
            <li key={`${name} ${value.key}`}>
              <PageLink href={searchHref(search, { filters: without(search, name, String(value.key)) })}>
                <span className="hidden">Remove </span>
                {value.label}
                <span aria-hidden="true"> ×</span>
              </PageLink>
            </li>
          )),
      )}
      <li>
        <PageLink href={searchHref({ ...readSearch({}), q: search.q, sort: search.sort })}>Clear all</PageLink>
      </li>
    </ul>
  );
}

function Nothing({ search, total }: { search: Search; total: number }) {
  if (total > 0) {
    return (
      <Notice title="There are fewer pages than that">
        <p>
          <PageLink href={searchHref(search)}>Go to the first page</PageLink>
        </p>
      </Notice>
    );
  }
  return (
    <Notice title="Nothing found">
      <p>
        {search.q
          ? "All words have to be in one passage. Try fewer or other words."
          : "There is no document to show here."}
        {hasFilters(search) && " Or remove a filter."}
      </p>
    </Notice>
  );
}
