import type { ComponentType, ReactNode } from "react";
import { clsx } from "clsx";
import MDXContent from "@theme/MDXContent";
import type { WhisperCardEntry, WhisperCardProps } from "@moments/shared/types";
import styles from "./styles.module.css";

export type { WhisperCardEntry, WhisperCardProps };

/** `YYYY-MM-DD HH:mm:ss` → HTML datetime-local shape (no timezone). */
function dateTimeValue(date: string): string {
  return date.replace(" ", "T");
}

function EntryBody({ Body }: { Body: ComponentType }): ReactNode {
  return (
    <div className={clsx("markdown", styles.body)}>
      <MDXContent>
        <Body />
      </MDXContent>
    </div>
  );
}

/**
 * One Workspace whisper entry: date row + optional compiled MDX body.
 * Body CJK spacing comes from the whispers plugin MDX loader (`remark-cjk-spacing`).
 */
export function WhisperCard({ entry }: WhisperCardProps): ReactNode {
  const { date, body, anchorId } = entry;
  const id = anchorId ?? date.replace(/[\s:]/g, "");

  return (
    <article id={id} className={styles.entry}>
      <time className={styles.date} dateTime={dateTimeValue(date)}>
        {date}
      </time>
      {body ? <EntryBody Body={body} /> : null}
    </article>
  );
}
