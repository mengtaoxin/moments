import path from "node:path";
import { fileURLToPath } from "node:url";

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** Absolute path to `site-specs.yml`. */
export const siteSpecsYamlPath = path.join(packageRoot, "site-specs.yml");

/** Absolute path to the single source icon. */
export const siteIconPath = path.join(packageRoot, "icon.png");

/** Absolute path to the npm workspaces `packages/` directory. */
export const packagesWorkspaceRoot = path.resolve(packageRoot, "..");

/**
 * Resolve `home-page` from site-specs to an absolute file path under `packages/`.
 * Accepts `/contents/home-page.mdx` or `contents/home-page.mdx`.
 */
export function resolveHomePagePath(
  homePage: string,
  packagesRoot: string = packagesWorkspaceRoot,
): string {
  const relative = homePage.replace(/^\//, "");
  return path.resolve(packagesRoot, relative);
}

export { packageRoot as siteSpecsPackageRoot };
