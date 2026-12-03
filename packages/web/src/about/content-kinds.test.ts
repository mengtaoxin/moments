import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test as registerTest } from "node:test";
import { fileURLToPath } from "node:url";
import type { ParseFrontMatter } from "@docusaurus/types";
import { resolveAboutRef, type AboutResolveContext, type AboutWhisperTarget } from "./registry.ts";
import { loadWhisperCardWorkspace } from "../plugins/gallery-workspace.ts";

/** `node:test` returns a promise; registration is synchronous, so the caller ignores it. */
function test(name: string, body: () => Promise<void>): void {
  void registerTest(name, body);
}

const parseFrontMatter: ParseFrontMatter = async (params) => params.defaultParseFrontMatter(params);

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const contentsRoot = path.join(repoRoot, "packages/contents");
const WHISPER_INDEX = "2026/20261204-053503/index.md";

function ctx(overrides: Partial<AboutResolveContext> = {}): AboutResolveContext {
  return {
    contentsRoot,
    whisperIndexPath: WHISPER_INDEX,
    parseFrontMatter,
    whispers: [],
    ...overrides,
  };
}

function assertRefError(error: unknown, ref: string): asserts error is Error {
  assert.ok(error instanceof Error);
  assert.match(error.message, /"about"/);
  assert.match(error.message, /2026\/20261204-053503\/index\.md/);
  assert.match(error.message, new RegExp(ref.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
}

async function withTempContents(run: (root: string) => Promise<void>): Promise<void> {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "about-contents-"));
  try {
    await run(root);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
}

async function writeFile(root: string, relativePath: string, contents: string): Promise<void> {
  const filePath = path.join(root, relativePath);
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, contents, "utf8");
}

function whisperTarget(year: string, stamp: string, date: string): AboutWhisperTarget {
  return {
    date,
    year,
    stamp,
    indexPath: `${year}/${stamp}/index.md`,
  };
}

test("blog ref resolves to the post title and permalink without baseUrl", async () => {
  const resolved = await resolveAboutRef("blog/2026/countable-uncountable-nouns", ctx());
  assert.equal(resolved.label, "英语中的可数名词和不可数名词");
  assert.equal(resolved.href, "/blog/2026/countable-uncountable-nouns");
  assert.equal(Object.hasOwn(resolved, "imageAbsolutePath"), false);
});

test("blog front matter slug overrides the path permalink", async () => {
  await withTempContents(async (root) => {
    await writeFile(
      root,
      "blogs/2026/custom-slug/index.md",
      "---\ntitle: Custom title\nslug: /custom-post\n---\n\nBody\n",
    );
    const resolved = await resolveAboutRef("blog/2026/custom-slug", ctx({ contentsRoot: root }));
    assert.equal(resolved.label, "Custom title");
    assert.equal(resolved.href, "/blog/custom-post");
  });
});

test("missing blog post fails with the whisper index path and ref", async () => {
  const ref = "blog/2026/not-a-post";
  await assert.rejects(
    () => resolveAboutRef(ref, ctx()),
    (error: unknown) => {
      assertRefError(error, ref);
      assert.doesNotMatch(error.message, /no about kind claimed/);
      return true;
    },
  );
});

test("blog post without a title fails with the whisper index path and ref", async () => {
  await withTempContents(async (root) => {
    await writeFile(
      root,
      "blogs/2026/no-title/index.md",
      "---\ndate: 2026-01-01\n---\n\n# Heading only\n",
    );
    const ref = "blog/2026/no-title";
    await assert.rejects(
      () => resolveAboutRef(ref, ctx({ contentsRoot: root })),
      (error: unknown) => {
        assertRefError(error, ref);
        assert.doesNotMatch(error.message, /no about kind claimed/);
        return true;
      },
    );
  });
});

test("docs page ref resolves to the front matter title and permalink", async () => {
  const resolved = await resolveAboutRef("pages/writing-drafts", ctx());
  assert.equal(resolved.label, "写作练习稿");
  assert.equal(resolved.href, "/pages/writing-drafts");
  assert.equal(Object.hasOwn(resolved, "imageAbsolutePath"), false);
});

test("docs about page follows slug / and the in-document title", async () => {
  const resolved = await resolveAboutRef("pages/about", ctx());
  assert.equal(resolved.label, "About");
  assert.equal(resolved.href, "/pages");
});

test("docs collection page resolves and an entry path does not", async () => {
  const collection = await resolveAboutRef("pages/tv-anime", ctx());
  assert.equal(collection.label, "Anime");
  assert.equal(collection.href, "/pages/tv-anime");

  const ref = "pages/tv-anime/your-lie-in-april";
  await assert.rejects(
    () => resolveAboutRef(ref, ctx()),
    (error: unknown) => {
      assertRefError(error, ref);
      assert.doesNotMatch(error.message, /no about kind claimed/);
      return true;
    },
  );
});

test("a markdown file inside an excluded docs path does not resolve", async () => {
  await withTempContents(async (root) => {
    await writeFile(
      root,
      "pages/tv-anime/hidden-show/index.md",
      "---\ntitle: Hidden show\n---\n\nNot a doc.\n",
    );
    await writeFile(root, "pages/_secret.md", "---\ntitle: Secret\n---\n\n# Secret\n");

    await Promise.all(
      ["pages/tv-anime/hidden-show", "pages/_secret"].map((ref) =>
        assert.rejects(
          () => resolveAboutRef(ref, ctx({ contentsRoot: root })),
          (error: unknown) => {
            assertRefError(error, ref);
            assert.doesNotMatch(error.message, /no about kind claimed/);
            return true;
          },
        ),
      ),
    );
  });
});

test("whisper ref resolves to the date label and list-page anchor", async () => {
  const loaded = await loadWhisperCardWorkspace(
    path.join(contentsRoot, "pages/whispers"),
    parseFrontMatter,
  );
  const whispers = loaded.map((entry) => {
    const [year, stamp] = entry.indexRelativePath.split("/");
    if (year === undefined || stamp === undefined) {
      throw new Error(`unexpected whisper index path ${entry.indexRelativePath}`);
    }
    return {
      date: entry.date,
      year,
      stamp,
      indexPath: entry.indexRelativePath,
    };
  });

  const resolved = await resolveAboutRef("whispers/2026/20261201-221654", ctx({ whispers }));
  assert.equal(resolved.label, "2026-12-01 22:16:54");
  assert.equal(resolved.href, "/pages/whispers#20261201-221654");
  assert.equal(Object.hasOwn(resolved, "imageAbsolutePath"), false);
});

test("the oldest whisper in a 21-entry list links to page 2", async () => {
  await withTempContents(async (root) => {
    const workspace = path.join(root, "pages/whispers");
    await Promise.all(
      Array.from({ length: 21 }, (_, index) => {
        const day = index + 1;
        const dayText = String(day).padStart(2, "0");
        const stamp = `202601${dayText}-000000`;
        const date = `2026-01-${dayText} 00:00:00`;
        return writeFile(
          workspace,
          `2026/${stamp}/index.md`,
          `---\ndate: ${date}\n---\n\nDay ${day}\n`,
        );
      }),
    );

    const loaded = await loadWhisperCardWorkspace(workspace, parseFrontMatter);
    const whispers: AboutWhisperTarget[] = loaded.map((entry) => {
      const [year, stamp] = entry.indexRelativePath.split("/");
      if (year === undefined || stamp === undefined) {
        throw new Error(`unexpected whisper index path ${entry.indexRelativePath}`);
      }
      return { date: entry.date, year, stamp, indexPath: entry.indexRelativePath };
    });

    const oldest = whispers[20];
    assert.ok(oldest);
    assert.equal(oldest.stamp, "20260101-000000");

    const resolved = await resolveAboutRef(
      `whispers/2026/${oldest.stamp}`,
      ctx({ contentsRoot: root, whispers }),
    );
    assert.equal(resolved.label, oldest.date);
    assert.equal(resolved.href, `/pages/whispers/page/2#${oldest.stamp}`);
  });
});

test("a whisper id that is not in the loaded list fails", async () => {
  const ref = "whispers/2026/20261201-221654";
  await assert.rejects(
    () => resolveAboutRef(ref, ctx()),
    (error: unknown) => {
      assertRefError(error, ref);
      assert.doesNotMatch(error.message, /no about kind claimed/);
      return true;
    },
  );
});

test("a whisper id missing the year is not claimed", async () => {
  const ref = "whispers/20261201-221654";
  await assert.rejects(
    () =>
      resolveAboutRef(
        ref,
        ctx({
          whispers: [whisperTarget("2026", "20261201-221654", "2026-12-01 22:16:54")],
        }),
      ),
    (error: unknown) => {
      assertRefError(error, ref);
      assert.match(error.message, /no about kind claimed/);
      return true;
    },
  );
});

test("resolving a whisper does not read that target's about", async () => {
  await withTempContents(async (root) => {
    const year = "2026";
    const stamp = "20261201-221654";
    await writeFile(
      root,
      `pages/whispers/${year}/${stamp}/index.md`,
      "---\ndate: 2026-12-01 22:16:54\nabout: not-a-list\n---\n\nBody\n",
    );

    const resolved = await resolveAboutRef(
      `whispers/${year}/${stamp}`,
      ctx({
        contentsRoot: root,
        whispers: [whisperTarget(year, stamp, "2026-12-01 22:16:54")],
      }),
    );
    assert.equal(resolved.label, "2026-12-01 22:16:54");
    assert.equal(resolved.href, `/pages/whispers#${stamp}`);
  });
});

test("kind and whispers plugin sources do not restate the page size", async () => {
  const kindsDir = fileURLToPath(new URL("./kinds/", import.meta.url));
  const names = (await fs.readdir(kindsDir)).filter(
    (name) => name.endsWith(".ts") && !name.endsWith(".test.ts"),
  );
  assert.ok(names.length > 0);
  const sources = await Promise.all(
    names.map(async (name) => ({
      name,
      source: await fs.readFile(path.join(kindsDir, name), "utf8"),
    })),
  );
  for (const { name, source } of sources) {
    assert.doesNotMatch(source, /\b20\b/, name);
    assert.doesNotMatch(source, /\/page\//, name);
  }

  const whispersPlugin = await fs.readFile(
    fileURLToPath(new URL("../plugins/whispers.ts", import.meta.url)),
    "utf8",
  );
  assert.doesNotMatch(whispersPlugin, /\b20\b/);
});
