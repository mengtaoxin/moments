import type { ComponentType } from "react";

/** Gallery list layout chosen by the page. Default at runtime: `stack`. */
export type GalleryLayout = "stack" | "flex";

/**
 * Packaged image URL plus intrinsic pixel size (injected at build time).
 * Authors do not supply width/height in front matter.
 */
export type SizedImage = {
  src: string;
  width: number;
  height: number;
};

/** One image in an ImageCard entry. Authors do not supply alt/caption. */
export type GalleryEntryImage = SizedImage;

/**
 * One ImageCard under a Workspace folder.
 * Built from `{YYYYMMDD-hhmmss}/index.*` + `image-N.*`.
 */
export type ImageCardEntry = {
  title: string;
  /** `YYYY-MM-DD HH:mm:ss`; must match the entry folder name. */
  date: string;
  /** Entry folder name `{YYYYMMDD-hhmmss}`. Section id on the image gallery page. */
  stamp: string;
  /**
   * Compiled MDX default export for the entry introduction (below title, above date).
   * Omitted when the index has no non-empty Markdown/MDX body.
   */
  introduction?: ComponentType;
  images: readonly GalleryEntryImage[];
};

/**
 * One GameCard under a Workspace slug folder.
 * Built from `{slug}/index.*` + referenced assets (e.g. cover).
 */
export type GameCardEntry = {
  title: string;
  url: string;
  /** Resolved/packaged cover (relative path + size before build inject). */
  cover: SizedImage;
  /** Entry folder name. Section id on the games page. */
  slug: string;
  /** Optional explicit sort key (ascending when present). */
  order?: number;
  /** Optional date used for sorting when `order` is absent. */
  date?: string;
  /** Packaged host mark from host-infos. Injected when `url` matches a host. */
  hostIcon?: SizedImage;
  /** Accessible name for that mark. Injected with `hostIcon`. */
  linkLabel?: string;
};

/**
 * One TvAnimeCard under a Workspace slug folder.
 * Built from `{slug}/index.*` + referenced assets (e.g. cover).
 */
export type TvAnimeCardEntry = {
  title: string;
  url: string;
  /** Resolved/packaged cover (relative path + size before build inject). */
  cover: SizedImage;
  /** Entry folder name. Section id on the anime page. */
  slug: string;
  /** Optional explicit sort key (ascending when present). */
  order?: number;
  /** Optional date used for sorting when `order` is absent. */
  date?: string;
  /** Packaged host mark from host-infos. Injected when `url` matches a host. */
  hostIcon?: SizedImage;
  /** Accessible name for that mark. Injected with `hostIcon`. */
  linkLabel?: string;
};

/**
 * One TvSeriesCard under a Workspace slug folder.
 * Built from `{slug}/index.*` + referenced assets (e.g. cover).
 */
export type TvSeriesCardEntry = {
  title: string;
  url: string;
  /** Resolved/packaged cover (relative path + size before build inject). */
  cover: SizedImage;
  /** Entry folder name. Section id on the tv-series page. */
  slug: string;
  /** Optional explicit sort key (ascending when present). */
  order?: number;
  /** Optional date used for sorting when `order` is absent. */
  date?: string;
  /** Packaged host mark from host-infos. Injected when `url` matches a host. */
  hostIcon?: SizedImage;
  /** Accessible name for that mark. Injected with `hostIcon`. */
  linkLabel?: string;
};

/**
 * One SongCard under a Workspace slug folder.
 * Built from `{slug}/index.*` + referenced assets (e.g. cover).
 * `url` must be a Spotify track open URL (`https://open.spotify.com/track/<id>`).
 */
export type SongCardEntry = {
  title: string;
  url: string;
  /** Resolved/packaged cover (relative path + size before build inject). */
  cover: SizedImage;
  /** Entry folder name. Section id on the songs page. */
  slug: string;
  /** Optional artist / performer shown near the title. */
  author?: string;
  /** Optional explicit sort key (ascending when present). */
  order?: number;
  /** Optional date used for sorting when `order` is absent. */
  date?: string;
  /** Packaged host mark from host-infos. Injected when `url` matches a host. */
  hostIcon?: SizedImage;
  /** Accessible name for that mark. Injected with `hostIcon`. */
  linkLabel?: string;
};

/**
 * One resolved whisper `about` target, shown on the card.
 * Authors write opaque ref strings; kind modules in the web package produce this.
 */
export type AboutLink = {
  label: string;
  /** Site path starting with `/`, optional hash, no `baseUrl`. */
  href: string;
  /** Webpack-processed image with intrinsic size. Omitted when the target has no image. */
  image?: SizedImage;
};

/**
 * One WhisperCard under a Workspace year/stamp folder.
 * Built from `<year>/{YYYYMMDD-hhmmss}/index.*`; body is the compiled MDX module.
 */
export type WhisperCardEntry = {
  /** `YYYY-MM-DD HH:mm:ss`; must match the entry folder name. */
  date: string;
  /**
   * Compiled MDX default export for the whisper body.
   * Omitted when the index has no non-empty Markdown/MDX body.
   */
  body?: ComponentType;
  /** In-page anchor id (e.g. `#<timestamp>`). */
  anchorId?: string;
  /**
   * Resolved about links in author order.
   * Omitted when the entry has no `about` front matter.
   * Injected at build time; absent until the about resolver runs.
   */
  about?: readonly AboutLink[];
};

export type ImageCardProps = {
  entry: ImageCardEntry;
};

export type GameCardProps = {
  entry: GameCardEntry;
};

export type TvAnimeCardProps = {
  entry: TvAnimeCardEntry;
};

export type TvSeriesCardProps = {
  entry: TvSeriesCardEntry;
};

export type SongCardProps = {
  entry: SongCardEntry;
};

export type WhisperCardProps = {
  entry: WhisperCardEntry;
};

/** Build-injected entry; concrete shape depends on the card loader. */
export type GalleryEntry =
  | ImageCardEntry
  | GameCardEntry
  | TvAnimeCardEntry
  | TvSeriesCardEntry
  | SongCardEntry
  | WhisperCardEntry;

export type GalleryCardComponent =
  | ComponentType<ImageCardProps>
  | ComponentType<GameCardProps>
  | ComponentType<TvAnimeCardProps>
  | ComponentType<TvSeriesCardProps>
  | ComponentType<SongCardProps>
  | ComponentType<WhisperCardProps>;

/**
 * Pagination metadata for a WhisperCard Gallery list page.
 * Injected at build time by the list plugin; authors should not pass it.
 */
export type WhispersPageMetadata = {
  permalink: string;
  page: number;
  postsPerPage: number;
  totalPages: number;
  totalCount: number;
  previousPage?: string;
  nextPage?: string;
};

/**
 * Author API: `path` (Workspace relative to the MDX page), `card` (component
 * reference), optional `layout`. `entries` is injected at build time; authors
 * should not pass it.
 *
 * `itemNums` keeps the first N loaded entries (omit for all).
 */
export type GalleryProps = {
  path: string;
  card: GalleryCardComponent;
  layout?: GalleryLayout;
  itemNums?: number;
  entries?: readonly GalleryEntry[];
};
