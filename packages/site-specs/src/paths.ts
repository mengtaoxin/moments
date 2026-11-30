import path from "node:path";
import { fileURLToPath } from "node:url";

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** Absolute path to `site-specs.yml`. */
export const siteSpecsYamlPath = path.join(packageRoot, "site-specs.yml");

/** Absolute path to the single source icon. */
export const siteIconPath = path.join(packageRoot, "icon.png");

export { packageRoot as siteSpecsPackageRoot };
