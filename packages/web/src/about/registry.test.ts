import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test as registerTest } from "node:test";
import { fileURLToPath } from "node:url";
import type { ParseFrontMatter } from "@docusaurus/types";
import { loadSiteSpecs } from "@moments/site-specs";
import {
  resolveAboutRef,
  type AboutKind,
  type AboutResolveContext,
  type AboutResolvedLink,
} from "./registry.ts";

/** `node:test` returns a promise; registration is synchronous, so the caller ignores it. */
function test(name: string, body: () => Promise<void>): void {
  void registerTest(name, body);
}

const parseFrontMatter: ParseFrontMatter = async (params) => params.defaultParseFrontMatter(params);

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const contentsRoot = path.join(repoRoot, "packages/contents");
const WHISPER_INDEX = "2026/20261204-053503/index.md";

const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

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

async function assertResolved(ref: string, expected: AboutResolvedLink): Promise<void> {
  const resolved = await resolveAboutRef(ref, ctx());
  assert.equal(resolved.label, expected.label);
  assert.equal(resolved.href, expected.href);
  if (expected.imageAbsolutePath === undefined) {
    assert.equal(Object.hasOwn(resolved, "imageAbsolutePath"), false);
    return;
  }
  const imageAbsolutePath = resolved.imageAbsolutePath;
  assert.ok(imageAbsolutePath);
  assert.equal(path.isAbsolute(imageAbsolutePath), true);
  assert.equal(imageAbsolutePath, expected.imageAbsolutePath);
  await fs.access(imageAbsolutePath);
}

test("anime ref resolves to the collection anchor and cover", async () => {
  await assertResolved("anime/your-lie-in-april", {
    label: "Your Lie in April",
    href: "/pages/anime#your-lie-in-april",
    imageAbsolutePath: path.join(contentsRoot, "pages/anime/your-lie-in-april/cover.webp"),
  });
});

test("games ref resolves to the collection anchor and cover", async () => {
  await assertResolved("games/raging-loop", {
    label: "Raging Loop",
    href: "/pages/games#raging-loop",
    imageAbsolutePath: path.join(contentsRoot, "pages/games/raging-loop/cover.jpg"),
  });
});

test("tv-series ref resolves to the collection anchor and cover", async () => {
  await assertResolved("tv-series/friends", {
    label: "Friends",
    href: "/pages/tv-series#friends",
    imageAbsolutePath: path.join(contentsRoot, "pages/tv-series/friends/cover.webp"),
  });
});

test("songs ref resolves to the collection anchor and cover", async () => {
  const tempContents = await fs.mkdtemp(path.join(os.tmpdir(), "about-songs-"));
  try {
    const entryDir = path.join(tempContents, "pages/songs/again");
    await fs.mkdir(entryDir, { recursive: true });
    await fs.writeFile(
      path.join(entryDir, "index.yml"),
      "title: Again\nauthor: Masaru Yokoyama\nurl: https://open.spotify.com/track/2ZDodeVIhFnNg6uXkrLfnj?si=3474c1f579064444\ncover: ./cover.png\n",
      "utf8",
    );
    await fs.writeFile(path.join(entryDir, "cover.png"), PNG_1X1);

    const resolved = await resolveAboutRef("songs/again", ctx({ contentsRoot: tempContents }));
    assert.equal(resolved.label, "Again");
    assert.equal(resolved.href, "/pages/songs#again");
    assert.equal(resolved.imageAbsolutePath, path.join(entryDir, "cover.png"));
    await fs.access(resolved.imageAbsolutePath!);
  } finally {
    await fs.rm(tempContents, { recursive: true, force: true });
  }
});

test("songs missing entry fails with the whisper index path and ref", async () => {
  const tempContents = await fs.mkdtemp(path.join(os.tmpdir(), "about-songs-"));
  const ref = "songs/again";
  try {
    await assert.rejects(
      () => resolveAboutRef(ref, ctx({ contentsRoot: tempContents })),
      (error: unknown) => {
        assertRefError(error, ref);
        assert.doesNotMatch(error.message, /no about kind claimed/);
        return true;
      },
    );
  } finally {
    await fs.rm(tempContents, { recursive: true, force: true });
  }
});

test("songs illegal slug is not claimed and fails with the whisper index path and ref", async () => {
  const tempContents = await fs.mkdtemp(path.join(os.tmpdir(), "about-songs-"));
  const ref = "songs/Not_A_Slug";
  try {
    const entryDir = path.join(tempContents, "pages/songs/Not_A_Slug");
    await fs.mkdir(entryDir, { recursive: true });
    await fs.writeFile(
      path.join(entryDir, "index.yml"),
      "title: Bad\nurl: https://open.spotify.com/track/2ZDodeVIhFnNg6uXkrLfnj\ncover: ./cover.png\n",
      "utf8",
    );
    await fs.writeFile(path.join(entryDir, "cover.png"), PNG_1X1);

    await assert.rejects(
      () => resolveAboutRef(ref, ctx({ contentsRoot: tempContents })),
      (error: unknown) => {
        assertRefError(error, ref);
        assert.match(error.message, /no about kind claimed/);
        return true;
      },
    );
  } finally {
    await fs.rm(tempContents, { recursive: true, force: true });
  }
});

test("songs bad index fails with the whisper index path and ref", async () => {
  const tempContents = await fs.mkdtemp(path.join(os.tmpdir(), "about-songs-"));
  const ref = "songs/again";
  try {
    const entryDir = path.join(tempContents, "pages/songs/again");
    await fs.mkdir(entryDir, { recursive: true });
    await fs.writeFile(
      path.join(entryDir, "index.yml"),
      "title: Again\nurl: https://open.spotify.com/album/not-a-track\ncover: ./cover.png\n",
      "utf8",
    );
    await fs.writeFile(path.join(entryDir, "cover.png"), PNG_1X1);

    await assert.rejects(
      () => resolveAboutRef(ref, ctx({ contentsRoot: tempContents })),
      (error: unknown) => {
        assertRefError(error, ref);
        assert.doesNotMatch(error.message, /no about kind claimed/);
        return true;
      },
    );
  } finally {
    await fs.rm(tempContents, { recursive: true, force: true });
  }
});

test("image-gallery ref resolves to the stamp anchor and image-0", async () => {
  await assertResolved("image-gallery/20261126-180000", {
    label: "Portrait · Dusk",
    href: "/pages/image-gallery#20261126-180000",
    imageAbsolutePath: path.join(contentsRoot, "pages/image-gallery/20261126-180000/image-0.png"),
  });
});

test("home ref resolves to the site title and root href", async () => {
  const resolved = await resolveAboutRef("home", ctx());
  assert.equal(resolved.label, loadSiteSpecs().title);
  assert.equal(resolved.href, "/");
  assert.equal(Object.hasOwn(resolved, "imageAbsolutePath"), false);
});

test("home fails when the site-specs home page file is missing", async () => {
  const packagesRoot = await fs.mkdtemp(path.join(os.tmpdir(), "about-home-"));
  try {
    await assert.rejects(
      () => resolveAboutRef("home", ctx({ packagesRoot })),
      (error: unknown) => {
        assertRefError(error, "home");
        assert.doesNotMatch(error.message, /no about kind claimed/);
        return true;
      },
    );
  } finally {
    await fs.rm(packagesRoot, { recursive: true, force: true });
  }
});

test("missing target directory fails with the whisper index path and ref", async () => {
  const tempContents = await fs.mkdtemp(path.join(os.tmpdir(), "about-contents-"));
  try {
    await assert.rejects(
      () => resolveAboutRef("anime/your-lie-in-april", ctx({ contentsRoot: tempContents })),
      (error: unknown) => {
        assertRefError(error, "anime/your-lie-in-april");
        assert.doesNotMatch(error.message, /no about kind claimed/);
        return true;
      },
    );
  } finally {
    await fs.rm(tempContents, { recursive: true, force: true });
  }
});

test("illegal slug is not claimed and fails with the whisper index path and ref", async () => {
  const tempContents = await fs.mkdtemp(path.join(os.tmpdir(), "about-contents-"));
  const ref = "anime/Not_A_Slug";
  try {
    const entryDir = path.join(tempContents, "pages/anime/Not_A_Slug");
    await fs.mkdir(entryDir, { recursive: true });
    await fs.writeFile(
      path.join(entryDir, "index.yml"),
      "title: Bad\nurl: https://example.com/bad\ncover: ./cover.png\n",
      "utf8",
    );
    await fs.writeFile(path.join(entryDir, "cover.png"), PNG_1X1);

    await assert.rejects(
      () => resolveAboutRef(ref, ctx({ contentsRoot: tempContents })),
      (error: unknown) => {
        assertRefError(error, ref);
        assert.match(error.message, /no about kind claimed/);
        return true;
      },
    );
  } finally {
    await fs.rm(tempContents, { recursive: true, force: true });
  }
});

test("a ref no kind claims fails with the whisper index path and ref", async () => {
  await assert.rejects(
    () => resolveAboutRef("not-a-resource", ctx()),
    (error: unknown) => {
      assertRefError(error, "not-a-resource");
      assert.match(error.message, /no about kind claimed/);
      return true;
    },
  );
});

test("two kinds matching one ref fail with the whisper index path and ref", async () => {
  const ref = "shared-ref";
  const kindA: AboutKind = {
    match: (value) => value === ref,
    resolve: () => Promise.resolve({ label: "A", href: "/a" }),
  };
  const kindB: AboutKind = {
    match: (value) => value === ref,
    resolve: () => Promise.resolve({ label: "B", href: "/b" }),
  };

  await assert.rejects(
    () => resolveAboutRef(ref, ctx(), [kindA, kindB]),
    (error: unknown) => {
      assertRefError(error, ref);
      assert.match(error.message, /2 about kinds claimed/);
      return true;
    },
  );
});

test("registry source does not parse ids by kind name", async () => {
  const source = await fs.readFile(
    fileURLToPath(new URL("./registry.ts", import.meta.url)),
    "utf8",
  );
  for (const kindName of ["anime", "tv-series", "image-gallery", "games", "songs", "home"]) {
    assert.equal(source.includes(kindName), false, kindName);
  }
});
