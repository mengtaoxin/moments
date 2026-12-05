import { createContext, useContext, useMemo, type ComponentType, type ReactNode } from "react";
import { clsx } from "clsx";
import type {
  GalleryEntry,
  GalleryProps,
  GameCardEntry,
  ImageCardEntry,
  SongCardEntry,
  TvAnimeCardEntry,
  TvSeriesCardEntry,
  WhisperCardEntry,
} from "@moments/shared/types";
import styles from "./styles.module.css";

export type { GalleryEntry, GalleryProps };

type GalleryEntriesData = {
  entries: readonly GalleryEntry[];
};

const GalleryEntriesContext = createContext<GalleryEntriesData | null>(null);

export type GalleryEntriesProviderProps = {
  entries: readonly GalleryEntry[];
  children: ReactNode;
};

/** Supplies build/plugin-injected entries to nested `<Gallery />` (e.g. paginated Whispers). */
export function GalleryEntriesProvider({
  entries,
  children,
}: GalleryEntriesProviderProps): ReactNode {
  const value = useMemo(() => ({ entries }), [entries]);
  return <GalleryEntriesContext.Provider value={value}>{children}</GalleryEntriesContext.Provider>;
}

function isImageCardEntry(entry: GalleryEntry): entry is ImageCardEntry {
  return "images" in entry;
}

function isWhisperCardEntry(entry: GalleryEntry): entry is WhisperCardEntry {
  // `body` is optional; Whisper is the date-only card without images/url.
  return !("images" in entry) && !("url" in entry);
}

function galleryEntryKey(entry: GalleryEntry): string {
  if (isImageCardEntry(entry)) {
    return entry.date;
  }
  if (isWhisperCardEntry(entry)) {
    return entry.anchorId ?? entry.date;
  }
  const link = entry as GameCardEntry | TvAnimeCardEntry | TvSeriesCardEntry | SongCardEntry;
  return `${link.title}:${link.url}`;
}

type CardRenderer = ComponentType<{ entry: GalleryEntry }>;

/**
 * Layout shell for build-injected gallery entries.
 * Authors pass `path` + `card` (+ optional `layout`); `entries` come from
 * remark-gallery props or {@link GalleryEntriesProvider}.
 */
export function Gallery({
  path: _path,
  card,
  layout = "stack",
  entries: entriesProp,
}: GalleryProps): ReactNode {
  const ctx = useContext(GalleryEntriesContext);
  const entries = entriesProp ?? ctx?.entries;
  if (!entries?.length) {
    return null;
  }

  const Card = card as CardRenderer;
  const layoutClass = layout === "flex" ? styles.flex : styles.stack;

  return (
    <div className={clsx(styles.gallery, layoutClass)}>
      {entries.map((entry) => (
        <div key={galleryEntryKey(entry)} className={styles.slot}>
          <Card entry={entry} />
        </div>
      ))}
    </div>
  );
}
