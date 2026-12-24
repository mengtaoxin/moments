import fs from "node:fs";
import path from "node:path";
import type { LoadContext, Plugin } from "@docusaurus/types";
import { createMDXLoaderItem } from "@docusaurus/mdx-loader";
import { loadSiteSpecs, resolveHomePagePath } from "@moments/site-specs";
import remarkCjkSpacing from "../remark/remark-cjk-spacing";
import remarkGallery from "../remark/remark-gallery";

const PLUGIN_NAME = "homepage-mdx";
/** Webpack / TS import alias for the site-specs home-page MDX file. */
export const HOME_PAGE_MODULE_ID = "@moments/home-page";

/**
 * Serves the homepage MDX path from `@moments/site-specs` (`home-page`)
 * via a stable module alias for `src/pages/index.tsx`.
 */
export default async function homepagePlugin(context: LoadContext): Promise<Plugin> {
  const { siteDir, siteConfig, generatedFilesDir } = context;
  const siteSpecs = loadSiteSpecs();
  const homePageFile = resolveHomePagePath(siteSpecs.homePage);

  if (!fs.existsSync(homePageFile)) {
    throw new Error(
      `site-specs.yml home-page file not found: ${siteSpecs.homePage} (resolved ${homePageFile})`,
    );
  }

  const pluginDataDirRoot = path.join(generatedFilesDir, PLUGIN_NAME);
  const dataDir = path.join(pluginDataDirRoot, "default");

  const mdxLoaderItem = await createMDXLoaderItem({
    useCrossCompilerCache: siteConfig.future.faster.mdxCrossCompilerCache,
    remarkPlugins: [remarkCjkSpacing, remarkGallery],
    staticDirs: siteConfig.staticDirectories.map((dir) => path.resolve(siteDir, dir)),
    siteDir,
    isMDXPartial: () => true,
    metadataPath: () => path.join(dataDir, "home-page.json"),
    removeContentTitle: false,
    markdownConfig: siteConfig.markdown,
  });

  return {
    name: PLUGIN_NAME,

    getPathsToWatch() {
      const whispersPath = path.resolve(path.dirname(homePageFile), "pages/whispers");
      return [homePageFile, `${whispersPath}/**/*`];
    },

    configureWebpack() {
      return {
        resolve: {
          alias: {
            [HOME_PAGE_MODULE_ID]: homePageFile,
          },
        },
        module: {
          rules: [
            {
              test: /\.mdx?$/i,
              // Only this file — do not include all of packages/contents (blogs/pages/whispers).
              include: [homePageFile],
              use: [mdxLoaderItem],
            },
          ],
        },
      };
    },
  };
}
