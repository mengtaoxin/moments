/** Front-matter / route metadata shared by the Whispers plugin and list page. */

export type WhisperMetadata = {
  /** Original front-matter date string `YYYY-MM-DD HH:mm:ss`. */
  date: string;
  /** Milliseconds since epoch for sorting (parsed as UTC of the wall-time fields). */
  dateMs: number;
  /** Directory timestamp `YYYYMMDDHHmmss`; also used as `#` anchor id. */
  timestamp: string;
  year: string;
  /** Aliased `@site/...` path used by mdx-loader / route modules. */
  source: string;
  /** In-page anchor id (`#<timestamp>`). */
  anchorId: string;
};

export type WhisperListPageMetadata = {
  permalink: string;
  page: number;
  postsPerPage: number;
  totalPages: number;
  totalCount: number;
  previousPage?: string;
  nextPage?: string;
  whispersTitle: string;
  whispersDescription: string;
};

export type WhisperContent = {
  id: string;
  metadata: WhisperMetadata;
};

export type WhispersPluginContent = {
  whispers: WhisperContent[];
};
