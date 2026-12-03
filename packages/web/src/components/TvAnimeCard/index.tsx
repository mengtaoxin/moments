import type { ReactNode } from "react";
import type { TvAnimeCardEntry, TvAnimeCardProps } from "@moments/shared/types";
import { CoverLinkCard } from "../CoverLinkCard";

export type { TvAnimeCardEntry, TvAnimeCardProps };

/** One Workspace anime entry: poster, title, and an external mark beside the title. */
export function TvAnimeCard({ entry }: TvAnimeCardProps): ReactNode {
  return <CoverLinkCard entry={entry} variant="poster" />;
}
