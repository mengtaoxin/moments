import { useState, useSyncExternalStore, type ComponentType, type ReactNode } from "react";
import { clsx } from "clsx";
import Link from "@docusaurus/Link";
import useBrokenLinks from "@docusaurus/useBrokenLinks";
import MDXContent from "@theme/MDXContent";
import type { AboutLink, WhisperCardEntry, WhisperCardProps } from "@moments/shared/types";
import { DeferredImage } from "../DeferredImage";
import {
  parseWhisperDate,
  whisperDateTimeValue,
  whisperServerLabel,
  whisperSmartLabel,
} from "./whisper-date";
import styles from "./styles.module.css";

export type { WhisperCardEntry, WhisperCardProps };

/**
 * The smart label depends on the reader's clock, so it is fixed for this page
 * load and nothing notifies subscribers.
 */
function subscribeWhisperDate(): () => void {
  return () => {};
}

let whisperClientNowMs: number | undefined;

function whisperClientNow(): Date {
  if (whisperClientNowMs === undefined) {
    whisperClientNowMs = Date.now();
  }
  return new Date(whisperClientNowMs);
}

function WhisperDateLine({ date }: { date: string }): ReactNode {
  const parsed = parseWhisperDate(date);
  const [pressed, setPressed] = useState(false);
  // Server HTML and hydration share the calendar day; the client then swaps in smart time.
  const resting = useSyncExternalStore(
    subscribeWhisperDate,
    () => whisperSmartLabel(date, whisperClientNow()),
    () => whisperServerLabel(date),
  );
  const text = parsed !== null && pressed ? date : resting;

  return (
    <button
      type="button"
      className={styles.date}
      aria-pressed={parsed ? pressed : undefined}
      onClick={() => {
        if (!parsed) {
          return;
        }
        setPressed((current) => !current);
      }}
    >
      <time dateTime={whisperDateTimeValue(date)}>{text}</time>
    </button>
  );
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

function AboutLinks({ about }: { about: readonly AboutLink[] }): ReactNode {
  return (
    <div className={styles.about} role="group" aria-label="About">
      {about.map((link) => (
        <Link key={link.href} className={styles.aboutLink} to={link.href}>
          {link.image !== undefined ? (
            <DeferredImage
              className={styles.aboutImage}
              src={link.image.src}
              alt=""
              width={link.image.width}
              height={link.image.height}
            />
          ) : null}
          {link.label}
        </Link>
      ))}
    </div>
  );
}

/**
 * One Workspace whisper entry: date line, optional compiled MDX body, then
 * optional about links. Body CJK spacing comes from the whispers plugin MDX
 * loader (`remark-cjk-spacing`).
 */
export function WhisperCard({ entry }: WhisperCardProps): ReactNode {
  const { date, body, anchorId, about } = entry;
  const id = anchorId ?? date.replace(/[\s:]/g, "");
  useBrokenLinks().collectAnchor(id);

  return (
    <article id={id} className={styles.entry}>
      <WhisperDateLine date={date} />
      {body ? <EntryBody Body={body} /> : null}
      {about !== undefined && about.length > 0 ? <AboutLinks about={about} /> : null}
    </article>
  );
}
