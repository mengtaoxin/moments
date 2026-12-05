import type { ReactNode } from "react";
import useBrokenLinks from "@docusaurus/useBrokenLinks";
import type { SongCardEntry, SongCardProps } from "@moments/shared/types";
import { ExternalLinkIcon } from "../CoverLinkCard/ExternalLinkIcon";
import { DeferredImage } from "../DeferredImage";
import styles from "./styles.module.css";

export type { SongCardEntry, SongCardProps };

/** Keep the last word with the mark so a long title does not leave the icon alone. */
function titleTail(title: string): { lead: string; tail: string } | null {
  const index = title.lastIndexOf(" ");
  if (index <= 0) {
    return null;
  }
  return { lead: title.slice(0, index + 1), tail: title.slice(index + 1) };
}

/**
 * Song card: cover, title, optional author, and a Spotify host mark that opens
 * the track page (`target=_blank`). No in-page player.
 */
export function SongCard({ entry }: SongCardProps): ReactNode {
  const { title, url, cover, slug, author, hostIcon, linkLabel } = entry;
  useBrokenLinks().collectAnchor(slug);
  const openLabel = linkLabel ?? "Open link";
  const tail = titleTail(title);

  const open = (
    <a
      className={styles.open}
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={openLabel}
      title={openLabel}
    >
      <ExternalLinkIcon icon={hostIcon} />
    </a>
  );

  return (
    <section id={slug} className={styles.card}>
      <div className={styles.frame}>
        <DeferredImage
          className={styles.cover}
          src={cover.src}
          alt=""
          width={cover.width}
          height={cover.height}
        />
      </div>
      <div className={styles.body}>
        <h2 className={styles.title} aria-label={title}>
          {tail ? (
            <>
              {tail.lead}
              <span className={styles.tail}>
                {tail.tail}
                {open}
              </span>
            </>
          ) : (
            <>
              {title}
              {open}
            </>
          )}
        </h2>
        {author !== undefined ? <p className={styles.author}>{author}</p> : null}
      </div>
    </section>
  );
}
