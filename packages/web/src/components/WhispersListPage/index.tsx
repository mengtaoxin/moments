import type { ReactNode } from "react";
import { clsx } from "clsx";
import Link from "@docusaurus/Link";
import type { LoadedMDXContent } from "@docusaurus/mdx-loader";
import Layout from "@theme/Layout";
import MDXContent from "@theme/MDXContent";
import type { WhisperCardEntry } from "@moments/shared/types";
import type {
  WhisperListPageMetadata,
  WhispersIndexMetadata,
} from "@site/src/plugins/whispers-types";
import { GalleryEntriesProvider } from "@site/src/components/Gallery";
import styles from "./styles.module.css";

type IndexFrontMatter = {
  title?: string;
  description?: string;
};

export type WhispersListPageProps = {
  metadata: WhisperListPageMetadata;
  /**
   * Current page WhisperCard entries from the plugin data module
   * (`body` already `require(...).default` when present).
   */
  entries: WhisperCardEntry[];
  /** Compiled `packages/contents/pages/whispers/index.mdx` (title/lede + `<Gallery />`). */
  content: LoadedMDXContent<IndexFrontMatter, WhispersIndexMetadata>;
};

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

/**
 * Thin route shell: Layout SEO from index.mdx front matter, Provider for the
 * current page's Gallery entries, then author MDX (`<Gallery card={WhisperCard} />`)
 * plus paginator.
 */
export default function WhispersListPage({
  metadata,
  entries,
  content: Content,
}: WhispersListPageProps): ReactNode {
  const { title, description } = Content.frontMatter;
  const isEmpty = metadata.totalCount === 0;

  return (
    <Layout title={title} description={description}>
      <main className={clsx("container", "margin-vert--lg")}>
        <div className={clsx("moments-content", "markdown")}>
          <GalleryEntriesProvider entries={entries}>
            <MDXContent>
              <Content />
            </MDXContent>
          </GalleryEntriesProvider>
          {isEmpty ? (
            <p className={styles.empty}>
              No whispers yet. Short notes will appear here as a timeline.
            </p>
          ) : null}
          <WhispersPaginator metadata={metadata} />
        </div>
      </main>
    </Layout>
  );
}
