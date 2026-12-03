import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test as registerTest } from "node:test";
import { fontStacksFromWebFonts, googleFontsStylesheetHref } from "./google-fonts.ts";
import { loadSiteSpecs } from "./load.ts";
import type { TypographyWebFonts } from "./types.ts";

/** `node:test` returns a promise; registration is synchronous, so the caller ignores it. */
function test(name: string, body: () => void): void {
  void registerTest(name, body);
}

const sampleWebFonts = {
  display: "swap",
  faces: [
    {
      family: "Noto Sans",
      axes: "ital,wght@0,100..900;1,100..900",
      stacks: ["sans"],
    },
    {
      family: "Noto Sans Mono",
      axes: "wght@100..900",
      stacks: ["mono"],
    },
    {
      family: "Noto Color Emoji",
      stacks: ["sans", "mono"],
    },
    {
      family: "Noto Sans SC",
      axes: "wght@100..900",
      stacks: ["sans", "mono"],
    },
  ],
} satisfies TypographyWebFonts;

test("builds a Google Fonts CSS2 URL without encoding axis punctuation", () => {
  assert.equal(
    googleFontsStylesheetHref(sampleWebFonts),
    "https://fonts.googleapis.com/css2?family=Noto+Sans:ital,wght@0,100..900;1,100..900&family=Noto+Sans+Mono:wght@100..900&family=Noto+Color+Emoji&family=Noto+Sans+SC:wght@100..900&display=swap",
  );
});

test("keeps Latin ahead of emoji, and emoji ahead of CJK, on both stacks", () => {
  assert.deepEqual(fontStacksFromWebFonts(sampleWebFonts), {
    sans: ["Noto Sans", "Noto Color Emoji", "Noto Sans SC", "sans-serif"],
    mono: ["Noto Sans Mono", "Noto Color Emoji", "Noto Sans SC", "monospace"],
  });
});

const roleTokens = ["body", "h1", "h2", "h3", "h4", "h5", "h6", "code", "mono"]
  .map(
    (role) => `  ${role}:
    size: 1rem
    weight: 400
    lineHeight: 1.5`,
  )
  .join("\n");

function writeSpecs(typographyBody: string): string {
  const dir = mkdtempSync(path.join(tmpdir(), "site-specs-"));
  const yamlPath = path.join(dir, "site-specs.yml");
  writeFileSync(
    yamlPath,
    `title: T
icon: ./icon.png
home-page: /contents/home-page.mdx
header: []
typography:
${typographyBody}
${roleTokens}
`,
  );
  return yamlPath;
}

test("rejects a web font axis that could change the query string", () => {
  const yamlPath = writeSpecs(`  webFonts:
    display: swap
    faces:
      - family: Noto Sans
        axes: wght@400&display=block
        stacks: [sans, mono]
`);
  assert.throws(() => loadSiteSpecs(yamlPath), /axes/);
});

/** Each name must occur, and each must occur after the one before it. */
function assertOrder(stack: readonly string[], names: readonly string[]): void {
  let previous = -1;
  for (const name of names) {
    const index = stack.indexOf(name);
    assert.ok(index > previous, name);
    previous = index;
  }
}

test("the site downloads Noto Sans from Google Fonts and does not prefer system fonts", () => {
  const typography = loadSiteSpecs().typography;
  const { sans, mono } = typography.family;
  const href = googleFontsStylesheetHref(typography.webFonts);

  assertOrder(sans, [
    "Noto Sans",
    "Noto Color Emoji",
    "Noto Sans SC",
    "Noto Sans TC",
    "Noto Sans JP",
    "Noto Sans KR",
    "sans-serif",
  ]);
  assert.equal(sans.at(-1), "sans-serif");
  assertOrder(mono, ["Noto Sans Mono", "Noto Color Emoji", "Noto Sans SC", "monospace"]);
  assert.equal(mono.at(-1), "monospace");

  for (const systemFace of [
    "system-ui",
    "-apple-system",
    "PingFang SC",
    "Microsoft YaHei",
    "Segoe UI",
  ]) {
    assert.equal(sans.includes(systemFace), false, systemFace);
  }

  assert.equal(typography.webFonts.display, "swap");
  assert.match(
    href,
    /^https:\/\/fonts\.googleapis\.com\/css2\?family=Noto\+Sans:ital,wght@0,100\.\.900;1,100\.\.900&/,
  );
  assert.match(href, /[?&]display=swap$/);
  for (const face of typography.webFonts.faces) {
    const token = `family=${face.family.replaceAll(" ", "+")}`;
    assert.equal(href.includes(token), true, face.family);
  }
});
