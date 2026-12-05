import type { ReactNode } from "react";
import { clsx } from "clsx";
import useBrokenLinks from "@docusaurus/useBrokenLinks";
import type { SizedImage } from "@moments/shared/types";
import { DeferredImage } from "../DeferredImage";
import { ExternalLinkIcon } from "./ExternalLinkIcon";
import styles from "./styles.module.css";

export type CoverLinkCardEntry = {
  title: string;
  url: string;
  cover: SizedImage;
  /** Entry folder name. Section id on the collection page. */
  slug: string;
  /** Packaged host mark from host-infos. Omitted when the URL host is unknown. */
  hostIcon?: SizedImage;
  /** Accessible name for the host mark. Injected with `hostIcon`. */
  linkLabel?: string;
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
  const { title, url, cover, slug, hostIcon, linkLabel } = entry;
  useBrokenLinks().collectAnchor(slug);
  const label = linkLabel ?? "Open link";
  const tail = titleTail(title);
  const open = (
    <a
      className={styles.open}
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title={label}
    >
      <ExternalLinkIcon icon={hostIcon} />
    </a>
  );

  return (
    <section id={slug} className={clsx(styles.card, variant === "poster" && styles.poster)}>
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
      </div>
    </section>
  );
}
