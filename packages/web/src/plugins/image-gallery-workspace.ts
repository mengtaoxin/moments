/**
 * Compatibility re-export for callers that still import the old module path.
 * Prefer {@link loadGalleryWorkspace} / {@link loadImageCardWorkspace} from
 * `./gallery-workspace`.
 */
export {
  loadImageCardWorkspace,
  loadGalleryWorkspace,
  loadGameCardWorkspace,
  loadTvAnimeCardWorkspace,
  loadTvSeriesCardWorkspace,
  loadSongCardWorkspace,
  loadWhisperCardWorkspace,
} from "./gallery-workspace";
