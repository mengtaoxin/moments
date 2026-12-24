# File structure

Moments is an npm workspaces monorepo. Editorial content, MDX contracts, site specs, and the Docusaurus app live in separate packages.

```
.
├── docs/                 # Contributor docs (this tree)
├── packages/
│   ├── contents/         # Blogs, pages, whispers, and host icons (MD/MDX + assets)
│   ├── shared/           # MDX contracts: types + stub components
│   ├── site-specs/       # Sole title / icon / header / home-page / typography (YAML + icon.png)
│   └── web/              # Docusaurus app; consumes specs; derives icons + typography CSS
├── AGENTS.md             # Agent-oriented project map
├── package.json          # Workspace root scripts and Node engine
└── oxlint.config.ts / oxfmt.config.ts
```

## Packages

| Package               | Role                                                                                                                                          |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `@moments/contents`   | Source for homepage MDX, docs (`pages/`), blog (`blogs/<year>/<slug>/`), whispers (`pages/whispers/<year>/…`), and host icons (`host-infos/`) |
| `@moments/shared`     | Types and stub MDX components imported by content                                                                                             |
| `@moments/site-specs` | Sole title / header / home-page / typography / source icon (`site-specs.yml` + `icon.png`)                                                    |
| `@moments/web`        | Site: consumes specs, derives icons + typography CSS, CJK spacing, `src/`, `static/`                                                          |

### Site specs (title / icon / header / home-page / typography)

- Edit only under `packages/site-specs/`: `site-specs.yml` (title, `home-page` path, header items with `url`, and `typography` tokens) and `icon.png` (single source image).
- `home-page` is a path under `packages/` to an `.md` / `.mdx` file (e.g. `/contents/home-page.mdx`); the site homepage renders only that Markdown — not the blog list.
- Typography in YAML is Noto Sans loaded from Google Fonts. `typography.webFonts` lists ordered `faces` (`family`, optional CSS2 `axes`, `stacks` of `sans` / `mono`) and a `display` value. Sans and mono `font-family` stacks are derived from that list, with `sans-serif` / `monospace` only as the last fallback. Roles `body`, `h1`–`h6`, `code`, `mono` set `size` / `weight` / `lineHeight`.
- `@moments/web` loads specs via `loadSiteSpecs()` for `config.title`, navbar items, homepage MDX path, and typography; it does not redefine those fields as a second source.
- Multi-size favicons / PWA / OG icons are derived at `start`/`build` (`generate-site-icons`) into `packages/web/static/img/` from a content-hash cache under `packages/web/.cache/`; derived icons are not kept in site-specs or committed as a second source set.
- Default typography CSS is derived at `start`/`build` (`generate-typography-css`) into `packages/web/src/css/generated-typography.css` (gitignored); do not hand-edit that file or keep a second global typography token set in web. Component-local styles may still be handwritten.
- CJK spacing (`pangu`) applies to all default prose via `remark-cjk-spacing` on docs, blog, homepage, whispers shell MDX, and Gallery entry `index.md` / `index.mdx` bodies compiled through those MDX loaders (ImageCard / WhisperCard). It does not change the typography token source.

### Content layout

- Homepage body: path from site-specs `home-page` (default `packages/contents/home-page.mdx`); rendered alone on `/` (blog list lives under `/blog`). The homepage MDX may import `Gallery` + `WhisperCard` and set `path="./pages/whispers"` and optional `itemNums` (first N)
- Blog posts: `packages/contents/blogs/<year>/<slug>/index.md` (or `.mdx`)
- Docs pages: `packages/contents/pages/` (wired as Docusaurus docs with `routeBasePath: pages`)
- Gallery pages: author MDX imports `Gallery` + a card from `@moments/shared` and uses `<Gallery path="." card={…} layout="stack"|"flex" />`; Workspace entry folders sit beside the page MDX
- Image Gallery: `packages/contents/pages/image-gallery/index.mdx` with `<Gallery path="." card={ImageCard} layout="stack" />`; date-stamp entry folders (see below)
- Games: `packages/contents/pages/games/index.mdx` with `<Gallery path="." card={GameCard} layout="flex" />`; kebab slug entry folders (see below); not in site-specs header
- Songs: `packages/contents/pages/songs/index.mdx` with `<Gallery path="." card={SongCard} layout="flex" />`; kebab slug entry folders (see below); not in site-specs header
- 动漫: `packages/contents/pages/anime/index.mdx` with `<Gallery path="." card={TvAnimeCard} layout="flex" />`; kebab slug entry folders (see below); not in site-specs header
- 连续剧: `packages/contents/pages/tv-series/index.mdx` with `<Gallery path="." card={TvSeriesCard} layout="flex" />`; kebab slug entry folders (see below); not in site-specs header
- Whispers: page MDX at `packages/contents/pages/whispers/index.mdx` with `<Gallery path="." card={WhisperCard} layout="stack" />`; entries under `<year>/<YYYYMMDD-hhmmss>/` (see below); routes `/pages/whispers` and `/pages/whispers/page/N`
- Host marks: `packages/contents/host-infos/index.yml` maps a hostname to an icon file in that folder. Cover cards use the icon when the entry URL matches.

### Host marks (`host-infos`)

One catalog for every cover-card link (games, anime, tv series, songs):

```text
packages/contents/host-infos/
  index.yml                 # list of { host, icon }
  imdb.png
  steam.png                 # steampowered.com and steamcommunity.com
  nintendo.png
  spotify.png               # open.spotify.com and spotify.com
```

```yaml
- host: nintendo.com
  icon: ./nintendo.png
```

- `host` is a hostname with no scheme or path. It matches that host and its subdomains (`www.nintendo.com` matches `nintendo.com`). The longest match wins. A duplicate host fails the build.
- `icon` is a raster path inside this folder (`png`, `jpg`, `jpeg`, `gif`, `webp`, `avif`). A missing file, an absolute path, or a path that leaves the folder fails the build. Build injects intrinsic width/height for the mark; authors do not write sizes (see Gallery images under Gallery below).
- The mark sits beside the title (`target=_blank`). Its accessible name is `Open in <host>`. A URL whose host is not listed keeps the plain external arrow. Marks use the same `DeferredImage` skeleton + viewport prefetch as other Gallery rasters.

### Gallery (shared Workspace)

Author API:

```tsx
import {
  Gallery,
  GameCard,
  ImageCard,
  SongCard,
  TvAnimeCard,
  TvSeriesCard,
  WhisperCard,
} from "@moments/shared";

<Gallery path="." card={ImageCard} layout="stack" />
<Gallery path="." card={GameCard} layout="flex" />
<Gallery path="." card={SongCard} layout="flex" />
<Gallery path="." card={TvAnimeCard} layout="flex" />
<Gallery path="." card={TvSeriesCard} layout="flex" />
<Gallery path="." card={WhisperCard} layout="stack" />
```

- `path` is the Workspace relative to the page MDX (usually `"."`; homepage whispers use `"./pages/whispers"`).
- `card` is a component reference (`ImageCard`, `GameCard`, `SongCard`, `TvAnimeCard`, `TvSeriesCard`, or `WhisperCard`); build maps the JSX identifier name to a loader.
- `layout` is page-chosen: `stack` (single column) or `flex` (wrap); runtime default is `stack`.
- Galleries may set `itemNums` (positive integer: inject only the first N loaded entries). Omit `itemNums` to show every loaded entry.
- Each entry folder must contain **exactly one** of `index.md` | `index.mdx` | `index.yml` | `index.yaml` | `index.json` (0 or many → build error with path). Markdown/MDX: front matter + optional body; YAML/JSON: data only.
- Build: `packages/web/src/plugins/gallery-workspace.ts` discovers/validates; `remark-gallery` injects packable `entries` (resource fields and non-empty Markdown/MDX bodies → `require(...).default` as MDX components). Unknown card, missing assets, or folder/index violations fail the build with paths in the error.
- Docs config excludes entry folders: `exclude: …, "image-gallery/*/**", "games/*/**", "anime/*/**", "tv-series/*/**", "songs/*/**", "whispers/**"` (entire whispers tree so the list plugin owns `/pages/whispers` + `/page/N`).
- Runtime raster images (ImageCard thumbs and lightbox, cover / SongCard covers, Whisper `about` thumbs, `host-infos` marks) are `SizedImage` `{ src, width, height }`. Build reads intrinsic width/height (via `sharp` metadata) and injects them; authors do **not** write sizes in front matter or `host-infos`. A read failure fails the build with the path.
- UI renders those images through web `DeferredImage` (not an author `@moments/shared` API): a light shimmer skeleton uses the injected aspect ratio so the box matches the final image under the existing shared `max-height` / icon-size constraints (no crop, no stretch, no CLS). Viewport prefetch uses `IntersectionObserver` with `rootMargin: "100% 0px"` (~one screen) before assigning a requestable `src` — not browser-native `loading="lazy"` as the defer strategy. Lightbox (and other immediately needed) images pass `eager` to skip observation and load at once.

### Image Gallery Workspace (`ImageCard`)

One Workspace entry folder = one `ImageCard` (multi-image group + in-card lightbox):

```text
packages/contents/pages/image-gallery/
  index.mdx                 # only docs route; Gallery + ImageCard
  {YYYYMMDD-hhmmss}/        # Workspace entries (excluded from docs routes)
    index.md                # or .mdx / yml / yaml / json; required title + date
    image-0.*
    image-1.*               # contiguous from 0; raster: png/jpg/jpeg/gif/webp/avif
```

- Required fields: `title` and `date` (`YYYY-MM-DD HH:mm:ss`). Folder name must be `YYYYMMDD-hhmmss` and match `date`, or the build fails.
- Markdown/MDX body (when using `index.md` / `index.mdx`) is the entry introduction; build injects `require(<index>).default` as `introduction` (omitted when empty).
- Entries sort date-descending; lightbox stays within one card.
- Thumbnails share one height. Width follows each file's aspect ratio (not cropped, not stretched). Until each image loads, a shimmer skeleton holds that same ratio (build-injected sizes + `DeferredImage`; lightbox uses `eager`).

### Games Workspace (`GameCard`)

Slug folders beside the games page MDX (not in the site header):

```text
packages/contents/pages/games/
  index.mdx                 # only docs route; Gallery + GameCard
  {kebab-slug}/             # e.g. raging-loop (excluded from docs routes)
    index.yml               # or md/mdx/yaml/json; required title, url, cover
    cover.jpg               # (or path named by cover field)
```

- Folder name: lowercase kebab (`[a-z0-9]+(?:-[a-z0-9]+)*`).
- Required index fields: `title`, `url`, `cover` (relative asset path). Optional `order` / `date` for sorting (else stable by slug).
- UI: wide cover at a shared height, width following the file's aspect ratio (not cropped, not stretched, not a link), title, and a host icon from `host-infos` beside the title (`target=_blank`). The icon follows the URL host. Cover and host mark use build-injected sizes + `DeferredImage` skeleton / viewport prefetch (authors do not write width/height).

### Songs Workspace (`SongCard`)

Slug folders beside the songs page MDX (not in the site header):

```text
packages/contents/pages/songs/
  index.mdx                 # only docs route; Gallery + SongCard
  {kebab-slug}/             # e.g. again (excluded from docs routes)
    index.yml               # or md/mdx/yaml/json; required title, url, cover
    cover.png               # (or path named by cover field)
```

- Folder name: lowercase kebab (`[a-z0-9]+(?:-[a-z0-9]+)*`).
- Required index fields: `title`, `url`, `cover` (relative asset path). Optional `author` (shown near the title). Optional `order` / `date` for sorting (else stable by slug).
- `url` must be `https://open.spotify.com/track/<id>` (query string allowed, e.g. `?si=`). Other hosts or paths fail the build with the entry path in the error.
- UI: cover at a shared height (width follows the file's aspect ratio), title, optional author, and a host icon from `host-infos` beside the title that opens the Spotify track page (`target=_blank`). Cover is display-only — no in-page player. Cover and host mark use build-injected sizes + `DeferredImage` skeleton / viewport prefetch (authors do not write width/height).
- Whisper `about` id: `songs/<kebab>` → `/pages/songs#<slug>` (label = song title, with cover thumb); missing or illegal targets fail the build. Whisper cards show the about link only; about thumbs share the same injected sizes + `DeferredImage` behavior.

### 动漫 Workspace (`TvAnimeCard`)

Slug folders beside the anime page MDX (not in the site header):

```text
packages/contents/pages/anime/
  index.mdx                 # only docs route; Gallery + TvAnimeCard
  {kebab-slug}/             # e.g. your-lie-in-april (excluded from docs routes)
    index.yml               # or md/mdx/yaml/json; required title, url, cover
    cover.webp              # (or path named by cover field)
```

- Folder name: lowercase kebab (`[a-z0-9]+(?:-[a-z0-9]+)*`).
- Required index fields: `title`, `url`, `cover` (relative asset path). Optional `order` / `date` for sorting (else stable by slug).
- UI: poster cover at a shared height, width following the file's aspect ratio (not cropped, not stretched, not a link), title, and a host icon from `host-infos` beside the title (`target=_blank`). The icon follows the URL host. Cover and host mark use build-injected sizes + `DeferredImage` skeleton / viewport prefetch (authors do not write width/height).

### 连续剧 Workspace (`TvSeriesCard`)

Slug folders beside the tv-series page MDX (not in the site header):

```text
packages/contents/pages/tv-series/
  index.mdx                 # only docs route; Gallery + TvSeriesCard
  {kebab-slug}/             # e.g. friends (excluded from docs routes)
    index.yml               # or md/mdx/yaml/json; required title, url, cover
    cover.webp              # (or path named by cover field)
```

- Folder name: lowercase kebab (`[a-z0-9]+(?:-[a-z0-9]+)*`).
- Required index fields: `title`, `url`, `cover` (relative asset path). Optional `order` / `date` for sorting (else stable by slug).
- UI: poster cover at a shared height, width following the file's aspect ratio (not cropped, not stretched, not a link), title, and a host icon from `host-infos` beside the title (`target=_blank`). The icon follows the URL host. Cover and host mark use build-injected sizes + `DeferredImage` skeleton / viewport prefetch (authors do not write width/height).

### Whispers Workspace (`WhisperCard`)

Authors maintain a Gallery page shell plus year-nested stamp folders (root `index.mdx` is the list shell, not an entry):

```text
packages/contents/pages/whispers/
  index.mdx                 # author shell; Gallery + WhisperCard + layout="stack"
  <year>/
    {YYYYMMDD-hhmmss}/
      index.md              # or .mdx; required date; body = whisper content
```

- Shell `index.mdx`: front matter supplies list-page title/description; body has the heading/lede and `<Gallery path="." card={WhisperCard} layout="stack" />`. Shared stub + web real component via alias (`shared-shim`). Homepage MDX uses the same Gallery (`path="./pages/whispers"`) and may pass `itemNums`.
- Front matter on each entry `index.md(x)`: required `date` as `YYYY-MM-DD HH:mm:ss` (no title required). Directory year and folder name must be `YYYYMMDD-hhmmss` and match `date`, or the build fails. Markdown/MDX body is the whisper content; build injects `require(<index>).default` as `body` (omitted when empty).
- Optional `about` is a YAML list of unique non-empty strings (order is display order). Omit it and the card has no related row; a scalar, an empty list, an empty string, a non-string, or a duplicate fails the build. Each string is an opaque id whose shape is owned by one kind module under `packages/web/src/about/kinds/` (`match`, then `resolve`). Do not add a second universal type/path id. Exactly one kind must claim the string, and the target must exist at build time, or the build fails. The card shows the resolved label as an in-site link; entries without a detail page use a collection-page or list-page anchor. When a kind supplies a thumb, build injects intrinsic width/height and the card renders it via `DeferredImage` (authors do not write sizes). Shapes:
  - 动漫: `anime/<kebab>` is one lowercase kebab segment (`kinds/anime.ts`); the link is `/pages/anime#<slug>`.
  - 连续剧: `tv-series/<kebab>` is one lowercase kebab segment (`kinds/tv-series.ts`); the link is `/pages/tv-series#<slug>`.
  - 游戏: `games/<kebab>` is one lowercase kebab segment (`kinds/games.ts`); the link is `/pages/games#<slug>`.
  - 歌曲: `songs/<kebab>` is one lowercase kebab segment (`kinds/songs.ts`); the link is `/pages/songs#<slug>`.
  - 图片: `image-gallery/<YYYYMMDD-hhmmss>` is one stamp (`kinds/image-gallery.ts`); the link is `/pages/image-gallery#<stamp>`.
  - Whisper: `whispers/<YYYY>/<YYYYMMDD-hhmmss>` needs both the year and the stamp (`kinds/whisper.ts`); the label is the target `date` and the link is the list page plus `#<stamp>` (`/pages/whispers#<stamp>` on page 1, then `/pages/whispers/page/N#<stamp>`).
  - 博客: `blog/<YYYY>/<slug>` is a year plus one kebab directory (`kinds/blog.ts`); the link is that post's permalink without `baseUrl`.
  - 文档: `pages/<doc-id>` is the source path under `pages/` with the extension removed and a trailing `/index` folded (`kinds/docs-page.ts`); gallery entry trees and `whispers/**` are excluded, and the link is that page's permalink without `baseUrl`.
  - 首页: `home` is that exact string (`kinds/home.ts`); the label is the site title from site-specs and the link is `/`.
- Docs exclude `whispers/**` so entry folders are not docs routes; the whispers list plugin owns list URLs.
- Build via custom plugin `packages/web/src/plugins/whispers.ts`: uses `loadWhisperCardWorkspace`, registers `/pages/whispers` and `/pages/whispers/page/N` (20 per page, date descending). Each page gets a generated data module (`modules.entries`) that `require`s entry MDX defaults plus serializable pagination `metadata`; thin route shell (`WhispersListPage`) provides Layout + `GalleryEntriesProvider` and renders the shell MDX. No old `/whispers` route or redirect.
- No detail routes; no Whispers RSS/Atom feed (blog feeds only). Header label Whispers points at `/pages/whispers` via site-specs. The homepage may embed a WhisperCard Gallery (`itemNums`).

### Package boundary

MDX imports `@moments/shared` stubs. At build time, `packages/web` aliases that package to real UI under `packages/web/src` (`shared-alias` plugin → `shared-shim`). Put implementations in `web`, not in `shared`.

### Web app layout (high level)

- `packages/web/docusaurus.config.ts` — routes, content paths, `baseUrl` from `BASE_URL` (default `/`; GitHub Pages sets `/moments/`); title/navbar/home-page from `@moments/site-specs`; Google Fonts preconnect + stylesheet from site-specs `typography.webFonts`; docs exclude for Gallery Workspaces (`image-gallery/*/**`, `games/*/**`, `anime/*/**`, `tv-series/*/**`, `songs/*/**`, `whispers/**`); docs/blog/whispers `remarkPlugins` include CJK spacing (+ `remark-gallery` on docs); homepage MDX also runs `remark-gallery`
- `packages/web/scripts/generate-site-icons.mts` — derives favicon/PWA/OG icons from site-specs `icon.png`
- `packages/web/scripts/generate-typography-css.mts` — derives Infima/CSS tokens from site-specs `typography`
- `packages/web/src/remark/remark-cjk-spacing.ts` — CJK↔Latin/digit/punctuation spacing (skips code); MDX remark plugin for docs/blog/homepage/whispers (shell + entry bodies)
- `packages/web/src/remark/remark-gallery.ts` — build-time `<Gallery path card layout?>` → Workspace entries inject (`require` for assets and MDX bodies); `itemNums` slices the injected list
- `packages/web/src/components/` — real UI (e.g. `Gallery`, `DeferredImage`, `ImageCard`, `GameCard`, `SongCard`, `TvAnimeCard`, `TvSeriesCard`, `WhisperCard`, thin `WhispersListPage` route shell)
- `packages/web/src/plugins/` — homepage MDX alias (`remark-gallery` enabled), shared alias, whispers list plugin (shell + per-page data modules / pagination), gallery Workspace loader
- `packages/web/src/theme/` — Docusaurus theme overrides
- `packages/web/static/` — static assets (generated icons under `img/`, plus other files)
