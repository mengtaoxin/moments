import path from "node:path";
import type { ParseFrontMatter } from "@docusaurus/types";
import { readRasterImageSize } from "../images/raster-size.ts";
import type {
  GalleryMdxBodySource,
  WhisperCardWorkspaceEntry,
} from "../plugins/gallery-workspace.ts";
import { resolveAboutRef } from "./registry.ts";
import type { AboutResolveContext, AboutResolvedLink, AboutWhisperTarget } from "./types.ts";

/**
 * Phase-2 whisper entry. `about` is resolved; raw `aboutRefs` are not copied.
 * Callers must pass entries already sorted by date descending, as the
 * phase-1 workspace loader returns them.
 */
export type WhisperCardResolvedEntry = {
  date: string;
  anchorId?: string;
  indexRelativePath: string;
  bodySource?: GalleryMdxBodySource;
  about?: readonly AboutResolvedLink[];
};

export type ResolveWhisperAboutOptions = {
  contentsRoot: string;
  parseFrontMatter: ParseFrontMatter;
  siteSpecsPath?: string;
  packagesRoot?: string;
};

/** Whisper workspace is `contents/pages/whispers`. */
export function contentsRootForWhisperWorkspace(workspacePath: string): string {
  return path.resolve(workspacePath, "..", "..");
}

function whisperTargetFromEntry(entry: WhisperCardWorkspaceEntry): AboutWhisperTarget {
  const [year, stamp] = entry.indexRelativePath.split("/");
  if (year === undefined || stamp === undefined || year === "" || stamp === "") {
    throw new Error(
      `WhisperCard ${entry.indexRelativePath}: cannot read year and stamp from the index path.`,
    );
  }
  return {
    date: entry.date,
    year,
    stamp,
    indexPath: entry.indexRelativePath,
  };
}

function phase2Entry(entry: WhisperCardWorkspaceEntry): WhisperCardResolvedEntry {
  const resolved: WhisperCardResolvedEntry = {
    date: entry.date,
    indexRelativePath: entry.indexRelativePath,
  };
  if (entry.anchorId !== undefined) {
    resolved.anchorId = entry.anchorId;
  }
  if (entry.bodySource !== undefined) {
    resolved.bodySource = entry.bodySource;
  }
  return resolved;
}

function resolveContext(
  entry: WhisperCardWorkspaceEntry,
  whispers: readonly AboutWhisperTarget[],
  options: ResolveWhisperAboutOptions,
): AboutResolveContext {
  const ctx: AboutResolveContext = {
    contentsRoot: options.contentsRoot,
    whisperIndexPath: entry.indexRelativePath,
    parseFrontMatter: options.parseFrontMatter,
    whispers,
  };
  if (options.siteSpecsPath !== undefined) {
    ctx.siteSpecsPath = options.siteSpecsPath;
  }
  if (options.packagesRoot !== undefined) {
    ctx.packagesRoot = options.packagesRoot;
  }
  return ctx;
}

async function withImageSize(link: AboutResolvedLink): Promise<AboutResolvedLink> {
  if (link.imageAbsolutePath === undefined) {
    return link;
  }
  const { width, height } = await readRasterImageSize(link.imageAbsolutePath);
  return {
    ...link,
    imageWidth: width,
    imageHeight: height,
  };
}

/**
 * Resolve each entry's `aboutRefs` after the workspace has loaded.
 * The target list is built first, so resolving one entry does not read another
 * entry's `about` or load the workspace again.
 * When a target has an image, intrinsic width/height are attached here.
 */
export async function resolveWhisperCardAbout(
  entries: readonly WhisperCardWorkspaceEntry[],
  options: ResolveWhisperAboutOptions,
): Promise<WhisperCardResolvedEntry[]> {
  const whispers = entries.map(whisperTargetFromEntry);
  return Promise.all(
    entries.map(async (entry) => {
      const resolved = phase2Entry(entry);
      if (entry.aboutRefs === undefined) {
        return resolved;
      }
      const ctx = resolveContext(entry, whispers, options);
      const links = await Promise.all(entry.aboutRefs.map((ref) => resolveAboutRef(ref, ctx)));
      resolved.about = await Promise.all(links.map(withImageSize));
      return resolved;
    }),
  );
}
