import fs from "node:fs/promises";
import path from "node:path";
import type { LoadContext, Plugin } from "@docusaurus/types";
import { createMDXLoaderItem } from "@docusaurus/mdx-loader";
import {
  addTrailingPathSeparator,
  aliasedSitePath,
  docuHash,
  escapePath,
  normalizeUrl,
  posixPath,
} from "@docusaurus/utils";
import remarkCjkSpacing from "../remark/remark-cjk-spacing";
import { loadWhisperCardWorkspace, type WhisperCardWorkspaceEntry } from "./gallery-workspace";
import type {
  WhisperListPageMetadata,
  WhispersIndexMetadata,
  WhispersPluginContent,
} from "./whispers-types";

export type {
  WhisperListPageMetadata,
  WhispersIndexMetadata,
  WhispersPluginContent,
  WhispersPageEntriesModule,
} from "./whispers-types";

const PLUGIN_NAME = "whispers-content-plugin";
const POSTS_PER_PAGE = 20;
const ROUTE_BASE_PATH = "pages/whispers";
const PAGE_BASE_PATH = "page";
/** Author shell at content root — not a whisper entry. Prefer `.mdx`. */
const INDEX_CANDIDATES = ["index.mdx", "index.md"] as const;

type PaginatedWhispers = {
  entries: WhisperCardWorkspaceEntry[];
  metadata: WhisperListPageMetadata;
};

function paginateWhispers({
  entries,
  basePageUrl,
  postsPerPage,
}: {
  entries: WhisperCardWorkspaceEntry[];
  basePageUrl: string;
  postsPerPage: number;
}): PaginatedWhispers[] {
  const totalCount = entries.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / postsPerPage));

  function permalink(pageIndex: number): string {
    return pageIndex > 0
      ? normalizeUrl([basePageUrl, PAGE_BASE_PATH, `${pageIndex + 1}`])
      : basePageUrl;
  }

  const pages: PaginatedWhispers[] = [];
  for (let pageIndex = 0; pageIndex < totalPages; pageIndex += 1) {
    pages.push({
      entries: entries.slice(pageIndex * postsPerPage, (pageIndex + 1) * postsPerPage),
      metadata: {
        permalink: permalink(pageIndex),
        page: pageIndex + 1,
        postsPerPage,
        totalPages,
        totalCount,
        previousPage: pageIndex !== 0 ? permalink(pageIndex - 1) : undefined,
        nextPage: pageIndex < totalPages - 1 ? permalink(pageIndex + 1) : undefined,
      },
    });
  }
  return pages;
}

/** Resolve author shell `index.mdx` / `index.md` at the whispers content root. */
async function resolveWhispersIndex(
  contentPath: string,
  siteDir: string,
): Promise<{ absolute: string; source: string } | null> {
  const found = await Promise.all(
    INDEX_CANDIDATES.map(async (name) => {
      const absolute = path.join(contentPath, name);
      try {
        await fs.access(absolute);
        return { absolute, source: aliasedSitePath(absolute, siteDir) };
      } catch {
        return null;
      }
    }),
  );
  // Prefer `.mdx` over `.md` (INDEX_CANDIDATES order).
  return found.find((entry) => entry !== null) ?? null;
}

/**
 * Build a CommonJS data module that exports page `entries` with optional
 * `body: require(<index>).default` so webpack compiles entry MDX.
 */
function whisperPageEntriesModuleSource(
  entries: readonly WhisperCardWorkspaceEntry[],
  contentPath: string,
  siteDir: string,
): string {
  const objects = entries.map((entry) => {
    const properties = [`date: ${JSON.stringify(entry.date)}`];
    if (entry.anchorId !== undefined) {
      properties.push(`anchorId: ${JSON.stringify(entry.anchorId)}`);
    }
    if (entry.bodySource !== undefined) {
      const absoluteIndex = path.resolve(contentPath, entry.bodySource.indexRelativePath);
      const requirePath = escapePath(aliasedSitePath(absoluteIndex, siteDir));
      properties.push(`body: require("${requirePath}").default`);
    }
    return `  {\n    ${properties.join(",\n    ")},\n  }`;
  });
  return `module.exports = [\n${objects.join(",\n")}\n];\n`;
}

export default async function whispersPlugin(
  context: LoadContext,
): Promise<Plugin<WhispersPluginContent>> {
  const {
    siteDir,
    siteConfig,
    generatedFilesDir,
    siteConfig: {
      baseUrl,
      markdown: { parseFrontMatter },
    },
  } = context;

  const contentPath = path.resolve(siteDir, "../contents/pages/whispers");
  const pluginDataDirRoot = path.join(generatedFilesDir, PLUGIN_NAME);
  const dataDir = path.join(pluginDataDirRoot, "default");
  const aliasedSource = (source: string) =>
    `@generated/${posixPath(path.relative(generatedFilesDir, source))}`;

  const contentDirs = [contentPath];

  const mdxLoaderItem = await createMDXLoaderItem({
    useCrossCompilerCache: siteConfig.future.faster.mdxCrossCompilerCache,
    // No remark-gallery here: pagination injects the current page's entries via modules.
    remarkPlugins: [remarkCjkSpacing],
    staticDirs: siteConfig.staticDirectories.map((dir) => path.resolve(siteDir, dir)),
    siteDir,
    isMDXPartial: () => false,
    metadataPath: (mdxPath) => {
      const aliasedPath = aliasedSitePath(mdxPath, siteDir);
      return path.join(dataDir, `${docuHash(aliasedPath)}.json`);
    },
    removeContentTitle: false,
    markdownConfig: siteConfig.markdown,
  });

  const mdxLoaderRule = {
    test: /\.mdx?$/i,
    include: contentDirs.map(addTrailingPathSeparator),
    use: [mdxLoaderItem],
  };

  return {
    name: PLUGIN_NAME,

    getPathsToWatch() {
      return [`${contentPath}/**/*`];
    },

    async loadContent() {
      const [entries, indexFile] = await Promise.all([
        loadWhisperCardWorkspace(contentPath, parseFrontMatter),
        resolveWhispersIndex(contentPath, siteDir),
      ]);
      return {
        entries,
        indexSource: indexFile?.source ?? null,
      };
    },

    async contentLoaded({ content, actions }) {
      const { createData, addRoute } = actions;
      const { entries, indexSource } = content;
      const basePageUrl = normalizeUrl([baseUrl, ROUTE_BASE_PATH]);

      if (!indexSource) {
        throw new Error(
          `Whispers author shell missing: expected ${INDEX_CANDIDATES.join(" or ")} under ${contentPath}`,
        );
      }

      const indexMetadata: WhispersIndexMetadata = { source: indexSource };
      await createData(`${docuHash(indexSource)}.json`, indexMetadata);

      // MDX loader exports `metadata` from these files when compiling entry bodies.
      await Promise.all(
        entries.map(async (entry) => {
          if (entry.bodySource === undefined) {
            return;
          }
          const absoluteIndex = path.resolve(contentPath, entry.bodySource.indexRelativePath);
          const aliasedIndex = aliasedSitePath(absoluteIndex, siteDir);
          await createData(`${docuHash(aliasedIndex)}.json`, {
            source: aliasedIndex,
          });
        }),
      );

      const pages = paginateWhispers({
        entries,
        basePageUrl,
        postsPerPage: POSTS_PER_PAGE,
      });

      for (const page of pages) {
        const entriesModulePath = await createData(
          `whispers-page-${page.metadata.page}-entries.js`,
          whisperPageEntriesModuleSource(page.entries, contentPath, siteDir),
        );

        addRoute({
          path: page.metadata.permalink,
          component: "@site/src/components/WhispersListPage/index.tsx",
          exact: true,
          modules: {
            content: indexSource,
            entries: aliasedSource(entriesModulePath),
          },
          props: {
            metadata: page.metadata,
          },
        });
      }
    },

    configureWebpack(config) {
      // Content lives under docs `pages/`; docs MDX rule includes that tree.
      // Carve whispers out so only this plugin's loader compiles the shell
      // (double MDX compile → "Unexpected FunctionDeclaration").
      const whispersInclude = addTrailingPathSeparator(contentPath);
      for (const rule of config.module?.rules ?? []) {
        if (!rule || typeof rule !== "object" || !("test" in rule)) {
          continue;
        }
        const test = rule.test;
        const isMdxTest = test instanceof RegExp && test.toString().toLowerCase().includes("mdx");
        if (!isMdxTest) {
          continue;
        }
        const include = "include" in rule ? rule.include : undefined;
        const includeList = Array.isArray(include) ? include : include ? [include] : [];
        const coversWhispers = includeList.some(
          (entry) =>
            typeof entry === "string" &&
            (whispersInclude.startsWith(addTrailingPathSeparator(entry)) ||
              entry === contentPath ||
              entry === whispersInclude),
        );
        if (!coversWhispers) {
          continue;
        }
        const existingExclude = "exclude" in rule ? rule.exclude : undefined;
        if (Array.isArray(existingExclude)) {
          rule.exclude = [...existingExclude, contentPath, whispersInclude];
        } else if (existingExclude !== undefined) {
          rule.exclude = [existingExclude, contentPath, whispersInclude];
        } else {
          rule.exclude = [contentPath, whispersInclude];
        }
      }

      return {
        resolve: {
          alias: {
            [`~${PLUGIN_NAME}`]: pluginDataDirRoot,
          },
        },
        module: {
          rules: [mdxLoaderRule],
        },
      };
    },
  };
}
