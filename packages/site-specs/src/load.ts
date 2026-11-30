import { readFileSync } from "node:fs";
import { load as loadYaml } from "js-yaml";

import { siteSpecsYamlPath } from "./paths";
import type {
  HeaderPosition,
  SiteHeaderItem,
  SiteSpecs,
  Typography,
  TypographyFamily,
  TypographyRole,
} from "./types";

const TYPOGRAPHY_ROLES = ["body", "h1", "h2", "h3", "h4", "h5", "h6", "code", "mono"] as const;

type TypographyRoleName = (typeof TYPOGRAPHY_ROLES)[number];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseHeaderPosition(value: unknown, index: number): HeaderPosition {
  if (value === "left" || value === "right") {
    return value;
  }
  throw new Error(`site-specs.yml header[${index}].position must be "left" or "right"`);
}

function parseHeaderItem(value: unknown, index: number): SiteHeaderItem {
  if (!isRecord(value)) {
    throw new Error(`site-specs.yml header[${index}] must be an object`);
  }

  const { label, position, url } = value;
  if (typeof label !== "string" || label.length === 0) {
    throw new Error(`site-specs.yml header[${index}].label must be a non-empty string`);
  }
  if (typeof url !== "string" || url.length === 0) {
    throw new Error(`site-specs.yml header[${index}].url must be a non-empty string`);
  }

  return {
    label,
    position: parseHeaderPosition(position, index),
    url,
  };
}

function parseNonEmptyStringArray(value: unknown, path: string): string[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error(`site-specs.yml ${path} must be a non-empty array of strings`);
  }

  return value.map((entry, index) => {
    if (typeof entry !== "string" || entry.length === 0) {
      throw new Error(`site-specs.yml ${path}[${index}] must be a non-empty string`);
    }
    return entry;
  });
}

function parseCssMeasure(value: unknown, path: string): string | number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.length > 0) {
    return value;
  }
  throw new Error(`site-specs.yml ${path} must be a non-empty string or finite number`);
}

function parseTypographyRole(value: unknown, role: TypographyRoleName): TypographyRole {
  const path = `typography.${role}`;
  if (!isRecord(value)) {
    throw new Error(`site-specs.yml ${path} must be an object`);
  }

  const { size, weight, lineHeight } = value;
  if (typeof size !== "string" || size.length === 0) {
    throw new Error(`site-specs.yml ${path}.size must be a non-empty string`);
  }

  return {
    size,
    weight: parseCssMeasure(weight, `${path}.weight`),
    lineHeight: parseCssMeasure(lineHeight, `${path}.lineHeight`),
  };
}

function parseTypographyFamily(value: unknown): TypographyFamily {
  if (!isRecord(value)) {
    throw new Error("site-specs.yml typography.family must be an object");
  }

  return {
    sans: parseNonEmptyStringArray(value.sans, "typography.family.sans"),
    mono: parseNonEmptyStringArray(value.mono, "typography.family.mono"),
  };
}

function parseTypography(value: unknown): Typography {
  if (!isRecord(value)) {
    throw new Error("site-specs.yml typography must be an object");
  }

  const roles = Object.fromEntries(
    TYPOGRAPHY_ROLES.map((role) => [role, parseTypographyRole(value[role], role)]),
  ) as Record<TypographyRoleName, TypographyRole>;

  return {
    family: parseTypographyFamily(value.family),
    ...roles,
  };
}

function parseHomePage(value: unknown): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error("site-specs.yml home-page must be a non-empty string");
  }
  if (!/\.mdx?$/i.test(value)) {
    throw new Error('site-specs.yml home-page must end with ".md" or ".mdx"');
  }
  return value;
}

function parseSiteSpecs(value: unknown): SiteSpecs {
  if (!isRecord(value)) {
    throw new Error("site-specs.yml must be a mapping");
  }

  const { title, icon, header, typography } = value;
  const homePage = value["home-page"];
  if (typeof title !== "string" || title.length === 0) {
    throw new Error("site-specs.yml title must be a non-empty string");
  }
  if (typeof icon !== "string" || icon.length === 0) {
    throw new Error("site-specs.yml icon must be a non-empty string");
  }
  if (!Array.isArray(header)) {
    throw new Error("site-specs.yml header must be an array");
  }

  return {
    title,
    icon,
    homePage: parseHomePage(homePage),
    header: header.map(parseHeaderItem),
    typography: parseTypography(typography),
  };
}

/** Read and validate `site-specs.yml` into a typed object. */
export function loadSiteSpecs(yamlPath: string = siteSpecsYamlPath): SiteSpecs {
  const raw = readFileSync(yamlPath, "utf8");
  return parseSiteSpecs(loadYaml(raw));
}
