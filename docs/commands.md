# Commands

Run from the repo root. Node `>=24`.

## Everyday

| Command          | Purpose                                                           |
| ---------------- | ----------------------------------------------------------------- |
| `npm start`      | Dev server for `@moments/web`                                     |
| `npm run build`  | Production build → `packages/web/build`                           |
| `npm run serve`  | Serve the production build locally                                |
| `npm run clear`  | Clear Docusaurus cache                                            |
| `npm run verify` | Format check + lint + type-check (see [testing.md](./testing.md)) |

## Quality

| Command                             | Purpose                              |
| ----------------------------------- | ------------------------------------ |
| `npm run format`                    | Format with oxfmt                    |
| `npm run format:check`              | Check formatting                     |
| `npm run lint` / `npm run lint:fix` | oxlint                               |
| `npm run type-check`                | `tsc --noEmit` in `shared` and `web` |
| `npm run check`                     | Same gate as `verify`                |

## Docusaurus passthrough

Root scripts forward to the web workspace: `docusaurus`, `swizzle`, `deploy`, `write-translations`, `write-heading-ids`.
