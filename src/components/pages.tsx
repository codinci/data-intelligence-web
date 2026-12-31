import { PageLink } from "@/components/page-link";

import { LAST_PAGE, PAGE_SIZE, type Search, searchHref } from "@/lib/query";

export function Pages({ search, total }: { search: Search; total: number }) {
  const last = Math.min(Math.ceil(total / PAGE_SIZE), LAST_PAGE);
  // Beyond the end, the page says so itself.
  if (last <= 1 || search.page > last) return null;
  return (
    <nav className="pages" aria-label="Pages of results">
      {search.page > 1 && (
        <PageLink rel="prev" href={searchHref(search, { page: search.page - 1 })}>
          Previous
        </PageLink>
      )}
      <span>
        Page {search.page} of {last}
      </span>
      {search.page < last && (
        <PageLink rel="next" href={searchHref(search, { page: search.page + 1 })}>
          Next
        </PageLink>
      )}
    </nav>
  );
}
