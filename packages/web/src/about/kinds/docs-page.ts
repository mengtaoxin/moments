import { createRequire } from "node:module";
import fs from "node:fs/promises";
import path from "node:path";
import { DefaultNumberPrefixParser } from "@docusaurus/plugin-content-docs/lib/numberPrefix.js";
import type getSlugFunction from "@docusaurus/plugin-content-docs/lib/slug.js";
import {
  createMatcher,
  GlobExcludeDefault,
  normalizeUrl,
  parseMarkdownFile,
} from "@docusaurus/utils";
import { docsWorkspaceExclude } from "../../docs-exclude.ts";
import { aboutRefError, asAboutRefError } from "../errors.ts";
import type { AboutKind, AboutResolveContext, AboutResolvedLink } from "../types.ts";

const PREFIX = "pages/";
const DOCS_ROUTE_BASE = "/pages";
const DOC_EXTENSIONS = [".md", ".mdx"] as const;

const isDocsExcluded = createMatcher([...GlobExcludeDefault, ...docsWorkspaceExclude]);

type GetSlug = typeof getSlugFunction;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function loadGetSlug(loaded: unknown): (params: Parameters<GetSlug>[0]) => string {
  const exported =
    typeof loaded === "function"
      ? loaded
      : isRecord(loaded) && typeof loaded.default === "function"
        ? loaded.default
        : undefined;
  if (typeof exported !== "function") {
    throw new Error("Could not load Docusaurus getSlug.");
  }
  return (params) => {
    const slug: unknown = Reflect.apply(exported, undefined, [params]);
    if (typeof slug !== "string") {
      throw new Error("Docusaurus getSlug did not return a string.");
    }
    return slug;
  };
}

const require = createRequire(import.meta.url);
const loadedSlug: unknown = require("@docusaurus/plugin-content-docs/lib/slug.js");
const getSlug = loadGetSlug(loadedSlug);

function nonEmptyString(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

/** Author id: source path under `pages/` with the extension removed and a trailing `/index` folded. */
function docIdFromRef(ref: string): string | undefined {
  if (!ref.startsWith(PREFIX)) {
    return undefined;
  }
  const docId = ref.slice(PREFIX.length);
  if (docId === "" || docId.startsWith("/") || docId.endsWith("/")) {
    return undefined;
  }
  const segments = docId.split("/");
  if (segments.some((segment) => segment === "" || segment === "." || segment === "..")) {
    return undefined;
  }
  return docId;
}

function foldedDocId(source: string): string {
  const withoutExt = source.replace(/\.mdx?$/, "");
  if (withoutExt.endsWith("/index")) {
    return withoutExt.slice(0, -"/index".length);
  }
  return withoutExt;
}

function candidateSources(docId: string): string[] {
  return DOC_EXTENSIONS.flatMap((extension) => [
    `${docId}${extension}`,
    `${docId}/index${extension}`,
  ]);
}

async function isFile(filePath: string): Promise<boolean> {
  try {
    const stat = await fs.stat(filePath);
    return stat.isFile();
  } catch {
    return false;
  }
}

function unpublishedDocsDetail(
  docId: string,
  presentCount: number,
  publishedCount: number,
): string {
  if (publishedCount > 1) {
    return "more than one docs page matches this id.";
  }
  if (presentCount > 0) {
    return "docs page is excluded from the docs plugin.";
  }
  return `docs page not found for ${JSON.stringify(docId)}.`;
}

/**
 * `getSlug` leaves a trailing slash on category indexes and on `slug: /`.
 * `normalizeUrl` keeps it (`/pages/`, `/pages/writing-drafts/`).
 * About hrefs drop that slash so `slug: /` is `/pages`.
 */
function docsHref(docSlug: string): string {
  const href = normalizeUrl([DOCS_ROUTE_BASE, docSlug]);
  if (href.length > 1 && href.endsWith("/")) {
    return href.slice(0, -1);
  }
  return href;
}

async function resolveDocsPage(ref: string, ctx: AboutResolveContext): Promise<AboutResolvedLink> {
  const docId = docIdFromRef(ref);
  if (docId === undefined) {
    throw aboutRefError(ctx.whisperIndexPath, ref, "not a docs page id.");
  }

  const pagesRoot = path.join(ctx.contentsRoot, "pages");
  const present = (
    await Promise.all(
      candidateSources(docId).map(async (source) => {
        if (foldedDocId(source) !== docId) {
          return undefined;
        }
        const absolute = path.join(pagesRoot, ...source.split("/"));
        if (!(await isFile(absolute))) {
          return undefined;
        }
        return { source, excluded: isDocsExcluded(source) };
      }),
    )
  ).filter((item) => item !== undefined);

  const published = present.filter((item) => !item.excluded);
  const chosen = published[0];
  if (published.length !== 1 || chosen === undefined) {
    throw aboutRefError(
      ctx.whisperIndexPath,
      ref,
      unpublishedDocsDetail(docId, present.length, published.length),
    );
  }

  const filePath = path.join(pagesRoot, ...chosen.source.split("/"));
  try {
    const fileContent = await fs.readFile(filePath, "utf8");
    const parsedFile = await parseMarkdownFile({
      filePath,
      fileContent,
      parseFrontMatter: ctx.parseFrontMatter,
    });
    if (!isRecord(parsedFile.frontMatter)) {
      throw aboutRefError(ctx.whisperIndexPath, ref, "docs page front matter must be a mapping.");
    }

    const frontMatter = parsedFile.frontMatter;
    const sourceDirName = path.posix.dirname(chosen.source);
    const fileName = path.posix.basename(chosen.source, path.posix.extname(chosen.source));
    const { filename: unprefixedFileName } = DefaultNumberPrefixParser(fileName);
    const baseID = nonEmptyString(frontMatter.id) ?? unprefixedFileName;
    if (baseID.includes("/")) {
      throw aboutRefError(
        ctx.whisperIndexPath,
        ref,
        `document id ${JSON.stringify(baseID)} cannot include a slash.`,
      );
    }

    const docSlug = getSlug({
      baseID,
      source: chosen.source,
      sourceDirName,
      frontMatterSlug: nonEmptyString(frontMatter.slug),
      stripDirNumberPrefixes: frontMatter.parse_number_prefixes !== false,
      numberPrefixParser: DefaultNumberPrefixParser,
    });

    const titleFromFrontMatter = nonEmptyString(frontMatter.title);
    const contentTitle = parsedFile.contentTitle?.trim();
    const label = titleFromFrontMatter ?? (contentTitle === "" ? undefined : contentTitle);
    if (label === undefined || label === "") {
      throw aboutRefError(ctx.whisperIndexPath, ref, "docs page title is missing.");
    }

    return { label, href: docsHref(docSlug) };
  } catch (error) {
    throw asAboutRefError(ctx.whisperIndexPath, ref, error);
  }
}

export const docsPageKind = {
  match(ref: string): boolean {
    return docIdFromRef(ref) !== undefined;
  },
  resolve: resolveDocsPage,
} satisfies AboutKind;
