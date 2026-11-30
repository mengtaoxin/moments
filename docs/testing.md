# Testing

This repo has no unit or e2e test runner. Quality is enforced with static checks and a production build.

## Verify before finishing

```bash
npm run verify
```

That runs `format:check`, `lint`, and `type-check` (`@moments/shared` and `@moments/web`).

## Build smoke check

```bash
npm run build
```

Confirms Docusaurus can compile content and the web app (including the `@moments/shared` → web implementation alias). Output lands in `packages/web/build`.
