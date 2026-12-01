import type { ReactNode } from "react";
import { clsx } from "clsx";
import { micromark } from "micromark";
import type { WhisperCardEntry, WhisperCardProps } from "@moments/shared/types";
import styles from "./styles.module.css";

export type { WhisperCardEntry, WhisperCardProps };

/** `YYYY-MM-DD HH:mm:ss` → HTML datetime-local shape (no timezone). */
function dateTimeValue(date: string): string {
  return date.replace(" ", "T");
}

/**
 * One Workspace whisper entry: date row + micromark body.
 * Visual language follows the former Whispers timeline item.
 */
export function WhisperCard({ entry }: WhisperCardProps): ReactNode {
  const { date, body, anchorId } = entry;
  const id = anchorId ?? date.replace(/[\s:]/g, "");
  const html = micromark(body.trim());

  return (
    <article id={id} className={styles.entry}>
      <div className={styles.dateRow}>
        <time className={styles.date} dateTime={dateTimeValue(date)}>
          {date}
        </time>
        <a className={styles.anchor} href={`#${id}`} title="Permalink">
          #{id}
        </a>
      </div>
      {html ? (
        <div className={clsx("markdown", styles.body)} dangerouslySetInnerHTML={{ __html: html }} />
      ) : null}
    </article>
  );
}
