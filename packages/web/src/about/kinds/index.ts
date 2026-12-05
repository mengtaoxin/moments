import type { AboutKind } from "../types.ts";
import { blogKind } from "./blog.ts";
import { docsPageKind } from "./docs-page.ts";
import { gamesKind } from "./games.ts";
import { homeKind } from "./home.ts";
import { imageGalleryKind } from "./image-gallery.ts";
import { animeKind } from "./anime.ts";
import { songsKind } from "./songs.ts";
import { tvSeriesKind } from "./tv-series.ts";
import { whisperKind } from "./whisper.ts";

/** Registered about kinds. Add a kind here; do not parse its id in the registry. */
export const aboutKinds: readonly AboutKind[] = [
  animeKind,
  tvSeriesKind,
  gamesKind,
  songsKind,
  imageGalleryKind,
  homeKind,
  blogKind,
  docsPageKind,
  whisperKind,
];
