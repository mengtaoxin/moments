import type { ReactNode } from "react";
import Layout from "@theme/Layout";
import BlogSidebar from "@theme/BlogSidebar";
import type { Props } from "@theme/BlogLayout";

export default function BlogLayout(props: Props): ReactNode {
  const { sidebar, toc, children, ...layoutProps } = props;
  const hasSidebar = Boolean(sidebar?.items.length);

  return (
    <Layout {...layoutProps}>
      <div className="container margin-vert--lg">
        {hasSidebar ? (
          <div className="row">
            <BlogSidebar sidebar={sidebar} />
            <main className="col col--7">
              {children}
              {toc}
            </main>
          </div>
        ) : (
          <main className="moments-content">
            {children}
            {toc}
          </main>
        )}
      </div>
    </Layout>
  );
}
