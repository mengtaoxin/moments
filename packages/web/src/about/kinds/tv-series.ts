import path from "node:path";
import { loadCoverLinkEntry } from "../../plugins/gallery-workspace.ts";
import { aboutRefError, asAboutRefError, requireAboutEntryDirectory } from "../errors.ts";
import type { AboutKind, AboutResolveContext, AboutResolvedLink } from "../types.ts";

/** Lowercase kebab segment. Same character rule as gallery workspace slug folders. */
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PREFIX = "tv-series/";

function slugFromRef(ref: string): string | undefined {
  if (!ref.startsWith(PREFIX)) {
    return undefined;
  }
  const slug = ref.slice(PREFIX.length);
  if (!SLUG_RE.test(slug)) {
    return undefined;
  }
  return slug;
}

async function resolveTvSeries(ref: string, ctx: AboutResolveContext): Promise<AboutResolvedLink> {
  const slug = slugFromRef(ref);
  if (slug === undefined) {
    throw aboutRefError(ctx.whisperIndexPath, ref, "not a tv-series id.");
  }

  const workspace = path.join(ctx.contentsRoot, "pages", "tv-series");
  await requireAboutEntryDirectory(path.join(workspace, slug), ctx.whisperIndexPath, ref);

  try {
    const loaded = await loadCoverLinkEntry("TvSeriesCard", workspace, slug, ctx.parseFrontMatter);
    return {
      label: loaded.title,
      href: `/pages/tv-series#${loaded.slug}`,
      imageAbsolutePath: loaded.coverAbsolutePath,
    };
  } catch (error) {
    throw asAboutRefError(ctx.whisperIndexPath, ref, error);
  }
}

export const tvSeriesKind = {
  match(ref: string): boolean {
    return slugFromRef(ref) !== undefined;
  },
  resolve: resolveTvSeries,
} satisfies AboutKind;
