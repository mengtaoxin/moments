# Tech stack

| Layer                      | Choice                                                                           |
| -------------------------- | -------------------------------------------------------------------------------- |
| Runtime                    | Node `>=24`                                                                      |
| Package manager / monorepo | npm workspaces (`packages/*`)                                                    |
| Site framework             | Docusaurus 3 (classic preset, `@docusaurus/faster`; Rspack persistent cache off) |
| UI                         | React 19, MDX                                                                    |
| Language                   | TypeScript                                                                       |
| Lint / format              | oxlint + oxfmt (`@smtsh/oxc-config`)                                             |
| E2E                        | Playwright (`@playwright/test`, Chromium)                                        |
| Agent stages / gates       | `@smtsh/evolving` (`evolving.yml`)                                               |
| Hosting                    | GitHub Pages (`BASE_URL=/moments/` in deploy only)                               |

Content packages depend on `@moments/shared` for MDX component contracts. The web package supplies the runtime implementations via a Webpack alias at build time.
