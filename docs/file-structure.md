# File structure

Moments is an npm workspaces monorepo. Editorial content, MDX contracts, site specs, and the Docusaurus app live in separate packages.

```
.
├── docs/                 # Contributor docs (this tree)
├── packages/
│   ├── contents/         # Blogs, pages, and whispers (MD/MDX + assets)
│   ├── shared/           # MDX contracts: types + stub components
│   ├── site-specs/       # Sole title / icon / header / home-page / typography (YAML + icon.png)
│   └── web/              # Docusaurus app; consumes specs; derives icons + typography CSS
├── AGENTS.md             # Agent-oriented project map
├── package.json          # Workspace root scripts and Node engine
└── oxlint.config.ts / oxfmt.config.ts
```

## Packages

| Package               | Role                                                                                                        |
| --------------------- | ----------------------------------------------------------------------------------------------------------- |
| `@moments/contents`   | Source for homepage MDX, docs (`pages/`), blog (`blogs/<year>/<slug>/`), and whispers (`whispers/<year>/…`) |
| `@moments/shared`     | Types and stub MDX components imported by content                                                           |
| `@moments/site-specs` | Sole title / header / home-page / typography / source icon (`site-specs.yml` + `icon.png`)                  |
| `@moments/web`        | Site: consumes specs, derives icons + typography CSS, CJK spacing, `src/`, `static/`                        |

### Site specs (title / icon / header / home-page / typography)

- Edit only under `packages/site-specs/`: `site-specs.yml` (title, `home-page` path, header items with `url`, and `typography` tokens) and `icon.png` (single source image).
- `home-page` is a path under `packages/` to an `.md` / `.mdx` file (e.g. `/contents/home-page.mdx`); the site homepage renders only that Markdown — not the blog list.
- Typography in YAML covers `family.sans` / `family.mono` and roles `body`, `h1`–`h6`, `code`, `mono` (`size` / `weight` / `lineHeight`). Defaults are system font stacks for mixed CJK/Latin; no required web fonts.
- `@moments/web` loads specs via `loadSiteSpecs()` for `config.title`, navbar items, homepage MDX path, and typography; it does not redefine those fields as a second source.
- Multi-size favicons / PWA / OG icons are derived at `start`/`build` (`generate-site-icons`) into `packages/web/static/img/` from a content-hash cache under `packages/web/.cache/`; derived icons are not kept in site-specs or committed as a second source set.
- Default typography CSS is derived at `start`/`build` (`generate-typography-css`) into `packages/web/src/css/generated-typography.css` (gitignored); do not hand-edit that file or keep a second global typography token set in web. Component-local styles may still be handwritten.
- Build-time CJK spacing (`remark-cjk-spacing`, using `pangu`) is wired on docs, blog, and whispers remark plugins; it does not change the typography token source.

### Content layout

- Homepage body: path from site-specs `home-page` (default `packages/contents/home-page.mdx`); rendered alone on `/` (blog list lives under `/blog`)
- Blog posts: `packages/contents/blogs/<year>/<slug>/index.md` (or `.mdx`)
- Docs pages: `packages/contents/pages/` (wired as Docusaurus docs with `routeBasePath: pages`)
- Image Gallery: page MDX at `packages/contents/pages/image-gallery/index.mdx` with `<ImageGallery path="." />`; entries live as sibling Workspace folders (see below)
- Whispers: page MDX at `packages/contents/whispers/index.mdx` with `<Whispers path="." />`; entries under `<year>/<YYYYMMDD-hhmmss>/` (see below); routes `/whispers` and `/whispers/page/N`

### Image Gallery Workspace

Authors maintain gallery entries as `{YYYYMMDD-hhmmss}/` folders beside the page MDX (not a nested Workspace dir, not a flat `images` array):

```text
packages/contents/pages/image-gallery/
  index.mdx                 # only docs route; <ImageGallery path="." />
  {YYYYMMDD-hhmmss}/        # Workspace entries (excluded from docs routes)
    index.md                # required title + date; body = Markdown introduction
    image-0.*
    image-1.*               # contiguous from 0; raster: png/jpg/jpeg/gif/webp/avif
```

- Front matter on each entry `index.md`: required `title` and `date` (`YYYY-MM-DD HH:mm:ss`, same shape as Whispers). Folder name must be `YYYYMMDD-hhmmss` and match `date`, or the build fails.
- Build discovers/validates via `packages/web/src/plugins/image-gallery-workspace.ts`; `remark-image-gallery` injects entries from `path` relative to the MDX. Missing `index.md`, no images, non-contiguous/illegal `image-N.*`, or date/folder mismatch → build error.
- Docs config excludes entry folders (`exclude: …, "image-gallery/*/**"`) so entry `index.md` files are not separate docs routes.
- UI renders entries date-descending as vertical blocks (per-entry image group + title/date + introduction); lightbox stays within one entry.

### Whispers

Authors maintain a page shell MDX plus dated entry folders (root `index.mdx` is the list shell, not an entry):

```text
packages/contents/whispers/
  index.mdx                 # author shell; import { Whispers } from "@moments/shared"; <Whispers path="." />
  <year>/
    {YYYYMMDD-hhmmss}/
      index.md              # or .mdx; required date; body = whisper content
```

- Shell `index.mdx`: front matter supplies list-page title/description; body has the heading/lede and `<Whispers path="." />`. Shared stub + web real component via alias (`shared-shim`).
- Front matter on each entry `index.md(x)`: required `date` as `YYYY-MM-DD HH:mm:ss` (no title required). Directory year and folder name must be `YYYYMMDD-hhmmss` and match `date`, or the build fails.
- Build via custom plugin `packages/web/src/plugins/whispers.ts`: scans entry folders (ignores root `index.md` / `index.mdx`), registers `/whispers` and `/whispers/page/N` (20 per page, date descending, full body). Each page injects that page's MDX modules plus pagination metadata into the shared shell; thin route shell (`WhispersListPage`) provides Layout + Context and renders the shell MDX.
- No detail routes; not on the homepage; no Whispers RSS/Atom feed (blog feeds only).

### Package boundary

MDX imports `@moments/shared` stubs. At build time, `packages/web` aliases that package to real UI under `packages/web/src` (`shared-alias` plugin → `shared-shim`). Put implementations in `web`, not in `shared`.

### Web app layout (high level)

- `packages/web/docusaurus.config.ts` — routes, content paths, `baseUrl: /moments/`; title/navbar/home-page from `@moments/site-specs`; docs exclude for Image Gallery Workspace; docs/blog/whispers `remarkPlugins` include CJK spacing (+ image-gallery inject on docs)
- `packages/web/scripts/generate-site-icons.mts` — derives favicon/PWA/OG icons from site-specs `icon.png`
- `packages/web/scripts/generate-typography-css.mts` — derives Infima/CSS tokens from site-specs `typography`
- `packages/web/src/remark/remark-cjk-spacing.ts` — build-time CJK↔Latin/digit/punctuation spacing (skips code)
- `packages/web/src/remark/remark-image-gallery.ts` — build-time `<ImageGallery path>` → Workspace entries inject
- `packages/web/src/components/` — real UI (e.g. `ImageGallery`, `Whispers`, thin `WhispersListPage` route shell)
- `packages/web/src/plugins/` — homepage MDX alias, shared alias, whispers content plugin (shell + per-page modules/pagination), image-gallery Workspace loader
- `packages/web/src/theme/` — Docusaurus theme overrides
- `packages/web/static/` — static assets (generated icons under `img/`, plus other files)
