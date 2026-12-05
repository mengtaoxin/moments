import { useCallback, useEffect, useId, useState, type ComponentType, type ReactNode } from "react";
import { clsx } from "clsx";
import useBrokenLinks from "@docusaurus/useBrokenLinks";
import MDXContent from "@theme/MDXContent";
import type { ImageCardEntry, ImageCardProps } from "@moments/shared/types";
import { DeferredImage } from "../DeferredImage";
import { formatImageCardDate } from "./image-card-date.ts";
import styles from "./styles.module.css";

export type { ImageCardEntry, ImageCardProps };

function padIndex(n: number): string {
  return String(n).padStart(2, "0");
}

/** `YYYY-MM-DD HH:mm:ss` → HTML datetime-local shape (no timezone). */
function dateTimeValue(date: string): string {
  return date.replace(" ", "T");
}

function imageAlt(entryTitle: string, index: number, total: number): string {
  if (total <= 1) {
    return entryTitle;
  }
  return `${entryTitle} (${index + 1}/${total})`;
}

function EntryIntroduction({ Introduction }: { Introduction: ComponentType }): ReactNode {
  return (
    <div className={clsx("markdown", styles.introduction)}>
      <MDXContent>
        <Introduction />
      </MDXContent>
    </div>
  );
}

type EntryLightboxState = number | null;

/**
 * One Workspace image entry: multi-image grid + caption + in-card lightbox.
 * Lightbox navigation stays within this card's images.
 */
export function ImageCard({ entry }: ImageCardProps): ReactNode {
  const { title, date, introduction, images, stamp } = entry;
  useBrokenLinks().collectAnchor(stamp);
  const [activeIndex, setActiveIndex] = useState<EntryLightboxState>(null);
  const titleId = useId();
  const isOpen = activeIndex !== null;
  const active = isOpen ? images[activeIndex] : undefined;
  const imageCount = images.length;

  const close = useCallback(() => setActiveIndex(null), []);

  const showPrev = useCallback(() => {
    setActiveIndex((i) =>
      i === null || imageCount === 0 ? null : (i - 1 + imageCount) % imageCount,
    );
  }, [imageCount]);

  const showNext = useCallback(() => {
    setActiveIndex((i) => (i === null || imageCount === 0 ? null : (i + 1) % imageCount));
  }, [imageCount]);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close();
      } else if (event.key === "ArrowLeft") {
        showPrev();
      } else if (event.key === "ArrowRight") {
        showNext();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, close, showPrev, showNext]);

  if (!imageCount) {
    return null;
  }

  return (
    <section id={stamp} className={styles.entry} aria-labelledby={titleId}>
      <ul className={styles.grid}>
        {images.map((image, index) => {
          const alt = imageAlt(title, index, imageCount);
          return (
            <li key={image.src} className={styles.item}>
              <button
                type="button"
                className={styles.trigger}
                onClick={() => setActiveIndex(index)}
                aria-label={`View larger image: ${alt}`}
              >
                <div className={styles.frame}>
                  <DeferredImage
                    className={styles.image}
                    src={image.src}
                    alt={alt}
                    width={image.width}
                    height={image.height}
                  />
                </div>
                {imageCount > 1 ? (
                  <div className={styles.meta}>
                    <span className={styles.index}>{padIndex(index + 1)}</span>
                  </div>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>

      <footer className={styles.caption}>
        <h2 id={titleId} className={styles.entryTitle}>
          {title}
        </h2>
        {introduction ? <EntryIntroduction Introduction={introduction} /> : null}
        <time className={styles.entryDate} dateTime={dateTimeValue(date)}>
          {formatImageCardDate(date)}
        </time>
      </footer>

      {active && activeIndex !== null ? (
        <div
          className={styles.lightbox}
          role="dialog"
          aria-modal="true"
          aria-label={imageAlt(title, activeIndex, imageCount)}
          onClick={close}
        >
          <button type="button" className={styles.close} onClick={close} aria-label="Close">
            ×
          </button>

          {imageCount > 1 ? (
            <>
              <button
                type="button"
                className={`${styles.nav} ${styles.prev}`}
                onClick={(event) => {
                  event.stopPropagation();
                  showPrev();
                }}
                aria-label="Previous image"
              >
                ‹
              </button>
              <button
                type="button"
                className={`${styles.nav} ${styles.next}`}
                onClick={(event) => {
                  event.stopPropagation();
                  showNext();
                }}
                aria-label="Next image"
              >
                ›
              </button>
            </>
          ) : null}

          <figure className={styles.lightboxFigure} onClick={(event) => event.stopPropagation()}>
            <DeferredImage
              className={styles.lightboxImage}
              src={active.src}
              alt={imageAlt(title, activeIndex, imageCount)}
              width={active.width}
              height={active.height}
              eager
            />
          </figure>
        </div>
      ) : null}
    </section>
  );
}
