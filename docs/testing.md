# Testing

Quality is enforced with evolving gates (static checks, unit tests, production build, Playwright e2e). Behavior changes follow the [`test-driven-development`](../.agents/skills/test-driven-development/SKILL.md) skill.

When a behavior change needs an automated failing check, add or extend tests in the same change. `npm run test:unit` already runs every `packages/**/*.test.ts`; Playwright specs live under `e2e/`.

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

`node --test` receives the quoted glob `packages/**/*.test.ts`, so a new `*.test.ts` under `packages/` is included without editing the script. Put the file next to the helper it covers. The pattern is quoted so the shell does not expand it before Node does.

## E2E only

Requires an existing (or freshly built) `packages/web/build`:

```bash
npm run build
npm run test:e2e
```

Smoke specs live under `e2e/`. Config: root `playwright.config.ts` (Chromium only; `webServer` runs `npm run serve` on port 4173).
