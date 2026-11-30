/**
 * Derive favicon / PWA / OG icons from the single site-specs source icon.
 * Caches by content hash under `.cache/site-icons/`, then copies into `static/img/`.
 */
import { createHash } from "node:crypto";
import { access, copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cacheRoot = path.join(webRoot, ".cache", "site-icons");
const outDir = path.join(webRoot, "static", "img");
/** Absolute path via `@moments/site-specs` package export (same source as `siteIconPath`). */
const siteIconPath = fileURLToPath(import.meta.resolve("@moments/site-specs/icon.png"));

/** PNG products keyed by output filename. */
const pngProducts: ReadonlyArray<{ readonly name: string; readonly size: number }> = [
  { name: "favicon-16x16.png", size: 16 },
  { name: "favicon-32x32.png", size: 32 },
  { name: "apple-touch-icon.png", size: 180 },
  { name: "icon-192.png", size: 192 },
  { name: "icon-512.png", size: 512 },
  { name: "icon-1024.png", size: 1024 },
];

const faviconIcoName = "favicon.ico";
const allProductNames = [...pngProducts.map((p) => p.name), faviconIcoName];

async function pathExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function cacheIsComplete(cacheDir: string): Promise<boolean> {
  const checks = await Promise.all(
    allProductNames.map((name) => pathExists(path.join(cacheDir, name))),
  );
  return checks.every(Boolean);
}

/** Pack PNG payloads into a multi-size ICO (Vista+ PNG-in-ICO). */
function encodePngIco(
  images: ReadonlyArray<{ width: number; height: number; data: Buffer }>,
): Buffer {
  const count = images.length;
  const headerSize = 6 + count * 16;
  let dataOffset = headerSize;
  const entries = images.map((img) => {
    const entry = {
      widthByte: img.width >= 256 ? 0 : img.width,
      heightByte: img.height >= 256 ? 0 : img.height,
      size: img.data.length,
      offset: dataOffset,
      data: img.data,
    };
    dataOffset += img.data.length;
    return entry;
  });

  const buf = Buffer.alloc(dataOffset);
  buf.writeUInt16LE(0, 0);
  buf.writeUInt16LE(1, 2);
  buf.writeUInt16LE(count, 4);

  let entryOffset = 6;
  for (const entry of entries) {
    buf.writeUInt8(entry.widthByte, entryOffset);
    buf.writeUInt8(entry.heightByte, entryOffset + 1);
    buf.writeUInt8(0, entryOffset + 2);
    buf.writeUInt8(0, entryOffset + 3);
    buf.writeUInt16LE(1, entryOffset + 4);
    buf.writeUInt16LE(32, entryOffset + 6);
    buf.writeUInt32LE(entry.size, entryOffset + 8);
    buf.writeUInt32LE(entry.offset, entryOffset + 12);
    entry.data.copy(buf, entry.offset);
    entryOffset += 16;
  }
  return buf;
}

async function resizePng(source: Buffer, size: number): Promise<Buffer> {
  return sharp(source).resize(size, size, { fit: "cover" }).png().toBuffer();
}

async function generateIntoCache(source: Buffer, cacheDir: string): Promise<void> {
  await mkdir(cacheDir, { recursive: true });

  const pngBuffers = new Map<number, Buffer>();
  await Promise.all(
    pngProducts.map(async ({ name, size }) => {
      const data = await resizePng(source, size);
      pngBuffers.set(size, data);
      await writeFile(path.join(cacheDir, name), data);
    }),
  );

  const icoSizes = [16, 32] as const;
  const icoImages = icoSizes.map((size) => {
    const data = pngBuffers.get(size);
    if (!data) {
      throw new Error(`Missing PNG buffer for ICO size ${size}`);
    }
    return { width: size, height: size, data };
  });
  await writeFile(path.join(cacheDir, faviconIcoName), encodePngIco(icoImages));
}

async function copyProductsToStatic(cacheDir: string): Promise<void> {
  await mkdir(outDir, { recursive: true });
  await Promise.all(
    allProductNames.map((name) => copyFile(path.join(cacheDir, name), path.join(outDir, name))),
  );
}

async function main(): Promise<void> {
  const source = await readFile(siteIconPath);
  const hash = createHash("sha256").update(source).digest("hex").slice(0, 16);
  const cacheDir = path.join(cacheRoot, hash);

  if (!(await cacheIsComplete(cacheDir))) {
    console.log(`Generating site icons (hash ${hash})…`);
    await generateIntoCache(source, cacheDir);
  } else {
    console.log(`Site icons cache hit (hash ${hash})`);
  }

  await copyProductsToStatic(cacheDir);
  console.log(`Site icons ready in ${path.relative(webRoot, outDir)}`);
}

await main();
