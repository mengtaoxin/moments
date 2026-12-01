/** One image in a gallery entry. Authors do not supply alt/caption. */
export type GalleryEntryImage = {
  src: string;
};

/**
 * One dated gallery group under a Workspace folder.
 * Built from `{YYYYMMDD-hhmmss}/index.md` + `image-N.*`.
 */
export type GalleryEntry = {
  title: string;
  /** `YYYY-MM-DD HH:mm:ss`; must match the entry folder name. */
  date: string;
  /** Markdown introduction rendered below this entry's images. */
  introduction: string;
  images: readonly GalleryEntryImage[];
};

/**
 * Author API is `path` (Workspace relative to the MDX page).
 * `entries` is injected at build time; authors should not pass it.
 */
export type ImageGalleryProps = {
  path: string;
  entries?: readonly GalleryEntry[];
};
