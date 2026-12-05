import assert from "node:assert/strict";
import path from "node:path";
import { test as registerTest } from "node:test";
import { fileURLToPath } from "node:url";
import { aliasedSitePath, escapePath } from "@docusaurus/utils";
import {
  whisperPageEntriesModuleSource,
  type WhisperPageEntrySource,
} from "./whisper-page-entries.ts";

/** `node:test` returns a promise; registration is synchronous, so the caller ignores it. */
function test(name: string, body: () => void): void {
  void registerTest(name, body);
}

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const siteDir = path.join(repoRoot, "packages/web");
const contentPath = path.join(repoRoot, "packages/contents/pages/whispers");
const coverPath = path.join(repoRoot, "packages/contents/pages/anime/your-lie-in-april/cover.webp");

test("page module require()s about images and keeps href free of baseUrl", () => {
  const entries: readonly WhisperPageEntrySource[] = [
    {
      date: "2026-12-04 12:00:00",
      anchorId: "20261204-120000",
      bodySource: { indexRelativePath: "2026/20261204-120000/index.md" },
      about: [
        {
          label: "Your Lie in April",
          href: "/pages/anime#your-lie-in-april",
          imageAbsolutePath: coverPath,
          imageWidth: 640,
          imageHeight: 360,
        },
        {
          label: "About",
          href: "/pages",
        },
      ],
    },
  ];

  const source = whisperPageEntriesModuleSource(entries, contentPath, siteDir);
  const imageRequire = escapePath(aliasedSitePath(coverPath, siteDir));
  const bodyRequire = escapePath(
    aliasedSitePath(path.resolve(contentPath, "2026/20261204-120000/index.md"), siteDir),
  );

  assert.match(source, new RegExp(`body: require\\("${escapeRegExp(bodyRequire)}"\\)\\.default`));
  assert.match(source, /label: "Your Lie in April"/);
  assert.match(source, /href: "\/pages\/anime#your-lie-in-april"/);
  assert.match(
    source,
    new RegExp(
      `image: \\{\\s*src: require\\("${escapeRegExp(imageRequire)}"\\)\\.default,\\s*width: 640,\\s*height: 360,\\s*\\}`,
    ),
  );
  assert.equal(source.includes("baseUrl"), false);
  assert.doesNotMatch(source, /href: "\/moments\//);

  const homeLink = source.slice(source.indexOf('label: "About"'));
  assert.notEqual(homeLink, "");
  assert.match(homeLink, /href: "\/pages"/);
  assert.equal(homeLink.includes("image:"), false);
});

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
