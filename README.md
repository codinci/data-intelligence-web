# data-intelligence-web

The portal: search in all public documents, and after signing in in the restricted ones that one may read, with the passage and its page, a page for each document, and the figures that they state, each with its source. Next.js 16, React 19 and TypeScript, without other libraries.

**Today:** catalogue, search with filters, document page, figures with filters and export, overview of a domain, map and comparison over time, signing in with the account of the CMS.

Start it through `data-intelligence-infrastructure`; it is then at <http://localhost:8091>. The variables are in [.env.example](.env.example).

## How it works

- **Pages are made on the server**, at each request. The browser gets HTML, and everything works without scripts.
- **The address is the state.** A search is a form that is sent with `GET`, so it can be shared, and Back works.
- **Two sources.** Results and figures come from the engine, signed with the key of the portal. A document comes from the CMS, as the visitor or the person who is signed in may see it. If it was restricted a moment ago, its page is closed at once.
- **Signing in** happens at the CMS. A cookie that scripts cannot read holds the token. For each page the CMS says who that is, and signs a pass that the portal hands to the engine. The portal cannot make one itself.
- **Nothing is stored** between requests, so nothing outlives a restriction.
- **What a document says is text**, never HTML, and a strict Content Security Policy stands behind that.

| Path | Contents |
|---|---|
| `src/app/` | Pages and their styles |
| `src/components/` | Filters, a result, links |
| `src/lib/query.ts` | The address of a search, and what it asks the engine |
| `src/lib/figure-query.ts` | The same for a list of figures |
| `src/lib/overview.ts` | The rows and bars of the overview. The domain pack in the engine says which measures it has |
| `src/lib/compare.ts` | The steps of the map, and the points and axes of the charts |
| `src/lib/world.json` | Outlines of the countries, made by `scripts/world.py` from [Natural Earth](https://www.naturalearthdata.com) (public domain) |
| `src/lib/csv.ts` | The exported table. A text that looks like a formula does not become one |
| `src/lib/engine.ts`, `signing.ts`, `cms.ts` | The two sources; on the server only |
| `src/lib/session.ts` | Who is signed in |
| `src/app/sign-in`, `signed-in`, `sign-out`, `session` | Signing in and out, and what is said if that fails |
| `src/proxy.ts` | Content Security Policy |

## Tests

```sh
sh scripts/test.sh    # lint, types, unit tests, and a browser with accessibility checks; needs only Docker
```

The browser tests use made-up services in `tests/e2e/services.mjs`. The real ones are tested by the smoke test of `data-intelligence-infrastructure`.

## Licence

[MIT](LICENSE)
