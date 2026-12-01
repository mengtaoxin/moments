# Testing

Quality is enforced with evolving gates (static checks) and an optional production build. Behavior changes follow the [`test-driven-development`](../.agents/skills/test-driven-development/SKILL.md) skill.

This repo may not yet have a dedicated unit/e2e runner for every package. When a behavior change needs an automated failing check, add the runner and tests in the same change and wire them into `evolving.yml` verify.

## Verify before finishing

Prefer evolving:

```bash
npx evolving run --tags gate
```

Equivalent root script:

```bash
npm run verify
```

That runs `format:check`, `lint`, and `type-check` (`@moments/shared`, `@moments/site-specs`, and `@moments/web`).

## Build smoke check

```bash
npm run build
```

Confirms Docusaurus can compile content and the web app (including the `@moments/shared` → web implementation alias). Output lands in `packages/web/build`.
