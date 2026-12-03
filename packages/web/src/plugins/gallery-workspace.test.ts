import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test as registerTest } from "node:test";
import { fileURLToPath } from "node:url";
import type { ParseFrontMatter } from "@docusaurus/types";
import {
  loadGameCardWorkspace,
  loadImageCardWorkspace,
  loadTvAnimeCardWorkspace,
  loadTvSeriesCardWorkspace,
} from "./gallery-workspace.ts";

/** `node:test` returns a promise; registration is synchronous, so the caller ignores it. */
function test(name: string, body: () => Promise<void>): void {
  void registerTest(name, body);
}

const parseFrontMatter: ParseFrontMatter = async (params) => params.defaultParseFrontMatter(params);

const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");

async function writeEntry(
  workspace: string,
  folderName: string,
  yaml: string,
  cover: Buffer | undefined = PNG_1X1,
): Promise<void> {
  const entryDir = path.join(workspace, folderName);
  await fs.mkdir(entryDir, { recursive: true });
  await fs.writeFile(path.join(entryDir, "index.yml"), yaml, "utf8");
  if (cover !== undefined) {
    await fs.writeFile(path.join(entryDir, "cover.png"), cover);
  }
}

test("tv-anime workspace loads slug entries sorted by order", async () => {
  const workspace = await fs.mkdtemp(path.join(os.tmpdir(), "tv-anime-"));
  try {
    await writeEntry(
      workspace,
      "later",
      "title: Later\nurl: https://example.com/later\ncover: ./cover.png\norder: 2\n",
    );
    await writeEntry(
      workspace,
      "sooner",
      "title: Sooner\nurl: https://example.com/sooner\ncover: ./cover.png\norder: 1\n",
    );

    const entries = await loadTvAnimeCardWorkspace(workspace, parseFrontMatter);

    assert.deepEqual(
      entries.map((entry) => ({
        title: entry.title,
        url: entry.url,
        cover: entry.cover,
        order: entry.order,
      })),
      [
        {
          title: "Sooner",
          url: "https://example.com/sooner",
          cover: "sooner/cover.png",
          order: 1,
        },
        {
          title: "Later",
          url: "https://example.com/later",
          cover: "later/cover.png",
          order: 2,
        },
      ],
    );
  } finally {
    await fs.rm(workspace, { recursive: true, force: true });
  }
});

test("tv-anime workspace rejects a non-kebab entry folder", async () => {
  const workspace = await fs.mkdtemp(path.join(os.tmpdir(), "tv-anime-"));
  try {
    await writeEntry(
      workspace,
      "Not_A_Slug",
      "title: Bad\nurl: https://example.com/bad\ncover: ./cover.png\n",
    );

    await assert.rejects(
      () => loadTvAnimeCardWorkspace(workspace, parseFrontMatter),
      /TvAnimeCard workspace .* invalid entry folder "Not_A_Slug"/,
    );
  } finally {
    await fs.rm(workspace, { recursive: true, force: true });
  }
});

test("tv-series workspace loads slug entries sorted by order", async () => {
  const workspace = await fs.mkdtemp(path.join(os.tmpdir(), "tv-series-"));
  try {
    await writeEntry(
      workspace,
      "later",
      "title: Later\nurl: https://example.com/later\ncover: ./cover.png\norder: 2\n",
    );
    await writeEntry(
      workspace,
      "sooner",
      "title: Sooner\nurl: https://example.com/sooner\ncover: ./cover.png\norder: 1\n",
    );

    const entries = await loadTvSeriesCardWorkspace(workspace, parseFrontMatter);

    assert.deepEqual(
      entries.map((entry) => ({
        title: entry.title,
        url: entry.url,
        cover: entry.cover,
        order: entry.order,
      })),
      [
        {
          title: "Sooner",
          url: "https://example.com/sooner",
          cover: "sooner/cover.png",
          order: 1,
        },
        {
          title: "Later",
          url: "https://example.com/later",
          cover: "later/cover.png",
          order: 2,
        },
      ],
    );
  } finally {
    await fs.rm(workspace, { recursive: true, force: true });
  }
});

test("tv-series workspace rejects a non-kebab entry folder", async () => {
  const workspace = await fs.mkdtemp(path.join(os.tmpdir(), "tv-series-"));
  try {
    await writeEntry(
      workspace,
      "Not_A_Slug",
      "title: Bad\nurl: https://example.com/bad\ncover: ./cover.png\n",
    );

    await assert.rejects(
      () => loadTvSeriesCardWorkspace(workspace, parseFrontMatter),
      /TvSeriesCard workspace .* invalid entry folder "Not_A_Slug"/,
    );
  } finally {
    await fs.rm(workspace, { recursive: true, force: true });
  }
});

test("tv-series content workspace loads the series entries", async () => {
  const entries = await loadTvSeriesCardWorkspace(
    path.join(repoRoot, "packages/contents/pages/tv-series"),
    parseFrontMatter,
  );
  const byTitle = new Map(entries.map((entry) => [entry.title, entry]));

  assert.equal(byTitle.get("Two and a Half Men")?.url, "https://www.imdb.com/title/tt0369179/");
  assert.equal(byTitle.get("Two and a Half Men")?.cover, "two-and-a-half-men/cover.webp");
  assert.equal(byTitle.get("Legal High")?.url, "https://www.imdb.com/title/tt2276587/");
  assert.equal(byTitle.get("Legal High")?.cover, "legal-high/cover.webp");
  assert.equal(byTitle.get("Friends")?.url, "https://www.imdb.com/title/tt0108778/");
  assert.equal(byTitle.get("Friends")?.cover, "friends/cover.webp");
});

test("cover-link workspace entry keeps the slug folder name", async () => {
  const workspace = await fs.mkdtemp(path.join(os.tmpdir(), "games-"));
  try {
    await writeEntry(
      workspace,
      "raging-loop",
      "title: Raging Loop\nurl: https://example.com/raging-loop\ncover: ./cover.png\n",
    );

    const entries = await loadGameCardWorkspace(workspace, parseFrontMatter);

    assert.equal(entries.length, 1);
    assert.equal(entries[0]?.slug, "raging-loop");
  } finally {
    await fs.rm(workspace, { recursive: true, force: true });
  }
});

test("image workspace entry keeps the stamp folder name", async () => {
  const workspace = await fs.mkdtemp(path.join(os.tmpdir(), "image-gallery-"));
  const stamp = "20261126-180000";
  try {
    const entryDir = path.join(workspace, stamp);
    await fs.mkdir(entryDir, { recursive: true });
    await fs.writeFile(
      path.join(entryDir, "index.md"),
      "---\ntitle: Portrait\ndate: 2026-11-26 18:00:00\n---\n",
      "utf8",
    );
    await fs.writeFile(path.join(entryDir, "image-0.png"), PNG_1X1);

    const entries = await loadImageCardWorkspace(workspace, parseFrontMatter);

    assert.equal(entries.length, 1);
    assert.equal(entries[0]?.stamp, stamp);
    assert.equal(entries[0]?.title, "Portrait");
    assert.equal(entries[0]?.date, "2026-11-26 18:00:00");
  } finally {
    await fs.rm(workspace, { recursive: true, force: true });
  }
});

test("tv-anime content workspace loads Your Lie in April", async () => {
  const entries = await loadTvAnimeCardWorkspace(
    path.join(repoRoot, "packages/contents/pages/tv-anime"),
    parseFrontMatter,
  );
  const entry = entries.find((item) => item.title === "Your Lie in April");

  assert.ok(entry);
  assert.equal(entry.url, "https://www.imdb.com/title/tt3895150/");
  assert.equal(entry.cover, "your-lie-in-april/cover.webp");
});
