import type { ReactNode } from "react";
import type { TvSeriesCardEntry, TvSeriesCardProps } from "@moments/shared/types";
import { CoverLinkCard } from "../CoverLinkCard";

export type { TvSeriesCardEntry, TvSeriesCardProps };

/** One Workspace series entry: poster, title, and an external mark beside the title. */
export function TvSeriesCard({ entry }: TvSeriesCardProps): ReactNode {
  return <CoverLinkCard entry={entry} variant="poster" />;
}
