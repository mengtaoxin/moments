/**
 * Derive site-default typography CSS from `@moments/site-specs` typography tokens.
 * Writes `src/css/generated-typography.css` for inclusion via theme `customCss`.
 */
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Typography, TypographyRole } from "@moments/site-specs";

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outPath = path.join(webRoot, "src", "css", "generated-typography.css");

type SiteSpecsModule = {
  loadSiteSpecs: () => { typography: Typography };
};

/** Load typed site-specs via jiti (Node cannot resolve the package's extensionless TS graph). */
function loadTypography(): Typography {
  const require = createRequire(import.meta.url);
  const jiti = require("jiti")(fileURLToPath(import.meta.url), {
    interopDefault: true,
  }) as (id: string) => SiteSpecsModule;
  const siteSpecsEntry = fileURLToPath(import.meta.resolve("@moments/site-specs"));
  return jiti(siteSpecsEntry).loadSiteSpecs().typography;
}

/** Quote a font family name when CSS requires it. */
function quoteFontFamily(name: string): string {
  if (
    name === "sans-serif" ||
    name === "serif" ||
    name === "monospace" ||
    name === "system-ui" ||
    name === "ui-monospace" ||
    name.startsWith('"') ||
    name.startsWith("'")
  ) {
    return name;
  }
  if (/^[A-Za-z0-9-]+$/.test(name)) {
    return name;
  }
  return `"${name.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`;
}

function cssFontStack(families: readonly string[]): string {
  return families.map(quoteFontFamily).join(", ");
}

function roleCustomProperties(roleName: string, role: TypographyRole): string[] {
  return [
    `  --moments-typography-${roleName}-size: ${role.size};`,
    `  --moments-typography-${roleName}-weight: ${role.weight};`,
    `  --moments-typography-${roleName}-line-height: ${role.lineHeight};`,
  ];
}

function buildTypographyCss(typography: Typography): string {
  const sans = cssFontStack(typography.family.sans);
  const mono = cssFontStack(typography.family.mono);
  const roles = ["body", "h1", "h2", "h3", "h4", "h5", "h6", "code", "mono"] as const;

  const lines: string[] = [
    "/* AUTO-GENERATED from @moments/site-specs typography — do not edit. */",
    "/* Source: packages/site-specs/site-specs.yml → loadSiteSpecs().typography */",
    ":root {",
    `  --moments-font-family-sans: ${sans};`,
    `  --moments-font-family-mono: ${mono};`,
  ];

  for (const role of roles) {
    lines.push(...roleCustomProperties(role, typography[role]));
  }

  lines.push(
    "",
    "  /* Infima / site-default mapping */",
    "  --ifm-font-family-base: var(--moments-font-family-sans);",
    "  --ifm-font-family-monospace: var(--moments-font-family-mono);",
    "  --ifm-font-size-base: var(--moments-typography-body-size);",
    "  --ifm-font-weight-base: var(--moments-typography-body-weight);",
    "  --ifm-line-height-base: var(--moments-typography-body-line-height);",
    "  --ifm-heading-font-family: var(--moments-font-family-sans);",
    "  --ifm-heading-font-weight: var(--moments-typography-h1-weight);",
    "  --ifm-heading-line-height: var(--moments-typography-h1-line-height);",
    "  --ifm-h1-font-size: var(--moments-typography-h1-size);",
    "  --ifm-h2-font-size: var(--moments-typography-h2-size);",
    "  --ifm-h3-font-size: var(--moments-typography-h3-size);",
    "  --ifm-h4-font-size: var(--moments-typography-h4-size);",
    "  --ifm-h5-font-size: var(--moments-typography-h5-size);",
    "  --ifm-h6-font-size: var(--moments-typography-h6-size);",
    "  --ifm-code-font-size: var(--moments-typography-code-size);",
    "  --ifm-pre-line-height: var(--moments-typography-mono-line-height);",
    "}",
    "",
    "/* Body weight: Infima's html font shorthand does not apply --ifm-font-weight-base. */",
    "html {",
    "  font-weight: var(--moments-typography-body-weight);",
    "}",
    "",
    "/* Per-level heading weight / line-height (Infima only exposes shared heading vars). */",
    "h1 {",
    "  font-weight: var(--moments-typography-h1-weight);",
    "  line-height: var(--moments-typography-h1-line-height);",
    "}",
    "h2 {",
    "  font-weight: var(--moments-typography-h2-weight);",
    "  line-height: var(--moments-typography-h2-line-height);",
    "}",
    "h3 {",
    "  font-weight: var(--moments-typography-h3-weight);",
    "  line-height: var(--moments-typography-h3-line-height);",
    "}",
    "h4 {",
    "  font-weight: var(--moments-typography-h4-weight);",
    "  line-height: var(--moments-typography-h4-line-height);",
    "}",
    "h5 {",
    "  font-weight: var(--moments-typography-h5-weight);",
    "  line-height: var(--moments-typography-h5-line-height);",
    "}",
    "h6 {",
    "  font-weight: var(--moments-typography-h6-weight);",
    "  line-height: var(--moments-typography-h6-line-height);",
    "}",
    "",
    "code {",
    "  font-weight: var(--moments-typography-code-weight);",
    "  line-height: var(--moments-typography-code-line-height);",
    "}",
    "",
    "/* Code blocks: Infima pre uses --ifm-code-font-size; map mono role explicitly. */",
    "pre {",
    "  font-size: var(--moments-typography-mono-size);",
    "  font-weight: var(--moments-typography-mono-weight);",
    "  line-height: var(--moments-typography-mono-line-height);",
    "}",
    "",
    "/* Infima bumps markdown page titles (h1:first-child → 3rem); keep tokens. */",
    ".markdown h1:first-child {",
    "  --ifm-h1-font-size: var(--moments-typography-h1-size);",
    "}",
    ".markdown > h2 {",
    "  --ifm-h2-font-size: var(--moments-typography-h2-size);",
    "}",
    ".markdown > h3 {",
    "  --ifm-h3-font-size: var(--moments-typography-h3-size);",
    "}",
    "",
    "@media (max-width: 576px) {",
    "  .markdown h1:first-child {",
    "    --ifm-h1-font-size: var(--moments-typography-h1-size);",
    "  }",
    "  .markdown > h2 {",
    "    --ifm-h2-font-size: var(--moments-typography-h2-size);",
    "  }",
    "  .markdown > h3 {",
    "    --ifm-h3-font-size: var(--moments-typography-h3-size);",
    "  }",
    "}",
    "",
  );

  return lines.join("\n");
}

async function main(): Promise<void> {
  const typography = loadTypography();
  const css = buildTypographyCss(typography);
  await mkdir(path.dirname(outPath), { recursive: true });
  await writeFile(outPath, css, "utf8");
  console.log(`Typography CSS ready at ${path.relative(webRoot, outPath)}`);
}

await main();
