import fs from "node:fs/promises";
import path from "node:path";
import { parseBlogFileName } from "@docusaurus/plugin-content-blog/lib/blogUtils.js";
import { normalizeUrl, parseMarkdownFile } from "@docusaurus/utils";
import { aboutRefError, asAboutRefError } from "../errors.ts";
import type { AboutKind, AboutResolveContext, AboutResolvedLink } from "../types.ts";

/** Year folder plus one kebab directory. Same slug characters as gallery folders. */
const YEAR_RE = /^\d{4}$/;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PREFIX = "blog/";
const INDEX_NAMES = ["index.md", "index.mdx"] as const;

function blogIdFromRef(ref: string): { year: string; slug: string } | undefined {
  if (!ref.startsWith(PREFIX)) {
    return undefined;
  }
  const parts = ref.slice(PREFIX.length).split("/");
  if (parts.length !== 2) {
    return undefined;
  }
  const year = parts[0];
  const slug = parts[1];
  if (year === undefined || slug === undefined) {
    return undefined;
  }
  if (!YEAR_RE.test(year) || !SLUG_RE.test(slug)) {
    return undefined;
  }
  return { year, slug };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

async function isFile(filePath: string): Promise<boolean> {
  try {
    const stat = await fs.stat(filePath);
    return stat.isFile();
  } catch {
    return false;
  }
}

async function resolveBlog(ref: string, ctx: AboutResolveContext): Promise<AboutResolvedLink> {
  const id = blogIdFromRef(ref);
  if (id === undefined) {
    throw aboutRefError(ctx.whisperIndexPath, ref, "not a blog id.");
  }

  const entryDir = path.join(ctx.contentsRoot, "blogs", id.year, id.slug);
  const found = (
    await Promise.all(
      INDEX_NAMES.map(async (indexName) =>
        (await isFile(path.join(entryDir, indexName))) ? indexName : undefined,
      ),
    )
  ).filter((indexName) => indexName !== undefined);
  const indexName = found[0];
  if (found.length !== 1 || indexName === undefined) {
    const detail =
      found.length === 0
        ? `blog post not found at ${entryDir}.`
        : "more than one blog index matches this id.";
    throw aboutRefError(ctx.whisperIndexPath, ref, detail);
  }

  const filePath = path.join(entryDir, indexName);
  const blogSourceRelative = `${id.year}/${id.slug}/${indexName}`;

  try {
    const fileContent = await fs.readFile(filePath, "utf8");
    const parsedFile = await parseMarkdownFile({
      filePath,
      fileContent,
      parseFrontMatter: ctx.parseFrontMatter,
    });
    if (!isRecord(parsedFile.frontMatter)) {
      throw aboutRefError(ctx.whisperIndexPath, ref, "blog post front matter must be a mapping.");
    }

    const title = nonEmptyString(parsedFile.frontMatter.title);
    if (title === undefined) {
      throw aboutRefError(ctx.whisperIndexPath, ref, "blog post title is missing.");
    }

    const parsedName = parseBlogFileName(blogSourceRelative);
    const slugOverride = nonEmptyString(parsedFile.frontMatter.slug);
    const blogSlug = slugOverride ?? parsedName.slug;
    return {
      label: title,
      href: normalizeUrl(["/blog", blogSlug]),
    };
  } catch (error) {
    throw asAboutRefError(ctx.whisperIndexPath, ref, error);
  }
}

export const blogKind = {
  match(ref: string): boolean {
    return blogIdFromRef(ref) !== undefined;
  },
  resolve: resolveBlog,
} satisfies AboutKind;
