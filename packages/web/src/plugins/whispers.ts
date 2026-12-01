import fs from "node:fs/promises";
import path from "node:path";
import type { LoadContext, Plugin } from "@docusaurus/types";
import { createMDXLoaderItem } from "@docusaurus/mdx-loader";
import {
  Globby,
  addTrailingPathSeparator,
  aliasedSitePath,
  docuHash,
  normalizeUrl,
  parseMarkdownFile,
  posixPath,
} from "@docusaurus/utils";
import remarkCjkSpacing from "../remark/remark-cjk-spacing";
import type {
  WhisperContent,
  WhisperListPageMetadata,
  WhispersIndexMetadata,
  WhispersPluginContent,
} from "./whispers-types";

export type {
  WhisperContent,
  WhisperListPageMetadata,
  WhisperMetadata,
  WhispersIndexMetadata,
  WhispersPluginContent,
} from "./whispers-types";

const PLUGIN_NAME = "whispers-content-plugin";
const POSTS_PER_PAGE = 20;
const ROUTE_BASE_PATH = "whispers";
const PAGE_BASE_PATH = "page";
/** Author shell at content root — not a whisper entry. Prefer `.mdx`. */
const INDEX_CANDIDATES = ["index.mdx", "index.md"] as const;

/** Front matter `date` must be exactly this shape (local wall time, no timezone). */
const DATE_FRONT_MATTER_RE = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/;
/** Relative path: `{year}/{YYYYMMDD-hhmmss}/index.md(x)`. */
const WHISPER_PATH_RE = /^(?<year>\d{4})\/(?<timestamp>\d{8}-\d{6})\/index\.mdx?$/;

type PaginatedWhispers = {
  items: string[];
  metadata: WhisperListPageMetadata;
};

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function formatWallDate(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
): string {
  return `${year}-${pad2(month)}-${pad2(day)} ${pad2(hour)}:${pad2(minute)}:${pad2(second)}`;
}

function folderNameFromParts(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
): string {
  return `${year}${pad2(month)}${pad2(day)}-${pad2(hour)}${pad2(minute)}${pad2(second)}`;
}

function parseDateFrontMatter(
  raw: unknown,
  filePath: string,
): {
  date: string;
  dateMs: number;
  year: number;
  folderName: string;
} {
  // Unquoted YAML timestamps become Date (UTC of the wall-clock fields).
  // Quoted values stay strings and must match YYYY-MM-DD HH:mm:ss.
  let year: number;
  let month: number;
  let day: number;
  let hour: number;
  let minute: number;
  let second: number;

  if (raw instanceof Date) {
    if (Number.isNaN(raw.getTime())) {
      throw new Error(`Whisper ${filePath}: front matter "date" is an invalid Date.`);
    }
    year = raw.getUTCFullYear();
    month = raw.getUTCMonth() + 1;
    day = raw.getUTCDate();
    hour = raw.getUTCHours();
    minute = raw.getUTCMinutes();
    second = raw.getUTCSeconds();
  } else if (typeof raw === "string") {
    const match = DATE_FRONT_MATTER_RE.exec(raw);
    if (!match) {
      throw new Error(
        `Whisper ${filePath}: front matter "date" must match YYYY-MM-DD HH:mm:ss ` +
          `(got ${JSON.stringify(raw)}).`,
      );
    }
    year = Number(match[1]);
    month = Number(match[2]);
    day = Number(match[3]);
    hour = Number(match[4]);
    minute = Number(match[5]);
    second = Number(match[6]);
  } else {
    throw new Error(
      `Whisper ${filePath}: front matter "date" is required ` +
        `(YYYY-MM-DD HH:mm:ss string or YAML timestamp).`,
    );
  }

  // Parse as UTC of the wall-clock fields so sorting is stable across TZ.
  const dateMs = Date.UTC(year, month - 1, day, hour, minute, second);
  const check = new Date(dateMs);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day ||
    check.getUTCHours() !== hour ||
    check.getUTCMinutes() !== minute ||
    check.getUTCSeconds() !== second
  ) {
    throw new Error(`Whisper ${filePath}: front matter "date" is not a valid calendar datetime.`);
  }
  return {
    date: formatWallDate(year, month, day, hour, minute, second),
    dateMs,
    year,
    folderName: folderNameFromParts(year, month, day, hour, minute, second),
  };
}

function paginateWhispers({
  whispers,
  basePageUrl,
  postsPerPage,
}: {
  whispers: WhisperContent[];
  basePageUrl: string;
  postsPerPage: number;
}): PaginatedWhispers[] {
  const totalCount = whispers.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / postsPerPage));

  function permalink(pageIndex: number): string {
    return pageIndex > 0
      ? normalizeUrl([basePageUrl, PAGE_BASE_PATH, `${pageIndex + 1}`])
      : basePageUrl;
  }

  const pages: PaginatedWhispers[] = [];
  for (let pageIndex = 0; pageIndex < totalPages; pageIndex += 1) {
    pages.push({
      items: whispers
        .slice(pageIndex * postsPerPage, (pageIndex + 1) * postsPerPage)
        .map((item) => item.id),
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

async function loadWhispers(
  contentPath: string,
  siteDir: string,
  parseFrontMatter: LoadContext["siteConfig"]["markdown"]["parseFrontMatter"],
): Promise<WhisperContent[]> {
  const exists = await fs
    .access(contentPath)
    .then(() => true)
    .catch(() => false);
  if (!exists) {
    return [];
  }

  const files = await Globby(["**/index.md", "**/index.mdx"], {
    cwd: contentPath,
    // Root index is the author shell page, not a whisper entry.
    ignore: ["index.md", "index.mdx", "**/_*/**", "**/node_modules/**"],
  });

  const whispers = await Promise.all(
    files.map(async (relativePosix) => {
      const relative = posixPath(relativePosix);
      const absolute = path.join(contentPath, relative);
      const pathMatch = WHISPER_PATH_RE.exec(relative);
      if (!pathMatch?.groups) {
        throw new Error(
          `Whisper file path must be {year}/{YYYYMMDD-hhmmss}/index.md(x); got ${relative}`,
        );
      }
      const { year: yearDir, timestamp } = pathMatch.groups;

      const fileContent = await fs.readFile(absolute, "utf8");
      const { frontMatter } = await parseMarkdownFile({
        filePath: absolute,
        fileContent,
        parseFrontMatter,
        removeContentTitle: false,
      });

      const {
        date,
        dateMs,
        year: dateYear,
        folderName: expectedFolder,
      } = parseDateFrontMatter(frontMatter.date, relative);

      // Year-dir vs date year: fail the build (hard content-layout contract).
      if (Number(yearDir) !== dateYear) {
        throw new Error(
          `Whisper ${relative}: directory year ${yearDir} does not match date year ${dateYear}.`,
        );
      }

      if (timestamp !== expectedFolder) {
        throw new Error(
          `Whisper ${relative}: folder name must match front matter date ` +
            `(expected "${expectedFolder}" for date "${date}").`,
        );
      }

      const source = aliasedSitePath(absolute, siteDir);
      return {
        id: timestamp,
        metadata: {
          date,
          dateMs,
          timestamp,
          year: yearDir,
          source,
          anchorId: timestamp,
        },
      } satisfies WhisperContent;
    }),
  );

  whispers.sort((a, b) => b.metadata.dateMs - a.metadata.dateMs);
  return whispers;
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

  const contentPath = path.resolve(siteDir, "../contents/whispers");
  const pluginDataDirRoot = path.join(generatedFilesDir, PLUGIN_NAME);
  const dataDir = path.join(pluginDataDirRoot, "default");

  const contentDirs = [contentPath];

  const mdxLoaderItem = await createMDXLoaderItem({
    useCrossCompilerCache: siteConfig.future.faster.mdxCrossCompilerCache,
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
      return [`${contentPath}/**/index.md`, `${contentPath}/**/index.mdx`];
    },

    async loadContent() {
      const [whispers, indexFile] = await Promise.all([
        loadWhispers(contentPath, siteDir, parseFrontMatter),
        resolveWhispersIndex(contentPath, siteDir),
      ]);
      return {
        whispers,
        indexSource: indexFile?.source ?? null,
      };
    },

    async contentLoaded({ content, actions }) {
      const { createData, addRoute } = actions;
      const { whispers, indexSource } = content;
      const basePageUrl = normalizeUrl([baseUrl, ROUTE_BASE_PATH]);

      if (!indexSource) {
        throw new Error(
          `Whispers author shell missing: expected ${INDEX_CANDIDATES.join(" or ")} under ${contentPath}`,
        );
      }

      const indexMetadata: WhispersIndexMetadata = { source: indexSource };

      await Promise.all([
        createData(`${docuHash(indexSource)}.json`, indexMetadata),
        ...whispers.map(async (whisper) => {
          await createData(`${docuHash(whisper.metadata.source)}.json`, whisper.metadata);
        }),
      ]);

      const byId = new Map(whispers.map((w) => [w.id, w]));
      const pages = paginateWhispers({
        whispers,
        basePageUrl,
        postsPerPage: POSTS_PER_PAGE,
      });

      for (const page of pages) {
        addRoute({
          path: page.metadata.permalink,
          component: "@site/src/components/WhispersListPage/index.tsx",
          exact: true,
          modules: {
            content: indexSource,
            items: page.items.map((id) => {
              const whisper = byId.get(id);
              if (!whisper) {
                throw new Error(`Unexpected missing whisper id=${id}`);
              }
              return {
                content: {
                  __import: true as const,
                  path: whisper.metadata.source,
                },
              };
            }),
          },
          props: {
            metadata: page.metadata,
          },
        });
      }
    },

    configureWebpack() {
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
