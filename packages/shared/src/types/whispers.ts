import type { ComponentType } from "react";

/** Serializable metadata for one whisper on the current page. */
export type WhisperItemMetadata = {
  /** `YYYY-MM-DD HH:mm:ss` wall time from front matter. */
  date: string;
  /** In-page anchor id (`#<timestamp>`). */
  anchorId: string;
};

/**
 * One whisper on the current list page.
 * `content` is the loaded MDX module (component + metadata).
 * Injected at build time; authors should not pass it. Web may extend metadata.
 */
export type WhisperItem = {
  content: ComponentType & { metadata: WhisperItemMetadata };
};

/**
 * Pagination metadata for the current Whispers list page.
 * Injected at build time; authors should not pass it.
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
 * Author API is `path` (relative to the MDX page; typically `"."`).
 * `items` and `metadata` are injected at build time; authors should not pass them.
 */
export type WhispersProps = {
  path: string;
  items?: readonly WhisperItem[];
  metadata?: WhispersPageMetadata;
};
