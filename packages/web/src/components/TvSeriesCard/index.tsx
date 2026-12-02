import type { ReactNode } from "react";
import type { TvSeriesCardEntry, TvSeriesCardProps } from "@moments/shared/types";
import styles from "./styles.module.css";

export type { TvSeriesCardEntry, TvSeriesCardProps };

/**
 * One Workspace series entry: poster cover, title, and external link.
 */
export function TvSeriesCard({ entry }: TvSeriesCardProps): ReactNode {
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
