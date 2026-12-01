import { useCallback, useEffect, useId, useState, type ReactNode } from "react";
import { clsx } from "clsx";
import { micromark } from "micromark";
import type { ImageCardEntry, ImageCardProps } from "@moments/shared/types";
import styles from "./styles.module.css";

export type { ImageCardEntry, ImageCardProps };

function padIndex(n: number): string {
  return String(n).padStart(2, "0");
}

/** `YYYY-MM-DD HH:mm:ss` → HTML datetime-local shape (no timezone). */
function dateTimeValue(date: string): string {
  return date.replace(" ", "T");
}

/** Soft exhibition label: `YYYY-MM-DD HH:mm:ss` → `YYYY年M月D日`. */
function formatEntryDate(date: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  if (!match) {
    return date;
  }
  const [, year, month, day] = match;
  return `${year}年${Number(month)}月${Number(day)}日`;
}

function imageAlt(entryTitle: string, index: number, total: number): string {
  if (total <= 1) {
    return entryTitle;
  }
  return `${entryTitle}（${index + 1}/${total}）`;
}

function EntryIntroduction({ markdown }: { markdown: string }): ReactNode {
  const trimmed = markdown.trim();
  if (!trimmed) {
    return null;
  }

  return (
    <div
      className={clsx("markdown", styles.introduction)}
      dangerouslySetInnerHTML={{ __html: micromark(trimmed) }}
    />
  );
}

type EntryLightboxState = number | null;

/**
 * One Workspace image entry: multi-image grid + caption + in-card lightbox.
 * Lightbox navigation stays within this card's images.
 */
export function ImageCard({ entry }: ImageCardProps): ReactNode {
  const { title, date, introduction, images } = entry;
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
    <section className={styles.entry} aria-labelledby={titleId}>
      <ul className={styles.grid}>
        {images.map((image, index) => {
          const alt = imageAlt(title, index, imageCount);
          return (
            <li key={image.src} className={styles.item}>
              <button
                type="button"
                className={styles.trigger}
                onClick={() => setActiveIndex(index)}
                aria-label={`查看大图：${alt}`}
              >
                <div className={styles.frame}>
                  <img
                    className={styles.image}
                    src={image.src}
                    alt={alt}
                    loading="lazy"
                    decoding="async"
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
        <EntryIntroduction markdown={introduction} />
        <time className={styles.entryDate} dateTime={dateTimeValue(date)}>
          {formatEntryDate(date)}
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
          <button type="button" className={styles.close} onClick={close} aria-label="关闭">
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
                aria-label="上一张"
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
                aria-label="下一张"
              >
                ›
              </button>
            </>
          ) : null}

          <figure className={styles.lightboxFigure} onClick={(event) => event.stopPropagation()}>
            <img
              className={styles.lightboxImage}
              src={active.src}
              alt={imageAlt(title, activeIndex, imageCount)}
            />
          </figure>
        </div>
      ) : null}
    </section>
  );
}
