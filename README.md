# portofolio-web

Arvinanto Bahtiar’s portfolio. [Live portfolio](https://portofolio.arvinantobahtiar.workers.dev)

## Stack

Astro SSR on Cloudflare Workers, Vue islands, TypeScript, GSAP, Three.js, Canvas and Sanity.

## Local development

Requires Node.js ≥22.23.4, Bun 1.4.4 and Chromium for browser tests (set `CHROMIUM_PATH` if needed).

```sh
bun install --frozen-lockfile
bun run dev          # Local development
bun run typecheck    # Astro, Vue and TypeScript checks
bun run test         # Build, unit tests and browser regressions
bun run build        # Build dist/ for a local Worker preview
bunx wrangler dev --local --config dist/server/wrangler.json
bun run check:deploy # Validate SSR artifact and Wrangler dry-run
```

## Documentation

- [Design system](docs/DESIGN.md) — visual identity, layout rules and interaction behavior
- [Product spec](docs/PRODUCT.md) — audience, capabilities and content constraints
- [CMS implementation](docs/CMS-IMPLEMENTATION.md) — Sanity Studio, SSR caching and deployment gates
- [Content sources](docs/content-sources.md) — verified portfolio facts and source ledger
- [Tools provenance](docs/TOOLS-PROVENANCE.md) — self-hosted tool logo sources
- [Credentials provenance](docs/CREDENTIALS-PROVENANCE.md) — badge links and placeholder status
