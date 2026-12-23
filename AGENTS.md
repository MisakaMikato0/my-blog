# Agent instructions

This repo uses Biome on `src/`. CI runs:

```bash
pnpm exec biome ci ./src --reporter=github
```

After changing files under `src/`, run Biome before claiming the work is done:

```bash
pnpm exec biome check <touched-files>
```

Format only files you touched:

```bash
pnpm exec biome format --write <touched-files>
```

`pnpm lint` writes (`biome check --write ./src`). Do not use it as a verification-only step. Tests passing is not a substitute for Biome.

## Public assets and Cloudflare Workers Builds

- **Version non-hashed static assets when replacing them.** Paths under `public/assets/` (and `/fonts/`) are not content-hashed (see `public/_headers`). Rename replaced files with a version suffix (for example, `-v2-`) and update all references so browsers and CDNs do not serve stale cached bytes (see `7e568614`).
- **Keep root `wrangler.jsonc` and `public/.assetsignore` in sync.** The root `wrangler.jsonc` configures Cloudflare Workers Builds directly to avoid `runAutoConfig` conflicts, and `public/.assetsignore` excludes `_worker.js` and `_routes.json` from static asset uploads (see `ea550dfa`).
