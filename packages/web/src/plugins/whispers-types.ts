/** Front-matter / route metadata shared by the Whispers plugin and list page. */

export type WhisperMetadata = {
  /** Original front-matter date string `YYYY-MM-DD HH:mm:ss`. */
  date: string;
  /** Milliseconds since epoch for sorting (parsed as UTC of the wall-time fields). */
  dateMs: number;
  /** Directory timestamp `YYYYMMDD-hhmmss`; also used as `#` anchor id. */
  timestamp: string;
  year: string;
  /** Aliased `@site/...` path used by mdx-loader / route modules. */
  source: string;
  /** In-page anchor id (`#<timestamp>`). */
  anchorId: string;
};

/** Pagination metadata for one `/whispers` list page (aligned with shared `WhispersPageMetadata`). */
export type WhisperListPageMetadata = {
  permalink: string;
  page: number;
  postsPerPage: number;
  totalPages: number;
  totalCount: number;
  previousPage?: string;
  nextPage?: string;
};

/** Route `content` module metadata for `whispers/index.mdx` (created via `createData`). */
export type WhispersIndexMetadata = {
  source: string;
};

export type WhisperContent = {
  id: string;
  metadata: WhisperMetadata;
};

export type WhispersPluginContent = {
  whispers: WhisperContent[];
  /** Aliased site path of the author shell `index.mdx` / `index.md`, if present. */
  indexSource: string | null;
};
