import type { ReactNode } from "react";
import type { GameCardEntry, GameCardProps } from "@moments/shared/types";
import { CoverLinkCard } from "../CoverLinkCard";

export type { GameCardEntry, GameCardProps };

/** One Workspace game entry: wide cover, title, and a store mark beside the title. */
export function GameCard({ entry }: GameCardProps): ReactNode {
  return <CoverLinkCard entry={entry} variant="wide" />;
}
