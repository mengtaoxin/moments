import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test as registerTest } from "node:test";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { hostInfosDirectory, loadHostInfos, matchHostInfo } from "./host-infos.ts";

/** `node:test` returns a promise; registration is synchronous, so the caller ignores it. */
function test(name: string, body: () => Promise<void> | void): void {
  void registerTest(name, body);
}

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");

const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

async function writeCatalog(
  directory: string,
  yaml: string,
  icons: readonly string[],
): Promise<void> {
  await fs.mkdir(directory, { recursive: true });
  await fs.writeFile(path.join(directory, "index.yml"), yaml, "utf8");
  await Promise.all(icons.map((name) => fs.writeFile(path.join(directory, name), PNG_1X1)));
}

async function writeRasterPng(filePath: string, width: number, height: number): Promise<void> {
  await sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 10, g: 20, b: 30 },
    },
  })
    .png()
    .toFile(filePath);
}

test("default directory is packages/contents/host-infos", () => {
  assert.equal(path.basename(hostInfosDirectory), "host-infos");
  assert.equal(path.basename(path.dirname(hostInfosDirectory)), "contents");
});

test("catalog matches a host and its subdomains", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "host-infos-"));
  try {
    await writeCatalog(
      directory,
      [
        "- host: imdb.com",
        "  icon: ./imdb.png",
        "- host: steampowered.com",
        "  icon: ./steam.png",
        "- host: steamcommunity.com",
        "  icon: ./steam.png",
        "- host: nintendo.com",
        "  icon: ./nintendo.png",
        "- host: store.nintendo.com",
        "  icon: ./nintendo-store.png",
        "",
      ].join("\n"),
      ["imdb.png", "steam.png", "nintendo.png", "nintendo-store.png"],
    );

    const infos = await loadHostInfos(directory);
    assert.deepEqual(
      infos.map((info) => info.host),
      ["imdb.com", "steampowered.com", "steamcommunity.com", "nintendo.com", "store.nintendo.com"],
    );

    const nintendo = matchHostInfo(
      "https://www.nintendo.com/us/store/products/the-legend-of-zelda-breath-of-the-wild-switch/",
      infos,
    );
    assert.equal(nintendo?.host, "nintendo.com");
    assert.equal(nintendo?.label, "Open in nintendo.com");
    assert.equal(path.basename(nintendo?.iconPath ?? ""), "nintendo.png");

    const store = matchHostInfo("https://store.nintendo.com/game", infos);
    assert.equal(store?.host, "store.nintendo.com");
    assert.equal(path.basename(store?.iconPath ?? ""), "nintendo-store.png");

    assert.equal(
      matchHostInfo("https://store.steampowered.com/app/648100/Raging_Loop/", infos)?.host,
      "steampowered.com",
    );
    assert.equal(
      matchHostInfo("https://steamcommunity.com/id/mengtaoxin/", infos)?.label,
      "Open in steamcommunity.com",
    );
    assert.equal(matchHostInfo("https://m.imdb.com/title/tt0108778/", infos)?.host, "imdb.com");
    assert.equal(matchHostInfo("https://IMDB.com/title/tt0108778/", infos)?.host, "imdb.com");
    assert.equal(matchHostInfo("https://notimdb.com/title", infos), null);
    assert.equal(matchHostInfo("https://example.com/show", infos), null);
    assert.equal(matchHostInfo("not a url", infos), null);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});

test("catalog rejects a broken host-infos index", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "host-infos-"));
  try {
    await writeCatalog(directory, "- host: imdb.com\n  icon: ./imdb.png\n", ["imdb.png"]);
    await fs.writeFile(
      path.join(directory, "index.yml"),
      "- host: imdb.com\n  icon: ./missing.png\n",
    );
    await assert.rejects(loadHostInfos(directory), /missing\.png/);

    await fs.writeFile(
      path.join(directory, "index.yml"),
      "- host: imdb.com\n  icon: ../imdb.png\n",
    );
    await assert.rejects(loadHostInfos(directory), /inside/);

    await fs.writeFile(
      path.join(directory, "index.yml"),
      "- host: imdb.com\n  icon: ./imdb.png\n- host: IMDB.com\n  icon: ./imdb.png\n",
    );
    await assert.rejects(loadHostInfos(directory), /duplicate/i);

    await fs.writeFile(path.join(directory, "index.yml"), "host: imdb.com\n");
    await assert.rejects(loadHostInfos(directory), /list/);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});

test("site catalog maps IMDb, Steam, Nintendo, and Spotify", async () => {
  const infos = await loadHostInfos(hostInfosDirectory);
  const byHost = new Map(infos.map((info) => [info.host, info]));

  assert.equal(path.basename(byHost.get("imdb.com")?.iconPath ?? ""), "imdb.png");
  assert.equal(path.basename(byHost.get("steampowered.com")?.iconPath ?? ""), "steam.png");
  assert.equal(path.basename(byHost.get("steamcommunity.com")?.iconPath ?? ""), "steam.png");
  assert.equal(path.basename(byHost.get("nintendo.com")?.iconPath ?? ""), "nintendo.png");
  assert.equal(path.basename(byHost.get("open.spotify.com")?.iconPath ?? ""), "spotify.png");
  assert.equal(path.basename(byHost.get("spotify.com")?.iconPath ?? ""), "spotify.png");

  const breathOfTheWild = matchHostInfo(
    "https://www.nintendo.com/us/store/products/the-legend-of-zelda-breath-of-the-wild-switch/",
    infos,
  );
  assert.equal(breathOfTheWild?.host, "nintendo.com");
  assert.equal(path.basename(breathOfTheWild?.iconPath ?? ""), "nintendo.png");

  const spotifyTrack = matchHostInfo(
    "https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT?si=example",
    infos,
  );
  assert.equal(spotifyTrack?.host, "open.spotify.com");
  assert.equal(path.basename(spotifyTrack?.iconPath ?? ""), "spotify.png");

  assert.equal(hostInfosDirectory, path.join(repoRoot, "packages/contents/host-infos"));
  for (const info of infos) {
    assert.ok(info.width > 0, `${info.host} width`);
    assert.ok(info.height > 0, `${info.host} height`);
  }
});

test("catalog injects intrinsic width and height for each icon", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "host-infos-size-"));
  try {
    await fs.mkdir(directory, { recursive: true });
    await fs.writeFile(
      path.join(directory, "index.yml"),
      "- host: example.com\n  icon: ./mark.png\n",
      "utf8",
    );
    await writeRasterPng(path.join(directory, "mark.png"), 24, 18);

    const infos = await loadHostInfos(directory);

    assert.equal(infos.length, 1);
    assert.equal(infos[0]?.host, "example.com");
    assert.equal(path.basename(infos[0]?.iconPath ?? ""), "mark.png");
    assert.equal(infos[0]?.width, 24);
    assert.equal(infos[0]?.height, 18);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});

test("catalog fails with the icon path when size cannot be read", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "host-infos-bad-"));
  try {
    await fs.mkdir(directory, { recursive: true });
    await fs.writeFile(
      path.join(directory, "index.yml"),
      "- host: example.com\n  icon: ./mark.png\n",
      "utf8",
    );
    await fs.writeFile(path.join(directory, "mark.png"), "not-a-png", "utf8");

    await assert.rejects(
      () => loadHostInfos(directory),
      (error: unknown) => {
        assert.ok(error instanceof Error);
        assert.match(error.message, /Unable to read raster image size/);
        assert.match(error.message, /mark\.png/);
        return true;
      },
    );
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});
