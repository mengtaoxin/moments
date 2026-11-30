import type { ReactNode } from "react";
import { clsx } from "clsx";
import type { LoadedMDXContent } from "@docusaurus/mdx-loader";
import Link from "@docusaurus/Link";
import Layout from "@theme/Layout";
import type { WhisperListPageMetadata, WhisperMetadata } from "@site/src/plugins/whispers-types";

import styles from "./styles.module.css";

type WhisperItem = {
  content: LoadedMDXContent<Record<string, unknown>, WhisperMetadata>;
};

export type WhispersListPageProps = {
  metadata: WhisperListPageMetadata;
  items: WhisperItem[];
};

/** `YYYY-MM-DD HH:mm:ss` → HTML datetime-local shape (no timezone). */
function dateTimeValue(date: string): string {
  return date.replace(" ", "T");
}

function WhispersPaginator({ metadata }: { metadata: WhisperListPageMetadata }): ReactNode {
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

export default function WhispersListPage({ metadata, items }: WhispersListPageProps): ReactNode {
  const isEmpty = metadata.totalCount === 0 || items.length === 0;

  return (
    <Layout title={metadata.whispersTitle} description={metadata.whispersDescription}>
      <main className={clsx("container", "margin-vert--lg")}>
        <div className={clsx("moments-content", styles.page)}>
          <header>
            <h1 className={styles.title}>{metadata.whispersTitle}</h1>
            <p className={styles.lede}>{metadata.whispersDescription}</p>
          </header>

          {isEmpty ? (
            <p className={styles.empty}>
              No whispers yet. Short notes will appear here as a timeline.
            </p>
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
      </main>
    </Layout>
  );
}
