import { PageLink } from "@/components/page-link";

export function Pages({ page, last, href }: { page: number; last: number; href: (page: number) => string }) {
  // Beyond the end, the page says so itself.
  if (last <= 1 || page > last) return null;
  return (
    <nav className="pages" aria-label="Pages of results">
      {page > 1 && (
        <PageLink rel="prev" href={href(page - 1)}>
          Previous
        </PageLink>
      )}
      <span>
        Page {page} of {last}
      </span>
      {page < last && (
        <PageLink rel="next" href={href(page + 1)}>
          Next
        </PageLink>
      )}
    </nav>
  );
}
