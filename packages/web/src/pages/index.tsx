import type { ReactNode } from "react";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import Layout from "@theme/Layout";
import MDXContent from "@theme/MDXContent";
import HomePageContent from "@moments/home-page";

export default function Home(): ReactNode {
  const { siteConfig } = useDocusaurusContext();

  return (
    <Layout title={siteConfig.title} description={siteConfig.tagline}>
      <main className="container margin-vert--lg">
        <div className="row">
          <div className="col col--9 col--offset-1 markdown">
            <MDXContent>
              <HomePageContent />
            </MDXContent>
          </div>
        </div>
      </main>
    </Layout>
  );
}
