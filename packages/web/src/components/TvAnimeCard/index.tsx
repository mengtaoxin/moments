import type { ReactNode } from "react";
import type { TvAnimeCardEntry, TvAnimeCardProps } from "@moments/shared/types";
import styles from "./styles.module.css";

export type { TvAnimeCardEntry, TvAnimeCardProps };

/**
 * One Workspace anime entry: poster cover, title, and external link.
 */
export function TvAnimeCard({ entry }: TvAnimeCardProps): ReactNode {
  const { title, url, cover } = entry;

  return (
    <a className={styles.card} href={url} target="_blank" rel="noopener noreferrer">
      <div className={styles.frame}>
        <img className={styles.cover} src={cover} alt="" loading="lazy" decoding="async" />
      </div>
      <div className={styles.body}>
        <h2 className={styles.title}>{title}</h2>
      </div>
    </a>
  );
}
