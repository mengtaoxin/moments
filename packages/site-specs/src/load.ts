import { readFileSync } from "node:fs";
import { load as loadYaml } from "js-yaml";

import { fontStacksFromWebFonts } from "./google-fonts.ts";
import { siteSpecsYamlPath } from "./paths.ts";
import type {
  FontStackName,
  HeaderPosition,
  SiteHeaderItem,
  SiteSpecs,
  Typography,
  TypographyRole,
  TypographyWebFonts,
  WebFontFace,
} from "./types.ts";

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

/** Letters and digits, words separated by a single space. Matches Google Fonts family names. */
const WEB_FONT_FAMILY_PATTERN = /^[A-Za-z0-9]+(?: [A-Za-z0-9]+)*$/;

/**
 * CSS2 axis list such as `wght@100..900` or `ital,wght@0,100..900;1,100..900`.
 * Rejects characters that would add another query parameter.
 */
const WEB_FONT_AXES_PATTERN =
  /^(?:[a-z]+(?:,[a-z]+)*)@(?:[0-9.]+(?:,[0-9.]+)*)(?:;(?:[0-9.]+(?:,[0-9.]+)*))*$/i;

function isWebFontDisplay(value: unknown): value is TypographyWebFonts["display"] {
  return (
    value === "auto" ||
    value === "block" ||
    value === "swap" ||
    value === "fallback" ||
    value === "optional"
  );
}

function parseWebFontDisplay(value: unknown): TypographyWebFonts["display"] {
  if (isWebFontDisplay(value)) {
    return value;
  }
  throw new Error(
    'site-specs.yml typography.webFonts.display must be "auto", "block", "swap", "fallback", or "optional"',
  );
}

function parseWebFontStacks(value: unknown, index: number): FontStackName[] {
  const path = `typography.webFonts.faces[${index}].stacks`;
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error(`site-specs.yml ${path} must list "sans" and/or "mono"`);
  }

  const stacks: FontStackName[] = [];
  for (const entry of value) {
    if (entry !== "sans" && entry !== "mono") {
      throw new Error(`site-specs.yml ${path} must list "sans" and/or "mono"`);
    }
    if (stacks.includes(entry)) {
      throw new Error(`site-specs.yml ${path} lists "${entry}" more than once`);
    }
    stacks.push(entry);
  }
  return stacks;
}

function parseWebFontFace(value: unknown, index: number, seenFamilies: Set<string>): WebFontFace {
  const path = `typography.webFonts.faces[${index}]`;
  if (!isRecord(value)) {
    throw new Error(`site-specs.yml ${path} must be an object`);
  }

  const { family, axes, stacks } = value;
  if (typeof family !== "string" || !WEB_FONT_FAMILY_PATTERN.test(family)) {
    throw new Error(`site-specs.yml ${path}.family must be a Google Fonts family name`);
  }
  if (seenFamilies.has(family)) {
    throw new Error(`site-specs.yml ${path}.family duplicates an earlier face`);
  }
  seenFamilies.add(family);

  let parsedAxes: string | undefined;
  if (axes !== undefined) {
    if (typeof axes !== "string" || !WEB_FONT_AXES_PATTERN.test(axes)) {
      throw new Error(`site-specs.yml ${path}.axes must be a CSS2 axis list`);
    }
    parsedAxes = axes;
  }

  const face: WebFontFace = {
    family,
    stacks: parseWebFontStacks(stacks, index),
  };
  if (parsedAxes !== undefined) {
    face.axes = parsedAxes;
  }
  return face;
}

function parseWebFonts(value: unknown): TypographyWebFonts {
  if (!isRecord(value)) {
    throw new Error("site-specs.yml typography.webFonts must be an object");
  }

  const { display, faces } = value;
  if (!Array.isArray(faces) || faces.length === 0) {
    throw new Error("site-specs.yml typography.webFonts.faces must be a non-empty array");
  }

  const seenFamilies = new Set<string>();
  const parsedFaces = faces.map((face, index) => parseWebFontFace(face, index, seenFamilies));
  for (const stack of ["sans", "mono"] as const) {
    if (!parsedFaces.some((face) => face.stacks.includes(stack))) {
      throw new Error(`site-specs.yml typography.webFonts must include a ${stack} face`);
    }
  }

  return {
    display: parseWebFontDisplay(display),
    faces: parsedFaces,
  };
}

function parseTypography(value: unknown): Typography {
  if (!isRecord(value)) {
    throw new Error("site-specs.yml typography must be an object");
  }

  const roles = Object.fromEntries(
    TYPOGRAPHY_ROLES.map((role) => [role, parseTypographyRole(value[role], role)]),
  ) as Record<TypographyRoleName, TypographyRole>;

  const webFonts = parseWebFonts(value.webFonts);
  return {
    webFonts,
    family: fontStacksFromWebFonts(webFonts),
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
