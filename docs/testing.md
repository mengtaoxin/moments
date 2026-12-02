# Testing

Quality is enforced with evolving gates (static checks, unit tests, production build, Playwright e2e). Behavior changes follow the [`test-driven-development`](../.agents/skills/test-driven-development/SKILL.md) skill.

When a behavior change needs an automated failing check, add or extend tests in the same change and wire them into `evolving.yml` verify (unit runner and/or `e2e/`).

## Verify before finishing

Prefer evolving:

```bash
npx evolving run --tags gate
```

Equivalent root script:

```bash
npm run verify
```

That runs:

1. `format:check`, `lint`, and `type-check` (`@moments/shared`, `@moments/site-specs`, and `@moments/web`)
2. `npm run test:unit` (Node `node:test` for pure helpers)
3. `npm run build` (Docusaurus production build → `packages/web/build`)
4. `npm run test:e2e` (Playwright against the served build on `127.0.0.1:4173`, `baseUrl: /`)

First-time / CI browser setup:

```bash
npm run test:e2e:install
```

## Unit

```bash
npm run test:unit
```

`node:test` files sit next to the helper they cover. The whisper date labels are `packages/web/src/components/WhisperCard/whisper-date.test.ts`. TvAnime and TvSeries workspace loading is `packages/web/src/plugins/gallery-workspace.test.ts`.

## E2E only

Requires an existing (or freshly built) `packages/web/build`:

```bash
npm run build
npm run test:e2e
```

Smoke specs live under `e2e/`. Config: root `playwright.config.ts` (Chromium only; `webServer` runs `npm run serve` on port 4173).
