import { themes as prismThemes } from "prism-react-renderer";
import type { Config } from "@docusaurus/types";
import type * as Preset from "@docusaurus/preset-classic";
import { GlobExcludeDefault } from "@docusaurus/utils";
import { loadSiteSpecs, type SiteHeaderItem } from "@moments/site-specs";
import remarkCjkSpacing from "./src/remark/remark-cjk-spacing";
import remarkImageGallery from "./src/remark/remark-image-gallery";

const baseUrl = "/moments/";
const siteSpecs = loadSiteSpecs();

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
const config: Config = {
  title: siteSpecs.title,
  tagline: "Notes, pages, and images",
  favicon: "img/favicon.ico",
  headTags: [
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
          // Exclude Image Gallery Workspace entry folders so `{ts}/index.md`
          // under pages/image-gallery/ are not docs routes (keep index.mdx).
          exclude: [...GlobExcludeDefault, "image-gallery/*/**"],
          remarkPlugins: [remarkCjkSpacing, remarkImageGallery],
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
    "./src/plugins/whispers.ts",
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
