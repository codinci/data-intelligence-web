# data-intelligence-web

The public portal: search in all public documents, with the passage and its page, and a page for each document. Next.js 16, React 19 and TypeScript, without other libraries.

**Today:** catalogue, search with filters, document page. Figures, dashboard, map, comparison, export and signing in come later in M4.

Start it through `data-intelligence-infrastructure`; it is then at <http://localhost:8091>. The variables are in [.env.example](.env.example).

## How it works

- **Pages are made on the server**, at each request. The browser gets HTML, and everything works without scripts.
- **The address is the state.** A search is a form that is sent with `GET`, so it can be shared, and Back works.
- **Two sources.** Results come from the engine, signed with the key of the portal. A document comes from the CMS, as any visitor may see it. If it was restricted a moment ago, its page is closed at once.
- **Nothing is stored** between requests, so nothing outlives a restriction.
- **What a document says is text**, never HTML, and a strict Content Security Policy stands behind that.

| Path | Contents |
|---|---|
| `src/app/` | Pages and their styles |
| `src/components/` | Filters, a result, links |
| `src/lib/query.ts` | The address of a search, and what it asks the engine |
| `src/lib/engine.ts`, `signing.ts`, `cms.ts` | The two sources; on the server only |
| `src/proxy.ts` | Content Security Policy |

## Tests

```sh
sh scripts/test.sh    # lint, types, unit tests, and a browser with accessibility checks; needs only Docker
```

The browser tests use made-up services in `tests/e2e/services.mjs`. The real ones are tested by the smoke test of `data-intelligence-infrastructure`.

## Licence

[MIT](LICENSE)
