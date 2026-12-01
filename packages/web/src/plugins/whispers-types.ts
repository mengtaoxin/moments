import type { WhisperCardEntry } from "@moments/shared";

/** Pagination metadata for one `/pages/whispers` list page. */
export type WhisperListPageMetadata = {
  permalink: string;
  page: number;
  postsPerPage: number;
  totalPages: number;
  totalCount: number;
  previousPage?: string;
  nextPage?: string;
};

/** Route `content` module metadata for `pages/whispers/index.mdx` (via `createData`). */
export type WhispersIndexMetadata = {
  source: string;
};

export type WhispersPluginContent = {
  /** All WhisperCard entries (date descending). */
  entries: WhisperCardEntry[];
  /** Aliased site path of the author shell `index.mdx` / `index.md`, if present. */
  indexSource: string | null;
};
