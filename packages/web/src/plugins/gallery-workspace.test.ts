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
  loadSongCardEntry,
  loadSongCardWorkspace,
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
  cover: Buffer | false = PNG_1X1,
): Promise<void> {
  const entryDir = path.join(workspace, folderName);
  await fs.mkdir(entryDir, { recursive: true });
  await fs.writeFile(path.join(entryDir, "index.yml"), yaml, "utf8");
  if (cover !== false) {
    await fs.writeFile(path.join(entryDir, "cover.png"), cover);
  }
}

test("anime workspace loads slug entries sorted by order", async () => {
  const workspace = await fs.mkdtemp(path.join(os.tmpdir(), "anime-"));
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

test("anime workspace rejects a non-kebab entry folder", async () => {
  const workspace = await fs.mkdtemp(path.join(os.tmpdir(), "anime-"));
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

test("anime content workspace loads Your Lie in April", async () => {
  const entries = await loadTvAnimeCardWorkspace(
    path.join(repoRoot, "packages/contents/pages/anime"),
    parseFrontMatter,
  );
  const entry = entries.find((item) => item.title === "Your Lie in April");

  assert.ok(entry);
  assert.equal(entry.url, "https://www.imdb.com/title/tt3895150/");
  assert.equal(entry.cover, "your-lie-in-april/cover.webp");
});

const SPOTIFY_TRACK = "https://open.spotify.com/track/2ZDodeVIhFnNg6uXkrLfnj";
const SPOTIFY_TRACK_WITH_SI = `${SPOTIFY_TRACK}?si=3474c1f579064444`;

test("song workspace loads slug entries with optional author sorted by order", async () => {
  const workspace = await fs.mkdtemp(path.join(os.tmpdir(), "songs-"));
  try {
    await writeEntry(
      workspace,
      "later",
      `title: Later\nurl: ${SPOTIFY_TRACK}\ncover: ./cover.png\norder: 2\n`,
    );
    await writeEntry(
      workspace,
      "sooner",
      `title: Sooner\nauthor: Someone\nurl: ${SPOTIFY_TRACK_WITH_SI}\ncover: ./cover.png\norder: 1\n`,
    );

    const entries = await loadSongCardWorkspace(workspace, parseFrontMatter);

    assert.deepEqual(
      entries.map((entry) => ({
        title: entry.title,
        author: entry.author,
        url: entry.url,
        cover: entry.cover,
        slug: entry.slug,
        order: entry.order,
      })),
      [
        {
          title: "Sooner",
          author: "Someone",
          url: SPOTIFY_TRACK_WITH_SI,
          cover: "sooner/cover.png",
          slug: "sooner",
          order: 1,
        },
        {
          title: "Later",
          author: undefined,
          url: SPOTIFY_TRACK,
          cover: "later/cover.png",
          slug: "later",
          order: 2,
        },
      ],
    );
  } finally {
    await fs.rm(workspace, { recursive: true, force: true });
  }
});

test("song workspace rejects a non-kebab entry folder", async () => {
  const workspace = await fs.mkdtemp(path.join(os.tmpdir(), "songs-"));
  try {
    await writeEntry(
      workspace,
      "Not_A_Slug",
      `title: Bad\nurl: ${SPOTIFY_TRACK}\ncover: ./cover.png\n`,
    );

    await assert.rejects(
      () => loadSongCardWorkspace(workspace, parseFrontMatter),
      /SongCard workspace .* invalid entry folder "Not_A_Slug"/,
    );
  } finally {
    await fs.rm(workspace, { recursive: true, force: true });
  }
});

test("song workspace rejects a missing required field", async () => {
  const workspace = await fs.mkdtemp(path.join(os.tmpdir(), "songs-"));
  try {
    await writeEntry(workspace, "again", `url: ${SPOTIFY_TRACK}\ncover: ./cover.png\n`);

    await assert.rejects(
      () => loadSongCardWorkspace(workspace, parseFrontMatter),
      /SongCard .*\/again: "title" is required/,
    );
  } finally {
    await fs.rm(workspace, { recursive: true, force: true });
  }
});

test("song workspace rejects a non-Spotify-track url", async () => {
  const workspace = await fs.mkdtemp(path.join(os.tmpdir(), "songs-"));
  try {
    await writeEntry(
      workspace,
      "again",
      "title: Again\nurl: https://open.spotify.com/album/abc\ncover: ./cover.png\n",
    );

    await assert.rejects(
      () => loadSongCardWorkspace(workspace, parseFrontMatter),
      /SongCard .*\/again: "url" must be a Spotify track URL/,
    );
  } finally {
    await fs.rm(workspace, { recursive: true, force: true });
  }
});

test("song workspace rejects a missing cover file", async () => {
  const workspace = await fs.mkdtemp(path.join(os.tmpdir(), "songs-"));
  try {
    await writeEntry(
      workspace,
      "again",
      `title: Again\nurl: ${SPOTIFY_TRACK}\ncover: ./cover.png\n`,
      false,
    );

    await assert.rejects(
      () => loadSongCardWorkspace(workspace, parseFrontMatter),
      /SongCard .*\/again: "cover" file not found/,
    );
  } finally {
    await fs.rm(workspace, { recursive: true, force: true });
  }
});

test("song workspace single entry returns title slug and cover absolute path", async () => {
  const workspace = await fs.mkdtemp(path.join(os.tmpdir(), "songs-"));
  try {
    await writeEntry(
      workspace,
      "again",
      `title: Again\nauthor: Masaru Yokoyama\nurl: ${SPOTIFY_TRACK_WITH_SI}\ncover: ./cover.png\n`,
    );

    const loaded = await loadSongCardEntry(workspace, "again", parseFrontMatter);

    assert.equal(loaded.title, "Again");
    assert.equal(loaded.slug, "again");
    assert.equal(loaded.coverAbsolutePath, path.join(workspace, "again", "cover.png"));
  } finally {
    await fs.rm(workspace, { recursive: true, force: true });
  }
});
