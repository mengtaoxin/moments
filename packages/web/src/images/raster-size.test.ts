import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test as registerTest } from "node:test";
import sharp from "sharp";
import { readRasterImageSize } from "./raster-size.ts";

/** `node:test` returns a promise; registration is synchronous, so the caller ignores it. */
function test(name: string, body: () => Promise<void>): void {
  void registerTest(name, body);
}

test("readRasterImageSize returns positive integer width and height for a real raster", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "raster-size-"));
  const filePath = path.join(dir, "sample.png");
  try {
    await sharp({
      create: {
        width: 12,
        height: 8,
        channels: 3,
        background: { r: 20, g: 40, b: 60 },
      },
    })
      .png()
      .toFile(filePath);

    const size = await readRasterImageSize(filePath);

    assert.deepEqual(size, { width: 12, height: 8 });
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("readRasterImageSize fails with the path when the file is missing", async () => {
  const missingPath = path.join(os.tmpdir(), `missing-raster-${Date.now()}.png`);

  await assert.rejects(
    () => readRasterImageSize(missingPath),
    (error: unknown) => {
      assert.ok(error instanceof Error);
      assert.match(error.message, new RegExp(missingPath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
      return true;
    },
  );
});

test("readRasterImageSize fails with the path when the file is not a readable raster", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "raster-size-bad-"));
  const filePath = path.join(dir, "broken.png");
  try {
    await fs.writeFile(filePath, "not-an-image", "utf8");

    await assert.rejects(
      () => readRasterImageSize(filePath),
      (error: unknown) => {
        assert.ok(error instanceof Error);
        assert.match(error.message, new RegExp(filePath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
        return true;
      },
    );
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
