# Web

- Show no figure without a link to its source. Never use placeholder statistics that could be taken for real ones.
- Dashboard components take their configuration from the domain pack; none is written for one domain.
- Secrets and service credentials stay on the server side of Next.js.
- Every view has loading, empty and error states, and works by keyboard.
- Do not add `loading.tsx`: the server would answer 200 before it knows that a document is missing. [page-link.tsx](src/components/page-link.tsx) shows that a page is loading.
- No figure, text or status is kept between requests. A document can be restricted at any moment.
- Load documents and figures only through `engine.ts` and `cms.ts`; they add who asks. If that is unclear, `currentReader()` leads to `/session`. Never fall back to what a visitor sees.
- Mark whatever comes from a restricted document, also in an export.
- `tests/fixtures/signature_vector.json` is identical in the engine and the CMS.
- Run `sh scripts/test.sh` before you finish. It needs only Docker.
