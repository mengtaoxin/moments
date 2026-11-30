# File structure

Moments is an npm workspaces monorepo. Editorial content, MDX contracts, site specs, and the Docusaurus app live in separate packages.

```
.
├── docs/                 # Contributor docs (this tree)
├── packages/
│   ├── contents/         # Blogs, pages, and whispers (MD/MDX + assets)
│   ├── shared/           # MDX contracts: types + stub components
│   ├── site-specs/       # Sole title / icon / header / typography (YAML + icon.png)
│   └── web/              # Docusaurus app; consumes specs; derives icons + typography CSS
├── AGENTS.md             # Agent-oriented project map
├── package.json          # Workspace root scripts and Node engine
└── oxlint.config.ts / oxfmt.config.ts
```

## Packages

| Package               | Role                                                                                          |
| --------------------- | --------------------------------------------------------------------------------------------- |
| `@moments/contents`   | Source for docs (`pages/`), blog (`blogs/<year>/<slug>/`), and whispers (`whispers/<year>/…`) |
| `@moments/shared`     | Types and stub MDX components imported by content                                             |
| `@moments/site-specs` | Sole title / header / typography / source icon (`site-specs.yml` + `icon.png`)                |
| `@moments/web`        | Site: consumes specs, derives icons + typography CSS, CJK spacing, `src/`, `static/`          |

### Site specs (title / icon / header / typography)

- Edit only under `packages/site-specs/`: `site-specs.yml` (title, header items with `url`, and `typography` tokens) and `icon.png` (single source image).
- Typography in YAML covers `family.sans` / `family.mono` and roles `body`, `h1`–`h6`, `code`, `mono` (`size` / `weight` / `lineHeight`). Defaults are system font stacks for mixed CJK/Latin; no required web fonts.
- `@moments/web` loads specs via `loadSiteSpecs()` for `config.title`, navbar items, and typography; it does not redefine those fields as a second source.
- Multi-size favicons / PWA / OG icons are derived at `start`/`build` (`generate-site-icons`) into `packages/web/static/img/` from a content-hash cache under `packages/web/.cache/`; derived icons are not kept in site-specs or committed as a second source set.
- Default typography CSS is derived at `start`/`build` (`generate-typography-css`) into `packages/web/src/css/generated-typography.css` (gitignored); do not hand-edit that file or keep a second global typography token set in web. Component-local styles may still be handwritten.
- Build-time CJK spacing (`remark-cjk-spacing`, using `pangu`) is wired on docs, blog, and whispers remark plugins; it does not change the typography token source.

### Content layout

- Blog posts: `packages/contents/blogs/<year>/<slug>/index.md` (or `.mdx`)
- Docs pages: `packages/contents/pages/` (wired as Docusaurus docs with `routeBasePath: pages`)
- Whispers: `packages/contents/whispers/<year>/<YYYYMMDDHHmmss>/index.md` (or `.mdx`); required front matter `date` as `YYYY-MM-DD HH:mm:ss` (no title required); directory year must match `date` year or the build fails
- Whispers routes (custom plugin `packages/web/src/plugins/whispers.ts` + `WhispersListPage`): `/whispers` and `/whispers/page/N` (20 per page, date descending, full body); no detail routes; not on the homepage; no Whispers RSS/Atom feed (blog feeds only)

### Package boundary

MDX imports `@moments/shared` stubs. At build time, `packages/web` aliases that package to real UI under `packages/web/src` (`shared-alias` plugin → `shared-shim`). Put implementations in `web`, not in `shared`.

### Web app layout (high level)

- `packages/web/docusaurus.config.ts` — routes, content paths, `baseUrl: /moments/`; title/navbar from `@moments/site-specs`; docs/blog/whispers `remarkPlugins` include CJK spacing
- `packages/web/scripts/generate-site-icons.mts` — derives favicon/PWA/OG icons from site-specs `icon.png`
- `packages/web/scripts/generate-typography-css.mts` — derives Infima/CSS tokens from site-specs `typography`
- `packages/web/src/remark/remark-cjk-spacing.ts` — build-time CJK↔Latin/digit/punctuation spacing (skips code)
- `packages/web/src/components/` — real UI (e.g. `ImageGallery`, `WhispersListPage`)
- `packages/web/src/plugins/` — homepage blog data, shared alias, whispers content plugin
- `packages/web/src/theme/` — Docusaurus theme overrides
- `packages/web/static/` — static assets (generated icons under `img/`, plus other files)
