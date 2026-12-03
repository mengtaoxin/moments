import fs from "node:fs/promises";
import { loadSiteSpecs, resolveHomePagePath } from "@moments/site-specs";
import { AboutRefError, aboutRefError } from "../errors.ts";
import type { AboutKind, AboutResolveContext, AboutResolvedLink } from "../types.ts";

const HOME_REF = "home";

async function resolveHome(ref: string, ctx: AboutResolveContext): Promise<AboutResolvedLink> {
  if (ref !== HOME_REF) {
    throw aboutRefError(ctx.whisperIndexPath, ref, "not the home id.");
  }

  let title: string;
  let homePage: string;
  try {
    const specs =
      ctx.siteSpecsPath === undefined ? loadSiteSpecs() : loadSiteSpecs(ctx.siteSpecsPath);
    title = specs.title;
    homePage = specs.homePage;
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw aboutRefError(ctx.whisperIndexPath, ref, detail, error);
  }

  const homePagePath =
    ctx.packagesRoot === undefined
      ? resolveHomePagePath(homePage)
      : resolveHomePagePath(homePage, ctx.packagesRoot);

  try {
    const stat = await fs.stat(homePagePath);
    if (!stat.isFile()) {
      throw aboutRefError(
        ctx.whisperIndexPath,
        ref,
        `home page file not found at ${homePagePath}.`,
      );
    }
  } catch (error) {
    if (error instanceof AboutRefError) {
      throw error;
    }
    throw aboutRefError(
      ctx.whisperIndexPath,
      ref,
      `home page file not found at ${homePagePath}.`,
      error,
    );
  }

  return { label: title, href: "/" };
}

export const homeKind = {
  match(ref: string): boolean {
    return ref === HOME_REF;
  },
  resolve: resolveHome,
} satisfies AboutKind;
