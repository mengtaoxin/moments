import type { ReactNode } from "react";
import { clsx } from "clsx";
import useBrokenLinks from "@docusaurus/useBrokenLinks";
import { ExternalLinkIcon } from "./ExternalLinkIcon";
import { externalLinkMark } from "./external-link";
import styles from "./styles.module.css";

export type CoverLinkCardEntry = {
  title: string;
  url: string;
  cover: string;
  /** Entry folder name. Section id on the collection page. */
  slug: string;
};

export type CoverLinkCardVariant = "wide" | "poster";

export type CoverLinkCardProps = {
  entry: CoverLinkCardEntry;
  variant: CoverLinkCardVariant;
};

/** Keep the last word with the mark so a long title does not leave the icon alone. */
function titleTail(title: string): { lead: string; tail: string } | null {
  const index = title.lastIndexOf(" ");
  if (index <= 0) {
    return null;
  }
  return { lead: title.slice(0, index + 1), tail: title.slice(index + 1) };
}

/**
 * Cover and title, with the external URL as a mark beside the title.
 * The cover is not a link.
 */
export function CoverLinkCard({ entry, variant }: CoverLinkCardProps): ReactNode {
  const { title, url, cover, slug } = entry;
  useBrokenLinks().collectAnchor(slug);
  const mark = externalLinkMark(url);
  const tail = titleTail(title);
  const open = (
    <a
      className={styles.open}
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={mark.label}
      title={mark.label}
    >
      <ExternalLinkIcon kind={mark.kind} />
    </a>
  );

  return (
    <section id={slug} className={clsx(styles.card, variant === "poster" && styles.poster)}>
      <div
        className={clsx(styles.frame, variant === "wide" ? styles.frameWide : styles.framePoster)}
      >
        <img className={styles.cover} src={cover} alt="" loading="lazy" decoding="async" />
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
      </div>
    </section>
  );
}
