import { normalizeUrl } from "@docusaurus/utils";
import type { WhisperListPageMetadata } from "./whispers-types";

/**
 * Whispers on each list page.
 * Page 1 is the caller's base path; later pages are `base/page/N`.
 */
export const WHISPERS_PER_PAGE = 20;

const PAGE_PATH_SEGMENT = "page";

/**
 * List-page path for the whisper at `index` in a date-descending list.
 *
 * `basePageUrl` is page 1. The whispers plugin passes a base that already
 * includes the site `baseUrl`. About links pass `/pages/whispers` without it.
 */
export function whisperListPagePath(index: number, basePageUrl: string): string {
  const pageNumber = Math.floor(index / WHISPERS_PER_PAGE) + 1;
  if (pageNumber === 1) {
    return basePageUrl;
  }
  return normalizeUrl([basePageUrl, PAGE_PATH_SEGMENT, String(pageNumber)]);
}

export type PaginatedWhispers<T> = {
  entries: T[];
  metadata: WhisperListPageMetadata;
};

/** Slice a date-descending whisper list into list pages of {@link WHISPERS_PER_PAGE}. */
export function paginateWhispers<T>({
  entries,
  basePageUrl,
}: {
  entries: readonly T[];
  basePageUrl: string;
}): PaginatedWhispers<T>[] {
  const totalCount = entries.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / WHISPERS_PER_PAGE));

  return Array.from({ length: totalPages }, (_, pageIndex) => {
    const start = pageIndex * WHISPERS_PER_PAGE;
    return {
      entries: entries.slice(start, start + WHISPERS_PER_PAGE),
      metadata: {
        permalink: whisperListPagePath(start, basePageUrl),
        page: pageIndex + 1,
        postsPerPage: WHISPERS_PER_PAGE,
        totalPages,
        totalCount,
        previousPage:
          pageIndex === 0 ? undefined : whisperListPagePath(start - WHISPERS_PER_PAGE, basePageUrl),
        nextPage:
          pageIndex === totalPages - 1
            ? undefined
            : whisperListPagePath(start + WHISPERS_PER_PAGE, basePageUrl),
      },
    };
  });
}
