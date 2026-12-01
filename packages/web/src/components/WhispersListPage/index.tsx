import type { ReactNode } from "react";
import { clsx } from "clsx";
import type { LoadedMDXContent } from "@docusaurus/mdx-loader";
import Layout from "@theme/Layout";
import MDXContent from "@theme/MDXContent";
import type {
  WhisperListPageMetadata,
  WhisperMetadata,
  WhispersIndexMetadata,
} from "@site/src/plugins/whispers-types";
import { WhispersProvider } from "@site/src/components/Whispers";

type WhisperItem = {
  content: LoadedMDXContent<Record<string, unknown>, WhisperMetadata>;
};

type IndexFrontMatter = {
  title?: string;
  description?: string;
};

export type WhispersListPageProps = {
  metadata: WhisperListPageMetadata;
  items: WhisperItem[];
  /** Compiled `packages/contents/whispers/index.mdx` (title/lede + `<Whispers />`). */
  content: LoadedMDXContent<IndexFrontMatter, WhispersIndexMetadata>;
};

/**
 * Thin route shell: Layout SEO from index.mdx front matter, Provider for pagination
 * data, then render the author MDX (which embeds `<Whispers path="." />`).
 */
export default function WhispersListPage({
  metadata,
  items,
  content: Content,
}: WhispersListPageProps): ReactNode {
  const { title, description } = Content.frontMatter;

  return (
    <Layout title={title} description={description}>
      <main className={clsx("container", "margin-vert--lg")}>
        <div className={clsx("moments-content", "markdown")}>
          <WhispersProvider items={items} metadata={metadata}>
            <MDXContent>
              <Content />
            </MDXContent>
          </WhispersProvider>
        </div>
      </main>
    </Layout>
  );
}
