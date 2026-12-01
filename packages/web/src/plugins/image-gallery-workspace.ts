import fs from "node:fs/promises";
import path from "node:path";
import type { ParseFrontMatter } from "@docusaurus/types";
import { parseMarkdownFile } from "@docusaurus/utils";
import type { GalleryEntry, GalleryEntryImage } from "@moments/shared";

/** Front matter `date` must be exactly this shape (local wall time, no timezone). */
const DATE_FRONT_MATTER_RE = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/;
/** Entry folder name: `{YYYYMMDD-hhmmss}`. */
const ENTRY_FOLDER_RE = /^(?<stamp>\d{8}-\d{6})$/;
/** Image file: `image-N.ext` with N starting at 0. */
const IMAGE_FILE_RE = /^image-(?<index>\d+)\.(?<ext>[a-z0-9]+)$/i;

const RASTER_EXTENSIONS = new Set(["png", "jpg", "jpeg", "gif", "webp", "avif"]);

type LoadedEntry = GalleryEntry & {
  dateMs: number;
  folderName: string;
};

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function formatWallDate(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
): string {
  return `${year}-${pad2(month)}-${pad2(day)} ${pad2(hour)}:${pad2(minute)}:${pad2(second)}`;
}

function folderNameFromParts(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
): string {
  return `${year}${pad2(month)}${pad2(day)}-${pad2(hour)}${pad2(minute)}${pad2(second)}`;
}

/**
 * Same wall-clock / YAML-Date handling as Whispers (`parseDateFrontMatter`).
 * Unquoted YAML timestamps become Date (UTC of the wall-clock fields);
 * quoted values stay strings and must match YYYY-MM-DD HH:mm:ss.
 */
function parseDateFrontMatter(
  raw: unknown,
  filePath: string,
): {
  date: string;
  dateMs: number;
  folderName: string;
} {
  let year: number;
  let month: number;
  let day: number;
  let hour: number;
  let minute: number;
  let second: number;

  if (raw instanceof Date) {
    if (Number.isNaN(raw.getTime())) {
      throw new Error(`Image gallery ${filePath}: front matter "date" is an invalid Date.`);
    }
    year = raw.getUTCFullYear();
    month = raw.getUTCMonth() + 1;
    day = raw.getUTCDate();
    hour = raw.getUTCHours();
    minute = raw.getUTCMinutes();
    second = raw.getUTCSeconds();
  } else if (typeof raw === "string") {
    const match = DATE_FRONT_MATTER_RE.exec(raw);
    if (!match) {
      throw new Error(
        `Image gallery ${filePath}: front matter "date" must match YYYY-MM-DD HH:mm:ss ` +
          `(got ${JSON.stringify(raw)}).`,
      );
    }
    year = Number(match[1]);
    month = Number(match[2]);
    day = Number(match[3]);
    hour = Number(match[4]);
    minute = Number(match[5]);
    second = Number(match[6]);
  } else {
    throw new Error(
      `Image gallery ${filePath}: front matter "date" is required ` +
        `(YYYY-MM-DD HH:mm:ss string or YAML timestamp).`,
    );
  }

  const dateMs = Date.UTC(year, month - 1, day, hour, minute, second);
  const check = new Date(dateMs);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day ||
    check.getUTCHours() !== hour ||
    check.getUTCMinutes() !== minute ||
    check.getUTCSeconds() !== second
  ) {
    throw new Error(
      `Image gallery ${filePath}: front matter "date" is not a valid calendar datetime.`,
    );
  }

  return {
    date: formatWallDate(year, month, day, hour, minute, second),
    dateMs,
    folderName: folderNameFromParts(year, month, day, hour, minute, second),
  };
}

function parseTitleFrontMatter(raw: unknown, filePath: string): string {
  if (typeof raw !== "string" || raw.trim() === "") {
    throw new Error(
      `Image gallery ${filePath}: front matter "title" is required (non-empty string).`,
    );
  }
  return raw.trim();
}

async function pathExists(targetPath: string): Promise<boolean> {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

async function listEntryFolderNames(workspacePath: string): Promise<string[]> {
  if (!(await pathExists(workspacePath))) {
    throw new Error(`Image gallery workspace not found: ${workspacePath}`);
  }

  const dirents = await fs.readdir(workspacePath, { withFileTypes: true });

  const folders: string[] = [];
  for (const dirent of dirents) {
    const name = dirent.name;
    if (name.startsWith(".") || name.startsWith("_")) {
      continue;
    }
    if (!dirent.isDirectory()) {
      // Allow the gallery page MDX/MD to sit beside Workspace entry folders.
      if (name === "index.md" || name === "index.mdx") {
        continue;
      }
      throw new Error(
        `Image gallery workspace ${workspacePath}: unexpected file ${name} ` +
          `(expected only {YYYYMMDD-hhmmss}/ entry folders, plus optional index.md/mdx).`,
      );
    }
    if (!ENTRY_FOLDER_RE.test(name)) {
      throw new Error(
        `Image gallery workspace ${workspacePath}: invalid entry folder "${name}" ` +
          `(expected {YYYYMMDD-hhmmss}).`,
      );
    }
    folders.push(name);
  }
  return folders;
}

async function loadEntryImages(
  entryDir: string,
  relativeEntry: string,
): Promise<GalleryEntryImage[]> {
  const dirents = await fs.readdir(entryDir, { withFileTypes: true });
  const byIndex = new Map<number, string>();

  for (const dirent of dirents) {
    const name = dirent.name;
    if (name.startsWith(".") || name.startsWith("_") || name === "index.md") {
      continue;
    }
    if (!dirent.isFile()) {
      throw new Error(
        `Image gallery ${relativeEntry}: unexpected non-file entry "${name}" ` +
          `(only index.md and image-N.* are allowed).`,
      );
    }

    const match = IMAGE_FILE_RE.exec(name);
    if (!match?.groups) {
      throw new Error(
        `Image gallery ${relativeEntry}: unexpected file "${name}" ` +
          `(expected image-N.<ext> with a common raster extension).`,
      );
    }

    const ext = match.groups.ext.toLowerCase();
    if (!RASTER_EXTENSIONS.has(ext)) {
      throw new Error(
        `Image gallery ${relativeEntry}: unsupported image extension ".${ext}" in "${name}" ` +
          `(allowed: ${[...RASTER_EXTENSIONS].join(", ")}).`,
      );
    }

    const index = Number(match.groups.index);
    if (!Number.isInteger(index) || index < 0) {
      throw new Error(`Image gallery ${relativeEntry}: illegal image index in "${name}".`);
    }
    const existing = byIndex.get(index);
    if (existing !== undefined) {
      throw new Error(
        `Image gallery ${relativeEntry}: duplicate image index ${index} ` +
          `("${path.basename(existing)}" and "${name}").`,
      );
    }
    byIndex.set(index, path.join(entryDir, name));
  }

  if (byIndex.size === 0) {
    throw new Error(
      `Image gallery ${relativeEntry}: no images found (need at least image-0.<ext>).`,
    );
  }

  const indices = [...byIndex.keys()].sort((a, b) => a - b);
  for (let expected = 0; expected < indices.length; expected += 1) {
    if (indices[expected] !== expected) {
      throw new Error(
        `Image gallery ${relativeEntry}: image indices must be contiguous from 0 ` +
          `(missing image-${expected}.*; found indices ${indices.join(", ")}).`,
      );
    }
  }

  return indices.map((index) => {
    const src = byIndex.get(index);
    if (src === undefined) {
      throw new Error(`Image gallery ${relativeEntry}: missing image-${index}.* after validation.`);
    }
    return { src };
  });
}

async function loadEntry(
  workspacePath: string,
  folderName: string,
  parseFrontMatter: ParseFrontMatter,
): Promise<LoadedEntry> {
  const relativeEntry = path.posix.join(path.basename(workspacePath), folderName);
  const entryDir = path.join(workspacePath, folderName);
  const indexPath = path.join(entryDir, "index.md");

  if (!(await pathExists(indexPath))) {
    throw new Error(`Image gallery ${relativeEntry}: missing required index.md.`);
  }
  const fileContent = await fs.readFile(indexPath, "utf8");

  const { frontMatter, content } = await parseMarkdownFile({
    filePath: indexPath,
    fileContent,
    parseFrontMatter,
    removeContentTitle: false,
  });

  const title = parseTitleFrontMatter(frontMatter.title, relativeEntry);
  const {
    date,
    dateMs,
    folderName: expectedFolder,
  } = parseDateFrontMatter(frontMatter.date, relativeEntry);

  if (folderName !== expectedFolder) {
    throw new Error(
      `Image gallery ${relativeEntry}: folder name must match front matter date ` +
        `(expected "${expectedFolder}" for date "${date}").`,
    );
  }

  const images = await loadEntryImages(entryDir, relativeEntry);

  return {
    title,
    date,
    dateMs,
    folderName,
    introduction: content.trim(),
    images,
  };
}

/**
 * Discover and validate an Image Gallery Workspace at an absolute path.
 * Returns entries sorted by `date` descending. Image `src` values are absolute paths.
 */
export async function loadImageGalleryWorkspace(
  workspacePath: string,
  parseFrontMatter: ParseFrontMatter,
): Promise<GalleryEntry[]> {
  const absoluteWorkspace = path.resolve(workspacePath);
  const folderNames = await listEntryFolderNames(absoluteWorkspace);

  const loaded = await Promise.all(
    folderNames.map((folderName) => loadEntry(absoluteWorkspace, folderName, parseFrontMatter)),
  );

  loaded.sort((a, b) => b.dateMs - a.dateMs);

  return loaded.map(({ title, date, introduction, images }) => ({
    title,
    date,
    introduction,
    images,
  }));
}
