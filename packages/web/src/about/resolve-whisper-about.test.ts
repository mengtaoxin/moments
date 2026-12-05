import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test as registerTest } from "node:test";
import { fileURLToPath } from "node:url";
import type { ParseFrontMatter } from "@docusaurus/types";
import { loadSiteSpecs } from "@moments/site-specs";
import { loadWhisperCardWorkspace } from "../plugins/gallery-workspace.ts";
import {
  contentsRootForWhisperWorkspace,
  resolveWhisperCardAbout,
  type ResolveWhisperAboutOptions,
} from "./resolve-whisper-about.ts";

/** `node:test` returns a promise; registration is synchronous, so the caller ignores it. */
function test(name: string, body: () => Promise<void>): void {
  void registerTest(name, body);
}

const parseFrontMatter: ParseFrontMatter = async (params) => params.defaultParseFrontMatter(params);

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const contentsRoot = path.join(repoRoot, "packages/contents");

const YEAR = "2026";
const STAMP = "20261204-120000";
const DATE_LINE = "date: 2026-12-04 12:00:00";
const INDEX_RELATIVE_PATH = `${YEAR}/${STAMP}/index.md`;

function resolveOptions(
  root: string,
  overrides: Partial<ResolveWhisperAboutOptions> = {},
): ResolveWhisperAboutOptions {
  return {
    contentsRoot: root,
    parseFrontMatter,
    ...overrides,
  };
}

async function writeFile(root: string, relativePath: string, contents: string): Promise<void> {
  const filePath = path.join(root, relativePath);
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, contents, "utf8");
}

async function withTempDir(prefix: string, run: (root: string) => Promise<void>): Promise<void> {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), prefix));
  try {
    await run(root);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
}

test("phase 2 resolves about refs in author order and omits a missing picture", async () => {
  await withTempDir("whisper-about-", async (workspace) => {
    await writeFile(
      workspace,
      INDEX_RELATIVE_PATH,
      `---\n${DATE_LINE}\nabout:\n  - anime/your-lie-in-april\n  - home\n---\n\nBody\n`,
    );

    const loaded = await loadWhisperCardWorkspace(workspace, parseFrontMatter);
    const phase1 = loaded[0];
    assert.ok(phase1);
    assert.deepEqual(phase1.aboutRefs, ["anime/your-lie-in-april", "home"]);
    assert.equal(Object.hasOwn(phase1, "about"), false);

    const resolved = await resolveWhisperCardAbout(loaded, resolveOptions(contentsRoot));
    const entry = resolved[0];
    assert.ok(entry);
    assert.equal(Object.hasOwn(entry, "aboutRefs"), false);
    const about = entry.about;
    assert.ok(about);
    assert.equal(about.length, 2);

    const anime = about[0];
    const home = about[1];
    assert.ok(anime);
    assert.ok(home);
    assert.equal(anime.label, "Your Lie in April");
    assert.equal(anime.href, "/pages/anime#your-lie-in-april");
    assert.equal(
      anime.imageAbsolutePath,
      path.join(contentsRoot, "pages/anime/your-lie-in-april/cover.webp"),
    );
    assert.ok((anime.imageWidth ?? 0) > 0);
    assert.ok((anime.imageHeight ?? 0) > 0);
    assert.equal(home.label, loadSiteSpecs().title);
    assert.equal(home.href, "/");
    assert.equal(Object.hasOwn(home, "imageAbsolutePath"), false);
    assert.equal(Object.hasOwn(home, "imageWidth"), false);
    assert.equal(Object.hasOwn(home, "imageHeight"), false);
  });
});

test("a whisper entry that omits about has no about field after phase 2", async () => {
  await withTempDir("whisper-about-", async (workspace) => {
    await writeFile(workspace, INDEX_RELATIVE_PATH, `---\n${DATE_LINE}\n---\n`);

    const loaded = await loadWhisperCardWorkspace(workspace, parseFrontMatter);
    const resolved = await resolveWhisperCardAbout(loaded, resolveOptions(contentsRoot));
    const entry = resolved[0];
    assert.ok(entry);
    assert.equal(Object.hasOwn(entry, "about"), false);
    assert.equal(Object.hasOwn(entry, "aboutRefs"), false);
  });
});

test("a missing about target fails with the whisper index path and ref", async () => {
  await withTempDir("whisper-about-", async (workspace) => {
    const ref = "anime/missing-show";
    await writeFile(workspace, INDEX_RELATIVE_PATH, `---\n${DATE_LINE}\nabout:\n  - ${ref}\n---\n`);

    const loaded = await loadWhisperCardWorkspace(workspace, parseFrontMatter);
    await assert.rejects(
      () => resolveWhisperCardAbout(loaded, resolveOptions(contentsRoot)),
      (error: unknown) => {
        assert.ok(error instanceof Error);
        assert.match(error.message, /"about"/);
        assert.match(error.message, /2026\/20261204-120000\/index\.md/);
        assert.match(error.message, /anime\/missing-show/);
        assert.doesNotMatch(error.message, /no about kind claimed/);
        return true;
      },
    );
  });
});

test("a duplicate about ref still fails in phase 1 with the index path and ref", async () => {
  await withTempDir("whisper-about-", async (workspace) => {
    await writeFile(
      workspace,
      INDEX_RELATIVE_PATH,
      `---\n${DATE_LINE}\nabout:\n  - anime/your-lie-in-april\n  - anime/your-lie-in-april\n---\n`,
    );

    await assert.rejects(
      async () => {
        const loaded = await loadWhisperCardWorkspace(workspace, parseFrontMatter);
        await resolveWhisperCardAbout(loaded, resolveOptions(contentsRoot));
      },
      (error: unknown) => {
        assert.ok(error instanceof Error);
        assert.match(error.message, /"about"/);
        assert.match(error.message, /duplicate ref/);
        assert.match(error.message, /2026\/20261204-120000\/index\.md/);
        assert.match(error.message, /anime\/your-lie-in-april/);
        return true;
      },
    );
  });
});

test("resolving a whisper target does not load that target's own about", async () => {
  await withTempDir("whisper-about-contents-", async (root) => {
    await writeFile(
      root,
      "pages/whispers/2026/20260101-000000/index.md",
      "---\ndate: 2026-01-01 00:00:00\nabout: not-a-list\n---\n\nTarget body\n",
    );

    const resolved = await resolveWhisperCardAbout(
      [
        {
          date: "2026-12-04 12:00:00",
          indexRelativePath: "2026/20261204-120000/index.md",
          anchorId: "20261204-120000",
          aboutRefs: ["whispers/2026/20260101-000000"],
        },
        {
          date: "2026-01-01 00:00:00",
          indexRelativePath: "2026/20260101-000000/index.md",
          anchorId: "20260101-000000",
        },
      ],
      resolveOptions(root),
    );

    const source = resolved[0];
    assert.ok(source?.about);
    assert.equal(source.about.length, 1);
    const link = source.about[0];
    assert.ok(link);
    assert.equal(link.label, "2026-01-01 00:00:00");
    assert.equal(link.href, "/pages/whispers#20260101-000000");
    assert.equal(Object.hasOwn(link, "imageAbsolutePath"), false);
    assert.equal(Object.hasOwn(resolved[1] ?? {}, "about"), false);
  });
});

test("the oldest of 21 loaded whispers links to list page 2", async () => {
  const entries = Array.from({ length: 21 }, (_, index) => {
    const day = 21 - index;
    const dayText = String(day).padStart(2, "0");
    const stamp = `202601${dayText}-000000`;
    const entry: {
      date: string;
      indexRelativePath: string;
      anchorId: string;
      aboutRefs?: readonly string[];
    } = {
      date: `2026-01-${dayText} 00:00:00`,
      indexRelativePath: `2026/${stamp}/index.md`,
      anchorId: stamp,
    };
    if (index === 0) {
      entry.aboutRefs = ["whispers/2026/20260101-000000"];
    }
    return entry;
  });

  const resolved = await resolveWhisperCardAbout(
    entries,
    resolveOptions(path.join(os.tmpdir(), "whisper-about-unused")),
  );
  const link = resolved[0]?.about?.[0];
  assert.ok(link);
  assert.equal(link.label, "2026-01-01 00:00:00");
  assert.equal(link.href, "/pages/whispers/page/2#20260101-000000");
  assert.equal(Object.hasOwn(link, "imageAbsolutePath"), false);
});

test("contents root for a whisper workspace is the contents directory", () => {
  assert.equal(
    contentsRootForWhisperWorkspace("/repo/packages/contents/pages/whispers"),
    "/repo/packages/contents",
  );
  return Promise.resolve();
});

test("resolver source does not load the whisper workspace or branch on kind ids", async () => {
  const source = await fs.readFile(
    fileURLToPath(new URL("./resolve-whisper-about.ts", import.meta.url)),
    "utf8",
  );
  assert.equal(source.includes("loadWhisperCardWorkspace"), false);
  for (const kindName of [
    "anime",
    "tv-series",
    "image-gallery",
    "games",
    "songs",
    "blog",
    "whispers/",
  ]) {
    assert.equal(source.includes(kindName), false, kindName);
  }
});

test("WhisperCard renders about links and does not branch on kind ids", async () => {
  const source = await fs.readFile(
    fileURLToPath(new URL("../components/WhisperCard/index.tsx", import.meta.url)),
    "utf8",
  );
  assert.match(source, /aria-label="About"/);
  assert.match(source, /@docusaurus\/Link/);
  assert.match(source, /alt=""/);
  for (const kindName of [
    "anime",
    "tv-series",
    "image-gallery",
    "games",
    "songs",
    "blog",
    "whispers/",
  ]) {
    assert.equal(source.includes(kindName), false, kindName);
  }
});

test("both injection paths resolve about before serializing entries", async () => {
  const [whispers, remark] = await Promise.all([
    fs.readFile(fileURLToPath(new URL("../plugins/whispers.ts", import.meta.url)), "utf8"),
    fs.readFile(fileURLToPath(new URL("../remark/remark-gallery.ts", import.meta.url)), "utf8"),
  ]);
  assert.match(whispers, /resolveWhisperCardAbout/);
  assert.match(whispers, /from "\.\/whisper-page-entries"/);
  assert.doesNotMatch(whispers, /function whisperPageEntriesModuleSource/);
  assert.match(remark, /resolveWhisperCardAbout/);
  assert.match(remark, /from "\.\/whisper-card-estree"/);
});
