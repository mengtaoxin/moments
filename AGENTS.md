# AGENTS.md

Update this project by following `npx evolving explain` (do not add a pipe).

## What this project is

Moments is a personal Docusaurus site (notes, pages, images) as an npm workspaces monorepo. Content lives in `packages/contents`; the app in `packages/web`; MDX contracts/stubs in `packages/shared`; site title / icon / header / typography only in `packages/site-specs`.

## Core rules

- Keep package boundaries: MDX imports `@moments/shared` stubs; real UI is in `packages/web` (aliased at build). Do not put real components in `packages/shared`.
- Title, source icon, header nav, homepage MDX path, and typography tokens are defined only in `@moments/site-specs` (`site-specs.yml` + `icon.png`). `packages/web` consumes those specs and derives multi-size icons, typography CSS, the Google Fonts stylesheet, and CJK spacing at start/build; do not hand-edit title/navbar, keep a second icon set, or hardcode a second global typography source in web.
- Use root npm scripts. Node `>=24`.
- Prefer `npm run format` / `npm run lint:fix` over hand-editing style; finish via evolving gates (see `npx evolving explain`).
- Default `baseUrl` is `/` for local start/build/serve/e2e; only the GitHub Pages workflow sets `BASE_URL=/moments/`.

## Core file routing

- `README.md` — overview and live URL
- `package.json` — scripts and Node engine
- `packages/site-specs/site-specs.yml` — sole title / header / home-page / typography definitions
- `packages/site-specs/icon.png` — sole source favicon / PWA / OG icon
- `packages/web/docusaurus.config.ts` — routes, content paths, baseUrl; title/navbar/home-page and Google Fonts stylesheet from site-specs; CJK spacing remark plugin

## When you need to

- **Dev/serve**: `npm start`; or `npm run build` then `npm run serve`
- **Blog post**: edit under `packages/contents/blogs/<year>/<slug>/`
- **Docs page**: edit under `packages/contents/pages/`
- **Image Gallery**: page MDX `packages/contents/pages/image-gallery/index.mdx` with `import { Gallery, ImageCard } from "@moments/shared"` and `<Gallery path="." card={ImageCard} layout="stack" />`; entries under Workspace `{YYYYMMDD-hhmmss}/` beside that MDX (`title` + `date` required; folder name must match `date`; docs exclude keeps entry folders off routes — see `docs/file-structure.md`)
- **Games**: page MDX `packages/contents/pages/games/index.mdx` with `import { Gallery, GameCard } from "@moments/shared"` and `<Gallery path="." card={GameCard} layout="flex" />`; entries under kebab slug folders with one `index.*` (`title` / `url` / `cover`); not in site-specs header; docs exclude `games/*/**` — see `docs/file-structure.md`
- **Songs**: page MDX `packages/contents/pages/songs/index.mdx` with `import { Gallery, SongCard } from "@moments/shared"` and `<Gallery path="." card={SongCard} layout="flex" />`; entries under kebab slug folders with one `index.*` (`title` / `url` / `cover`; optional `author`); `url` must be `https://open.spotify.com/track/<id>` (query allowed); cover display-only, host icon opens the Spotify track page; not in site-specs header; docs exclude `songs/*/**` — see `docs/file-structure.md`
- **Host icons**: `packages/contents/host-infos/index.yml` lists `{ host, icon }` (`icon` is a raster file beside the YAML). Cover cards show that icon when the entry URL host matches, including subdomains; the longest host wins. Unknown hosts keep the plain external mark. See `docs/file-structure.md`
- **动漫**: page MDX `packages/contents/pages/anime/index.mdx` with `import { Gallery, TvAnimeCard } from "@moments/shared"` and `<Gallery path="." card={TvAnimeCard} layout="flex" />`; entries under kebab slug folders with one `index.*` (`title` / `url` / `cover`); not in site-specs header; docs exclude `anime/*/**` — see `docs/file-structure.md`
- **连续剧**: page MDX `packages/contents/pages/tv-series/index.mdx` with `import { Gallery, TvSeriesCard } from "@moments/shared"` and `<Gallery path="." card={TvSeriesCard} layout="flex" />`; entries under kebab slug folders with one `index.*` (`title` / `url` / `cover`); not in site-specs header; docs exclude `tv-series/*/**` — see `docs/file-structure.md`
- **Whisper**: page MDX `packages/contents/pages/whispers/index.mdx` with `import { Gallery, WhisperCard } from "@moments/shared"` and `<Gallery path="." card={WhisperCard} layout="stack" />`; entries under `pages/whispers/<year>/<YYYYMMDD-hhmmss>/` (`date` front matter required; folder name must match `date`; optional `about` is a list of strings, each id shape owned by its kind module under `packages/web/src/about/kinds/` — do not add a second universal type/path id; the target must exist at build time or the build fails; root `index.mdx` is not an entry; list routes `/pages/whispers`, `/pages/whispers/page/N` via whispers list plugin; docs exclude `whispers/**`; no detail route or Whispers feed — see `docs/file-structure.md` for the id list). Homepage MDX may reuse the same Gallery with `path="./pages/whispers"` and optional `itemNums`
- **Site title / header / icon / typography / home-page path**: edit `packages/site-specs/` (`site-specs.yml`, `icon.png`); homepage body is the MD/MDX file named by `home-page` (under `packages/`, e.g. `packages/contents/home-page.mdx`)
- **UI/theme/plugins**: `packages/web/src/`
- **MDX contracts/types**: stubs/types in `packages/shared/src/`; implementations in `packages/web`
- **Site routes / baseUrl / feeds wiring**: `packages/web/docusaurus.config.ts` (title/navbar/home-page still from site-specs; blogs RSS/Atom only — no Whispers feed)
- **Finish a change**: evolving `prepare` then `verify` (or `npx evolving run --tags gate`)
