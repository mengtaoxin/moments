import path from "node:path";
import { loadImageCardEntryFile } from "../../plugins/gallery-workspace.ts";
import { aboutRefError, asAboutRefError, requireAboutEntryDirectory } from "../errors.ts";
import type { AboutKind, AboutResolveContext, AboutResolvedLink } from "../types.ts";

/** Stamp folder `{YYYYMMDD-hhmmss}`. Same character rule as gallery workspace stamp folders. */
const STAMP_RE = /^\d{8}-\d{6}$/;
const PREFIX = "image-gallery/";

function stampFromRef(ref: string): string | undefined {
  if (!ref.startsWith(PREFIX)) {
    return undefined;
  }
  const stamp = ref.slice(PREFIX.length);
  if (!STAMP_RE.test(stamp)) {
    return undefined;
  }
  return stamp;
}

async function resolveImageGallery(
  ref: string,
  ctx: AboutResolveContext,
): Promise<AboutResolvedLink> {
  const stamp = stampFromRef(ref);
  if (stamp === undefined) {
    throw aboutRefError(ctx.whisperIndexPath, ref, "not an image-gallery id.");
  }

  const workspace = path.join(ctx.contentsRoot, "pages", "image-gallery");
  await requireAboutEntryDirectory(path.join(workspace, stamp), ctx.whisperIndexPath, ref);

  try {
    const loaded = await loadImageCardEntryFile(workspace, stamp, ctx.parseFrontMatter);
    return {
      label: loaded.title,
      href: `/pages/image-gallery#${loaded.stamp}`,
      imageAbsolutePath: loaded.imageAbsolutePath,
    };
  } catch (error) {
    throw asAboutRefError(ctx.whisperIndexPath, ref, error);
  }
}

export const imageGalleryKind = {
  match(ref: string): boolean {
    return stampFromRef(ref) !== undefined;
  },
  resolve: resolveImageGallery,
} satisfies AboutKind;
