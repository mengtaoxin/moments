import type { ComponentType } from "react";

/** Gallery list layout chosen by the page. Default at runtime: `stack`. */
export type GalleryLayout = "stack" | "flex";

/** One image in an ImageCard entry. Authors do not supply alt/caption. */
export type GalleryEntryImage = {
  src: string;
};

/**
 * One ImageCard under a Workspace folder.
 * Built from `{YYYYMMDD-hhmmss}/index.*` + `image-N.*`.
 */
export type ImageCardEntry = {
  title: string;
  /** `YYYY-MM-DD HH:mm:ss`; must match the entry folder name. */
  date: string;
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
  /** Resolved/packaged cover image URL (relative path before build inject). */
  cover: string;
  /** Optional explicit sort key (ascending when present). */
  order?: number;
  /** Optional date used for sorting when `order` is absent. */
  date?: string;
};

/**
 * One TvAnimeCard under a Workspace slug folder.
 * Built from `{slug}/index.*` + referenced assets (e.g. cover).
 */
export type TvAnimeCardEntry = {
  title: string;
  url: string;
  /** Resolved/packaged cover image URL (relative path before build inject). */
  cover: string;
  /** Optional explicit sort key (ascending when present). */
  order?: number;
  /** Optional date used for sorting when `order` is absent. */
  date?: string;
};

/**
 * One TvSeriesCard under a Workspace slug folder.
 * Built from `{slug}/index.*` + referenced assets (e.g. cover).
 */
export type TvSeriesCardEntry = {
  title: string;
  url: string;
  /** Resolved/packaged cover image URL (relative path before build inject). */
  cover: string;
  /** Optional explicit sort key (ascending when present). */
  order?: number;
  /** Optional date used for sorting when `order` is absent. */
  date?: string;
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

export type WhisperCardProps = {
  entry: WhisperCardEntry;
};

/** Build-injected entry; concrete shape depends on the card loader. */
export type GalleryEntry =
  | ImageCardEntry
  | GameCardEntry
  | TvAnimeCardEntry
  | TvSeriesCardEntry
  | WhisperCardEntry;

export type GalleryCardComponent =
  | ComponentType<ImageCardProps>
  | ComponentType<GameCardProps>
  | ComponentType<TvAnimeCardProps>
  | ComponentType<TvSeriesCardProps>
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
 */
export type GalleryProps = {
  path: string;
  card: GalleryCardComponent;
  layout?: GalleryLayout;
  entries?: readonly GalleryEntry[];
};
