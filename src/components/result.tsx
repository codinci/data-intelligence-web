import { PageLink } from "@/components/page-link";
import { Restricted } from "@/components/restricted";
import type { Hit, Passage } from "@/lib/engine";
import { dateText, languageName, placeText, typeName } from "@/lib/format";

export function Result({ hit, names }: { hit: Hit; names: Map<string, string> }) {
  const facts = [
    typeName(hit.bundle),
    hit.publication_date && dateText(hit.publication_date),
    // A report on the whole world would otherwise be a page of names.
    hit.countries.length > 3
      ? `${hit.countries.length} countries`
      : hit.countries.map((code) => names.get(code) ?? code).join(", "),
    hit.language && hit.language !== "en" && languageName(hit.language),
  ].filter(Boolean);
  return (
    <article className="result">
      <h3>
        <PageLink href={`/documents/${hit.bundle}/${hit.document_uuid}`}>{hit.title}</PageLink>
      </h3>
      <p className="facts">
        {hit.is_restricted && <Restricted />} {facts.join(" · ")}
      </p>
      {hit.passages.length > 0 && (
        <ul className="passages" aria-label="Passages">
          {hit.passages.map((passage, index) => (
            <Slip key={index} passage={passage} />
          ))}
        </ul>
      )}
      {hit.is_doubtful && (
        <p className="warning">
          Read by machine with some doubt, and not checked yet. Compare it with the file.
        </p>
      )}
      {hit.is_cut && <p className="warning">Only the beginning of this long document is searched.</p>}
    </article>
  );
}

function Slip({ passage }: { passage: Passage }) {
  const heading = passage.headings.at(-1);
  return (
    <li>
      <p className="place">
        {placeText(passage)}
        {heading && <span>{heading}</span>}
      </p>
      {/* Where a line ends on a page says nothing. In a table, it is the end of a row. */}
      <p className={passage.row_start === null ? "quote" : "quote rows"}>
        {passage.text.map((part, index) =>
          part.is_match ? <mark key={index}>{part.text}</mark> : <span key={index}>{part.text}</span>,
        )}
      </p>
    </li>
  );
}
