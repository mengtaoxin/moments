# Commands

Run from the repo root. Node `>=24`.

## Everyday

| Command          | Purpose                                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------------------------- |
| `npm start`      | Dev server for `@moments/web`                                                                           |
| `npm run build`  | Production build → `packages/web/build`                                                                 |
| `npm run serve`  | Serve the production build locally                                                                      |
| `npm run clear`  | Clear Docusaurus cache                                                                                  |
| `npm run verify` | Format check + lint + type-check + unit tests + build + Playwright e2e (see [testing.md](./testing.md)) |

## Agent workflow (evolving)

| Command                        | Purpose                                      |
| ------------------------------ | -------------------------------------------- |
| `npx evolving explain`         | Agent entry: stage map + next action         |
| `npx evolving explain <stage>` | One stage’s summary / refs / skip_when       |
| `npx evolving run prepare`     | Auto-fix format + lint                       |
| `npx evolving run verify`      | Static gates + unit tests + build + e2e      |
| `npx evolving run --tags gate` | Run all tagged gate stages in document order |
| `npx evolving status`          | Resume hint after a failed run               |

Config: root `evolving.yml`. Behavior edits follow the [`test-driven-development`](../.agents/skills/test-driven-development/SKILL.md) skill.

## Quality

| Command                             | Purpose                              |
| ----------------------------------- | ------------------------------------ |
| `npm run format`                    | Format with oxfmt                    |
| `npm run format:check`              | Check formatting                     |
| `npm run lint` / `npm run lint:fix` | oxlint                               |
| `npm run type-check`                | `tsc --noEmit` in `shared` and `web` |
| `npm run check`                     | Format check + lint + type-check     |
| `npm run test:unit`                 | Node `node:test` for pure helpers    |
| `npm run test:e2e`                  | Playwright against production serve  |
| `npm run test:e2e:install`          | Install Chromium for Playwright      |

## Docusaurus passthrough

Root scripts forward to the web workspace: `docusaurus`, `swizzle`, `deploy`, `write-translations`, `write-heading-ids`.
