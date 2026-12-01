# AGENTS.md

## What this project is

Moments is a personal Docusaurus site (notes, pages, images) as an npm workspaces monorepo. Content lives in `packages/contents`; the app in `packages/web`; MDX contracts/stubs in `packages/shared`; site title / icon / header / typography only in `packages/site-specs`.

## Core rules

- Keep package boundaries: MDX imports `@moments/shared` stubs; real UI is in `packages/web` (aliased at build). Do not put real components in `packages/shared`.
- Title, source icon, header nav, homepage MDX path, and typography tokens are defined only in `@moments/site-specs` (`site-specs.yml` + `icon.png`). `packages/web` consumes those specs and derives multi-size icons, typography CSS, and CJK spacing at start/build; do not hand-edit title/navbar, keep a second icon set, or hardcode a second global typography source in web.
- Use root npm scripts. Node `>=24`.
- After code edits, run `npm run verify`. Prefer `npm run format` / `npm run lint:fix` over hand-editing style.
- Site serves under `baseUrl: /moments/` — keep paths consistent with that.

## Core file routing

- `README.md` — overview and live URL
- `package.json` — scripts and Node engine
- `packages/site-specs/site-specs.yml` — sole title / header / home-page / typography definitions
- `packages/site-specs/icon.png` — sole source favicon / PWA / OG icon
- `packages/web/docusaurus.config.ts` — routes, content paths, baseUrl; title/navbar/home-page from site-specs; CJK spacing remark plugin

## When you need to

- **Dev/serve**: `npm start`; or `npm run build` then `npm run serve`
- **Blog post**: edit under `packages/contents/blogs/<year>/<slug>/`
- **Docs page**: edit under `packages/contents/pages/`
- **Image Gallery**: page MDX `packages/contents/pages/image-gallery/index.mdx` with `<ImageGallery path="." />`; entries under Workspace `{YYYYMMDD-hhmmss}/` beside that MDX (`title` + `date` required; folder name must match `date`; docs exclude keeps entry folders off routes — see `docs/file-structure.md`)
- **Whisper**: page MDX `packages/contents/whispers/index.mdx` with `import { Whispers } from "@moments/shared"` and `<Whispers path="." />`; entries under `whispers/<year>/<YYYYMMDD-hhmmss>/` (`date` front matter required; folder name must match `date`; root `index.mdx` is not an entry; list routes `/whispers`, `/whispers/page/N`; no detail route or Whispers feed — see `docs/file-structure.md`)
- **Site title / header / icon / typography / home-page path**: edit `packages/site-specs/` (`site-specs.yml`, `icon.png`); homepage body is the MD/MDX file named by `home-page` (under `packages/`, e.g. `packages/contents/home-page.mdx`)
- **UI/theme/plugins**: `packages/web/src/`
- **MDX contracts/types**: stubs/types in `packages/shared/src/`; implementations in `packages/web`
- **Site routes / baseUrl / feeds wiring**: `packages/web/docusaurus.config.ts` (title/navbar/home-page still from site-specs; blogs RSS/Atom only — no Whispers feed)
- **Finish a change**: `npm run verify`
