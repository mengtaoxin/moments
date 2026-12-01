import { createContext, useContext, useMemo, type ReactNode } from "react";
import { clsx } from "clsx";
import Link from "@docusaurus/Link";
import type { WhisperItem, WhispersPageMetadata, WhispersProps } from "@moments/shared/types";

import styles from "./styles.module.css";

export type { WhisperItem, WhispersPageMetadata, WhispersProps };

type WhispersData = {
  items: readonly WhisperItem[];
  metadata: WhispersPageMetadata;
};

const WhispersContext = createContext<WhispersData | null>(null);

export type WhispersProviderProps = WhispersData & {
  children: ReactNode;
};

/** Supplies current-page items + pagination metadata to nested `<Whispers />`. */
export function WhispersProvider({ items, metadata, children }: WhispersProviderProps): ReactNode {
  const value = useMemo(() => ({ items, metadata }), [items, metadata]);
  return <WhispersContext.Provider value={value}>{children}</WhispersContext.Provider>;
}

function useWhispersData(
  itemsProp: WhispersProps["items"],
  metadataProp: WhispersProps["metadata"],
): WhispersData | null {
  const ctx = useContext(WhispersContext);
  const items = itemsProp ?? ctx?.items;
  const metadata = metadataProp ?? ctx?.metadata;
  if (!items || !metadata) {
    return null;
  }
  return { items, metadata };
}

/** `YYYY-MM-DD HH:mm:ss` → HTML datetime-local shape (no timezone). */
function dateTimeValue(date: string): string {
  return date.replace(" ", "T");
}

function WhispersPaginator({ metadata }: { metadata: WhispersPageMetadata }): ReactNode {
  if (metadata.totalPages <= 1) {
    return null;
  }

  return (
    <nav className={clsx("pagination-nav", styles.paginator)} aria-label="Whispers pagination">
      {metadata.previousPage ? (
        <Link className="pagination-nav__link" to={metadata.previousPage}>
          <div className="pagination-nav__sublabel">Newer</div>
          <div className="pagination-nav__label">
            Page {metadata.page - 1} of {metadata.totalPages}
          </div>
        </Link>
      ) : (
        <div />
      )}
      {metadata.nextPage ? (
        <Link
          className={clsx("pagination-nav__link", "pagination-nav__link--next")}
          to={metadata.nextPage}
        >
          <div className="pagination-nav__sublabel">Older</div>
          <div className="pagination-nav__label">
            Page {metadata.page + 1} of {metadata.totalPages}
          </div>
        </Link>
      ) : null}
    </nav>
  );
}

/**
 * Embeddable Whispers timeline + paginator.
 * Authors pass `path`; `items` / `metadata` come from props or `WhispersProvider`.
 */
export function Whispers({
  path: _path,
  items: itemsProp,
  metadata: metadataProp,
}: WhispersProps): ReactNode {
  const data = useWhispersData(itemsProp, metadataProp);
  if (!data) {
    return null;
  }

  const { items, metadata } = data;
  const isEmpty = metadata.totalCount === 0 || items.length === 0;

  return (
    <div className={styles.root}>
      {isEmpty ? (
        <p className={styles.empty}>No whispers yet. Short notes will appear here as a timeline.</p>
      ) : (
        <ol className={styles.timeline}>
          {items.map(({ content: Content }) => {
            const { date, anchorId } = Content.metadata;
            return (
              <li key={anchorId} id={anchorId} className={styles.item}>
                <div className={styles.dateRow}>
                  <time className={styles.date} dateTime={dateTimeValue(date)}>
                    {date}
                  </time>
                  <a className={styles.anchor} href={`#${anchorId}`} title="Permalink">
                    #{anchorId}
                  </a>
                </div>
                <div className={clsx("markdown", styles.body)}>
                  <Content />
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <WhispersPaginator metadata={metadata} />
    </div>
  );
}
