import type { WhisperCardEntry } from "@moments/shared";
import type { WhisperCardWorkspaceEntry } from "./gallery-workspace";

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
  /** All Whisper Workspace entries (date descending); bodies injected via page data modules. */
  entries: WhisperCardWorkspaceEntry[];
  /** Aliased site path of the author shell `index.mdx` / `index.md`, if present. */
  indexSource: string | null;
};

/** Runtime shape of `modules.entries` after webpack resolves `require(...).default` bodies. */
export type WhispersPageEntriesModule = WhisperCardEntry[];
