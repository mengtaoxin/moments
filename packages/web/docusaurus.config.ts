import { themes as prismThemes } from "prism-react-renderer";
import type { Config } from "@docusaurus/types";
import type * as Preset from "@docusaurus/preset-classic";
import { GlobExcludeDefault } from "@docusaurus/utils";
import { docsWorkspaceExclude } from "./src/docs-exclude";
import {
  googleFontsFileOrigin,
  googleFontsStylesheetHref,
  googleFontsStylesheetOrigin,
  loadSiteSpecs,
  type SiteHeaderItem,
} from "@moments/site-specs";
import remarkCjkSpacing from "./src/remark/remark-cjk-spacing";
import remarkGallery from "./src/remark/remark-gallery";

// Docusaurus 3.10.2 still enables Rspack persistent cache through
// `experiments.cache` unless this env var is set, even when
// `future.faster.rspackPersistentCache` is false. Rspack 1.7.12 panics the
// Node process on an inconsistent cache instead of rebuilding.
process.env.DOCUSAURUS_NO_PERSISTENT_CACHE = "1";

// Local start/build/serve/e2e use "/". GitHub Pages deploy sets BASE_URL=/moments/.
const baseUrl = process.env.BASE_URL ?? "/";
const siteSpecs = loadSiteSpecs();
const googleFontsHref = googleFontsStylesheetHref(siteSpecs.typography.webFonts);

function navbarItemFromHeader(item: SiteHeaderItem): {
  label: string;
  position: SiteHeaderItem["position"];
  href?: string;
  to?: string;
} {
  const { label, position, url } = item;
  if (url.startsWith("http://") || url.startsWith("https://")) {
    return { label, position, href: url };
  }
  return { label, position, to: url };
}

// Favicon / head / OG image paths are produced by `npm run generate-site-icons`
// from `@moments/site-specs` icon.png into static/img/ (hash-cached under .cache/).
// Typography CSS is produced by `npm run generate-typography-css` from
// `loadSiteSpecs().typography` into src/css/generated-typography.css.
// The Google Fonts stylesheet URL comes from the same typography tokens.
const config: Config = {
  title: siteSpecs.title,
  tagline: "Notes, pages, and images",
  favicon: "img/favicon.ico",
  headTags: [
    {
      tagName: "link",
      attributes: {
        rel: "preconnect",
        href: googleFontsStylesheetOrigin,
      },
    },
    {
      tagName: "link",
      attributes: {
        rel: "preconnect",
        href: googleFontsFileOrigin,
        crossorigin: "anonymous",
      },
    },
    {
      tagName: "link",
      attributes: {
        rel: "stylesheet",
        href: googleFontsHref,
      },
    },
    {
      tagName: "link",
      attributes: {
        rel: "icon",
        type: "image/png",
        sizes: "16x16",
        href: `${baseUrl}img/favicon-16x16.png`,
      },
    },
    {
      tagName: "link",
      attributes: {
        rel: "icon",
        type: "image/png",
        sizes: "32x32",
        href: `${baseUrl}img/favicon-32x32.png`,
      },
    },
    {
      tagName: "link",
      attributes: {
        rel: "apple-touch-icon",
        sizes: "180x180",
        href: `${baseUrl}img/apple-touch-icon.png`,
      },
    },
  ],

  future: {
    v4: true,
    faster: {
      rspackPersistentCache: false,
    },
  },

  url: "https://mengtaoxin.github.io",
  baseUrl,

  organizationName: "mengtaoxin",
  projectName: "moments",

  onBrokenLinks: "throw",

  i18n: {
    defaultLocale: "en",
    locales: ["en"],
  },

  presets: [
    [
      "classic",
      {
        docs: {
          path: "../contents/pages",
          routeBasePath: "pages",
          sidebarPath: "./sidebars.ts",
          // Entry folders and whispers are not docs routes (keep each collection
          // index.mdx). The pattern list is shared with the docs about kind.
          exclude: [...GlobExcludeDefault, ...docsWorkspaceExclude],
          remarkPlugins: [remarkCjkSpacing, remarkGallery],
        },
        blog: {
          path: "../contents/blogs",
          blogSidebarCount: 0,
          postsPerPage: 10,
          onUntruncatedBlogPosts: "ignore",
          showReadingTime: true,
          feedOptions: {
            type: ["rss", "atom"],
            xslt: true,
            title: "Blogs by mengtaoxin",
          },
          onInlineTags: "warn",
          onInlineAuthors: "warn",
          remarkPlugins: [remarkCjkSpacing],
        },
        theme: {
          customCss: ["./src/css/generated-typography.css", "./src/css/custom.css"],
        },
      } satisfies Preset.Options,
    ],
  ],

  plugins: [
    "./src/plugins/homepage.ts",
    "./src/plugins/shared-alias.ts",
    "./src/plugins/host-infos.ts",
    "./src/plugins/whispers.ts",
    // After content plugins so their MDX rules are already on the webpack config.
    "./src/plugins/mdx-partial-front-matter.ts",
  ],

  themeConfig: {
    image: "img/icon-512.png",
    colorMode: {
      defaultMode: "light",
      respectPrefersColorScheme: true,
    },
    navbar: {
      title: siteSpecs.title,
      items: siteSpecs.header.map(navbarItemFromHeader),
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
