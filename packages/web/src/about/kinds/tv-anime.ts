import path from "node:path";
import { loadCoverLinkEntry } from "../../plugins/gallery-workspace.ts";
import { aboutRefError, asAboutRefError, requireAboutEntryDirectory } from "../errors.ts";
import type { AboutKind, AboutResolveContext, AboutResolvedLink } from "../types.ts";

/** Lowercase kebab segment. Same character rule as gallery workspace slug folders. */
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PREFIX = "tv-anime/";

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

async function resolveTvAnime(ref: string, ctx: AboutResolveContext): Promise<AboutResolvedLink> {
  const slug = slugFromRef(ref);
  if (slug === undefined) {
    throw aboutRefError(ctx.whisperIndexPath, ref, "not a tv-anime id.");
  }

  const workspace = path.join(ctx.contentsRoot, "pages", "tv-anime");
  await requireAboutEntryDirectory(path.join(workspace, slug), ctx.whisperIndexPath, ref);

  try {
    const loaded = await loadCoverLinkEntry("TvAnimeCard", workspace, slug, ctx.parseFrontMatter);
    return {
      label: loaded.title,
      href: `/pages/tv-anime#${loaded.slug}`,
      imageAbsolutePath: loaded.coverAbsolutePath,
    };
  } catch (error) {
    throw asAboutRefError(ctx.whisperIndexPath, ref, error);
  }
}

export const tvAnimeKind = {
  match(ref: string): boolean {
    return slugFromRef(ref) !== undefined;
  },
  resolve: resolveTvAnime,
} satisfies AboutKind;
