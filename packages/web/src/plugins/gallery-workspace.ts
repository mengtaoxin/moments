import fs from "node:fs/promises";
import path from "node:path";
import type { ParseFrontMatter } from "@docusaurus/types";
import { parseMarkdownFile } from "@docusaurus/utils";
import type {
  GameCardEntry,
  GalleryEntryImage,
  SizedImage,
  SongCardEntry,
  TvAnimeCardEntry,
  TvSeriesCardEntry,
} from "@moments/shared";
import { load as loadYaml } from "js-yaml";
import { readRasterImageSize } from "../images/raster-size.ts";

/** Supported per-entry index basenames (exactly one required). */
export const GALLERY_INDEX_NAMES = [
  "index.md",
  "index.mdx",
  "index.yml",
  "index.yaml",
  "index.json",
] as const;

export type GalleryIndexName = (typeof GALLERY_INDEX_NAMES)[number];

/** Card kinds mapped from MDX `card={Identifier}` names. */
export type GalleryCardKind =
  | "ImageCard"
  | "GameCard"
  | "TvAnimeCard"
  | "TvSeriesCard"
  | "SongCard"
  | "WhisperCard";

export type ParsedGalleryIndex = {
  /** Absolute path to the chosen index file. */
  indexPath: string;
  /** Basename among {@link GALLERY_INDEX_NAMES}. */
  indexName: GalleryIndexName;
  /** Parsed front matter / YAML / JSON object. */
  data: Record<string, unknown>;
  /** Markdown/MDX body (empty for YAML/JSON indexes). */
  body: string;
};

/**
 * Build-time handle for an entry Markdown/MDX body that remark/plugins can
 * `require` into a runtime MDX component. Not a React `ComponentType`.
 */
export type GalleryMdxBodySource = {
  /** Posix path of `index.md` / `index.mdx` relative to the workspace root. */
  indexRelativePath: string;
};

/**
 * ImageCard Workspace load result (Node / build time).
 * Downstream injects `introduction` via `require(introductionSource.indexRelativePath).default`.
 */
export type ImageCardWorkspaceEntry = {
  title: string;
  date: string;
  /** Entry folder name `{YYYYMMDD-hhmmss}`. */
  stamp: string;
  images: readonly GalleryEntryImage[];
  /** Present only for Markdown/MDX indexes with a non-empty body. */
  introductionSource?: GalleryMdxBodySource;
};

/**
 * WhisperCard Workspace load result (Node / build time).
 * Downstream injects `body` via `require(bodySource.indexRelativePath).default`.
 * `aboutRefs` are raw author strings. `resolveWhisperCardAbout` turns them into links.
 */
export type WhisperCardWorkspaceEntry = {
  date: string;
  /** In-page anchor id (e.g. stamp folder name). */
  anchorId?: string;
  /**
   * Posix path of the entry index relative to the whisper workspace.
   * Present even when the body is empty, so later errors can name the file.
   */
  indexRelativePath: string;
  /** Present only for Markdown/MDX indexes with a non-empty body. */
  bodySource?: GalleryMdxBodySource;
  /**
   * Raw `about` refs in author order. Not resolved to site links.
   * Omitted when front matter has no `about`.
   */
  aboutRefs?: readonly string[];
};

/** Front matter `date` must be exactly this shape (local wall time, no timezone). */
const DATE_FRONT_MATTER_RE = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/;
/** Stamp entry folder name: `{YYYYMMDD-hhmmss}` (ImageCard / WhisperCard). */
const STAMP_FOLDER_RE = /^(?<stamp>\d{8}-\d{6})$/;
/** WhisperCard year directory: `YYYY`. */
const YEAR_FOLDER_RE = /^\d{4}$/;
/** Image file: `image-N.ext` with N starting at 0. */
const IMAGE_FILE_RE = /^image-(?<index>\d+)\.(?<ext>[a-z0-9]+)$/i;
/** Cover-link card slug folder (GameCard / TvAnimeCard / TvSeriesCard): lowercase kebab. */
const SLUG_FOLDER_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const RASTER_EXTENSIONS = new Set(["png", "jpg", "jpeg", "gif", "webp", "avif"]);

const GALLERY_INDEX_NAME_SET = new Set<string>(GALLERY_INDEX_NAMES);

type LoadedImageCardEntry = ImageCardWorkspaceEntry & {
  dateMs: number;
};

export type CoverLinkCardKind = "GameCard" | "TvAnimeCard" | "TvSeriesCard";

type CoverLinkCardEntry = {
  title: string;
  url: string;
  cover: SizedImage;
  /** Entry folder name. Section id on the collection page. */
  slug: string;
  order?: number;
  date?: string;
};

type LoadedCoverLinkCardEntry = Omit<CoverLinkCardEntry, "slug"> & {
  folderName: string;
  dateMs: number | null;
};

type LoadedWhisperCardEntry = WhisperCardWorkspaceEntry & {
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

async function pathExists(targetPath: string): Promise<boolean> {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Same wall-clock / YAML-Date handling as Whispers / legacy Image Gallery.
 * Unquoted YAML timestamps become Date (UTC of the wall-clock fields);
 * quoted values stay strings and must match YYYY-MM-DD HH:mm:ss.
 */
function parseDateField(
  raw: unknown,
  label: string,
): {
  date: string;
  dateMs: number;
  year: number;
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
      throw new Error(`${label}: "date" is an invalid Date.`);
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
        `${label}: "date" must match YYYY-MM-DD HH:mm:ss (got ${JSON.stringify(raw)}).`,
      );
    }
    year = Number(match[1]);
    month = Number(match[2]);
    day = Number(match[3]);
    hour = Number(match[4]);
    minute = Number(match[5]);
    second = Number(match[6]);
  } else {
    throw new Error(`${label}: "date" is required (YYYY-MM-DD HH:mm:ss string or YAML timestamp).`);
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
    throw new Error(`${label}: "date" is not a valid calendar datetime.`);
  }

  return {
    date: formatWallDate(year, month, day, hour, minute, second),
    dateMs,
    year,
    folderName: folderNameFromParts(year, month, day, hour, minute, second),
  };
}

function parseRequiredString(raw: unknown, field: string, label: string): string {
  if (typeof raw !== "string" || raw.trim() === "") {
    throw new Error(`${label}: "${field}" is required (non-empty string).`);
  }
  return raw.trim();
}

/**
 * Read whisper `about` as a non-empty list of unique trimmed strings, or absent.
 * Does not check that a ref names a real site resource.
 */
function parseWhisperAboutRefs(
  raw: unknown,
  label: string,
  indexRelativePath: string,
): readonly string[] | undefined {
  if (raw === undefined || raw === null) {
    return undefined;
  }

  if (!Array.isArray(raw) || raw.length === 0) {
    throw new Error(
      `${label}: "about" must be a non-empty list of non-empty strings ` +
        `(${indexRelativePath}, got ${JSON.stringify(raw)}).`,
    );
  }

  const refs: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (typeof item !== "string" || item.trim() === "") {
      throw new Error(
        `${label}: "about" must contain only non-empty strings ` +
          `(${indexRelativePath}, got ${JSON.stringify(item)}).`,
      );
    }
    const ref = item.trim();
    if (seen.has(ref)) {
      throw new Error(
        `${label}: "about" contains a duplicate ref ${JSON.stringify(ref)} (${indexRelativePath}).`,
      );
    }
    seen.add(ref);
    refs.push(ref);
  }
  return refs;
}

function parseOptionalOrder(raw: unknown, label: string): number | undefined {
  if (raw === undefined || raw === null) {
    return undefined;
  }
  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    throw new Error(`${label}: "order" must be a finite number when present.`);
  }
  return raw;
}

/**
 * List immediate entry folders under a Gallery Workspace.
 * Allows the page `index.md` / `index.mdx` beside entry directories; rejects other files.
 */
export async function listGalleryEntryFolders(
  workspacePath: string,
  label = "Gallery",
): Promise<string[]> {
  if (!(await pathExists(workspacePath))) {
    throw new Error(`${label} workspace not found: ${workspacePath}`);
  }

  const dirents = await fs.readdir(workspacePath, { withFileTypes: true });
  const folders: string[] = [];

  for (const dirent of dirents) {
    const name = dirent.name;
    if (name.startsWith(".") || name.startsWith("_")) {
      continue;
    }
    if (!dirent.isDirectory()) {
      if (name === "index.md" || name === "index.mdx") {
        continue;
      }
      throw new Error(
        `${label} workspace ${workspacePath}: unexpected file ${name} ` +
          `(expected only entry folders, plus optional page index.md/mdx).`,
      );
    }
    folders.push(name);
  }

  return folders;
}

/**
 * Locate the single `index.*` in an entry directory.
 * Zero or multiple matches → Error including the entry path.
 */
export async function findUniqueGalleryIndex(
  entryDir: string,
  label: string,
): Promise<{ indexPath: string; indexName: GalleryIndexName }> {
  const dirents = await fs.readdir(entryDir, { withFileTypes: true });
  const matches: GalleryIndexName[] = [];

  for (const dirent of dirents) {
    if (!dirent.isFile()) {
      continue;
    }
    if (GALLERY_INDEX_NAME_SET.has(dirent.name)) {
      matches.push(dirent.name as GalleryIndexName);
    }
  }

  if (matches.length === 0) {
    throw new Error(
      `${label}: missing index file (expected exactly one of ${GALLERY_INDEX_NAMES.join(", ")}).`,
    );
  }
  if (matches.length > 1) {
    throw new Error(
      `${label}: multiple index files (${matches.join(", ")}); expected exactly one.`,
    );
  }

  const indexName = matches[0];
  if (indexName === undefined) {
    throw new Error(`${label}: missing index file after validation.`);
  }

  return {
    indexPath: path.join(entryDir, indexName),
    indexName,
  };
}

/**
 * Parse an entry `index.md|mdx|yml|yaml|json` into data + optional markdown body.
 */
export async function parseGalleryIndex(
  indexPath: string,
  indexName: GalleryIndexName,
  parseFrontMatter: ParseFrontMatter,
  label: string,
): Promise<ParsedGalleryIndex> {
  const fileContent = await fs.readFile(indexPath, "utf8");

  if (indexName === "index.md" || indexName === "index.mdx") {
    const { frontMatter, content } = await parseMarkdownFile({
      filePath: indexPath,
      fileContent,
      parseFrontMatter,
      removeContentTitle: false,
    });
    if (!isPlainObject(frontMatter)) {
      throw new Error(`${label}: index front matter must be a mapping object.`);
    }
    return {
      indexPath,
      indexName,
      data: frontMatter,
      body: content.trim(),
    };
  }

  if (indexName === "index.json") {
    let parsed: unknown;
    try {
      parsed = JSON.parse(fileContent) as unknown;
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new Error(`${label}: invalid JSON index (${detail}).`, {
        cause: error,
      });
    }
    if (!isPlainObject(parsed)) {
      throw new Error(`${label}: JSON index must be an object.`);
    }
    return {
      indexPath,
      indexName,
      data: parsed,
      body: "",
    };
  }

  // index.yml / index.yaml
  let parsedYaml: unknown;
  try {
    parsedYaml = loadYaml(fileContent);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`${label}: invalid YAML index (${detail}).`, {
      cause: error,
    });
  }
  if (!isPlainObject(parsedYaml)) {
    throw new Error(`${label}: YAML index must be a mapping object.`);
  }
  return {
    indexPath,
    indexName,
    data: parsedYaml,
    body: "",
  };
}

function isGalleryIndexFileName(name: string): boolean {
  return GALLERY_INDEX_NAME_SET.has(name);
}

/**
 * Resolve a relative asset path declared in index data against the entry directory.
 * Returns an absolute filesystem path after existence checks.
 */
export async function resolveEntryAssetPath(
  entryDir: string,
  relativeAsset: string,
  field: string,
  label: string,
): Promise<string> {
  if (path.isAbsolute(relativeAsset)) {
    throw new Error(
      `${label}: "${field}" must be a relative path (got absolute ${JSON.stringify(relativeAsset)}).`,
    );
  }

  const resolved = path.resolve(entryDir, relativeAsset);
  const relativeToEntry = path.relative(entryDir, resolved);
  if (relativeToEntry.startsWith("..") || path.isAbsolute(relativeToEntry)) {
    throw new Error(
      `${label}: "${field}" must stay inside the entry folder (got ${JSON.stringify(relativeAsset)}).`,
    );
  }

  if (!(await pathExists(resolved))) {
    throw new Error(
      `${label}: "${field}" file not found at ${relativeAsset} (resolved ${resolved}).`,
    );
  }

  const stat = await fs.stat(resolved);
  if (!stat.isFile()) {
    throw new Error(`${label}: "${field}" must point to a file (got ${resolved}).`);
  }

  return resolved;
}

/**
 * Convert an absolute asset path into a posix path relative to `workspacePath`
 * (for remark to join / require later).
 */
export function assetPathRelativeToWorkspace(
  workspacePath: string,
  absoluteAssetPath: string,
): string {
  const relative = path.relative(workspacePath, absoluteAssetPath);
  const posixRelative = relative.split(path.sep).join("/");
  if (posixRelative.startsWith("..") || path.isAbsolute(posixRelative)) {
    throw new Error(`Gallery asset ${absoluteAssetPath} is outside workspace ${workspacePath}.`);
  }
  return posixRelative;
}

/**
 * Build-time MDX body source when the index is Markdown/MDX with non-empty body.
 * YAML/JSON indexes and empty bodies yield `undefined` (no injection).
 */
export function galleryMdxBodySourceFromParsed(
  workspacePath: string,
  parsed: ParsedGalleryIndex,
): GalleryMdxBodySource | undefined {
  if (parsed.indexName !== "index.md" && parsed.indexName !== "index.mdx") {
    return undefined;
  }
  if (parsed.body.trim() === "") {
    return undefined;
  }
  return {
    indexRelativePath: assetPathRelativeToWorkspace(workspacePath, parsed.indexPath),
  };
}

async function loadImageCardImages(
  entryDir: string,
  workspacePath: string,
  label: string,
): Promise<GalleryEntryImage[]> {
  const dirents = await fs.readdir(entryDir, { withFileTypes: true });
  const byIndex = new Map<number, string>();

  for (const dirent of dirents) {
    const name = dirent.name;
    if (name.startsWith(".") || name.startsWith("_") || isGalleryIndexFileName(name)) {
      continue;
    }
    if (!dirent.isFile()) {
      throw new Error(
        `${label}: unexpected non-file entry "${name}" ` +
          `(only index.* and image-N.* are allowed).`,
      );
    }

    const match = IMAGE_FILE_RE.exec(name);
    if (!match?.groups) {
      throw new Error(
        `${label}: unexpected file "${name}" ` +
          `(expected image-N.<ext> with a common raster extension).`,
      );
    }

    const ext = match.groups.ext.toLowerCase();
    if (!RASTER_EXTENSIONS.has(ext)) {
      throw new Error(
        `${label}: unsupported image extension ".${ext}" in "${name}" ` +
          `(allowed: ${[...RASTER_EXTENSIONS].join(", ")}).`,
      );
    }

    const index = Number(match.groups.index);
    if (!Number.isInteger(index) || index < 0) {
      throw new Error(`${label}: illegal image index in "${name}".`);
    }
    const existing = byIndex.get(index);
    if (existing !== undefined) {
      throw new Error(
        `${label}: duplicate image index ${index} ` +
          `("${path.basename(existing)}" and "${name}").`,
      );
    }
    byIndex.set(index, path.join(entryDir, name));
  }

  if (byIndex.size === 0) {
    throw new Error(`${label}: no images found (need at least image-0.<ext>).`);
  }

  const indices = [...byIndex.keys()].sort((a, b) => a - b);
  for (let expected = 0; expected < indices.length; expected += 1) {
    if (indices[expected] !== expected) {
      throw new Error(
        `${label}: image indices must be contiguous from 0 ` +
          `(missing image-${expected}.*; found indices ${indices.join(", ")}).`,
      );
    }
  }

  return Promise.all(
    indices.map(async (index) => {
      const absoluteSrc = byIndex.get(index);
      if (absoluteSrc === undefined) {
        throw new Error(`${label}: missing image-${index}.* after validation.`);
      }
      const { width, height } = await readRasterImageSize(absoluteSrc);
      return {
        src: assetPathRelativeToWorkspace(workspacePath, absoluteSrc),
        width,
        height,
      };
    }),
  );
}

async function loadImageCardEntry(
  workspacePath: string,
  folderName: string,
  parseFrontMatter: ParseFrontMatter,
): Promise<LoadedImageCardEntry> {
  const relativeEntry = path.posix.join(path.basename(workspacePath), folderName);
  const label = `ImageCard ${relativeEntry}`;
  const entryDir = path.join(workspacePath, folderName);

  if (!STAMP_FOLDER_RE.test(folderName)) {
    throw new Error(
      `ImageCard workspace ${workspacePath}: invalid entry folder "${folderName}" ` +
        `(expected {YYYYMMDD-hhmmss}).`,
    );
  }

  const { indexPath, indexName } = await findUniqueGalleryIndex(entryDir, label);
  const parsed = await parseGalleryIndex(indexPath, indexName, parseFrontMatter, label);

  const title = parseRequiredString(parsed.data.title, "title", label);
  const { date, dateMs, folderName: expectedFolder } = parseDateField(parsed.data.date, label);

  if (folderName !== expectedFolder) {
    throw new Error(
      `${label}: folder name must match "date" ` +
        `(expected "${expectedFolder}" for date "${date}").`,
    );
  }

  const images = await loadImageCardImages(entryDir, workspacePath, label);
  const introductionSource = galleryMdxBodySourceFromParsed(workspacePath, parsed);

  const entry: LoadedImageCardEntry = {
    title,
    date,
    dateMs,
    stamp: folderName,
    images,
  };
  if (introductionSource !== undefined) {
    entry.introductionSource = introductionSource;
  }
  return entry;
}

export type ImageCardEntryFile = {
  title: string;
  /** Entry folder name `{YYYYMMDD-hhmmss}`. */
  stamp: string;
  /** Absolute filesystem path of `image-0`. */
  imageAbsolutePath: string;
};

/**
 * Load one ImageCard entry by stamp folder.
 * `imageAbsolutePath` is absolute so a later step can `require` it.
 */
export async function loadImageCardEntryFile(
  workspacePath: string,
  folderName: string,
  parseFrontMatter: ParseFrontMatter,
): Promise<ImageCardEntryFile> {
  const absoluteWorkspace = path.resolve(workspacePath);
  const loaded = await loadImageCardEntry(absoluteWorkspace, folderName, parseFrontMatter);
  const first = loaded.images[0];
  if (first === undefined) {
    throw new Error(`ImageCard ${folderName}: no images found (need at least image-0.<ext>).`);
  }
  return {
    title: loaded.title,
    stamp: loaded.stamp,
    imageAbsolutePath: path.resolve(absoluteWorkspace, first.src),
  };
}

/**
 * Discover ImageCard entries under a Workspace.
 * Image `src` values are posix paths relative to the workspace root.
 * Non-empty Markdown/MDX bodies expose {@link ImageCardWorkspaceEntry.introductionSource}
 * (relative index path for `require`); empty/YAML/JSON bodies omit it.
 * Sorted by `date` descending.
 */
export async function loadImageCardWorkspace(
  workspacePath: string,
  parseFrontMatter: ParseFrontMatter,
): Promise<ImageCardWorkspaceEntry[]> {
  const absoluteWorkspace = path.resolve(workspacePath);
  const folderNames = await listGalleryEntryFolders(absoluteWorkspace, "ImageCard");

  const loaded = await Promise.all(
    folderNames.map((folderName) =>
      loadImageCardEntry(absoluteWorkspace, folderName, parseFrontMatter),
    ),
  );

  loaded.sort((a, b) => b.dateMs - a.dateMs);

  return loaded.map(({ title, date, stamp, images, introductionSource }) => {
    const entry: ImageCardWorkspaceEntry = { title, date, stamp, images };
    if (introductionSource !== undefined) {
      entry.introductionSource = introductionSource;
    }
    return entry;
  });
}

function slugExample(cardKind: CoverLinkCardKind): string {
  switch (cardKind) {
    case "GameCard":
      return "raging-loop";
    case "TvAnimeCard":
      return "your-lie-in-april";
    case "TvSeriesCard":
      return "friends";
    default: {
      const unexpected: never = cardKind;
      return String(unexpected);
    }
  }
}

async function loadCoverLinkCardEntry(
  cardKind: CoverLinkCardKind,
  workspacePath: string,
  folderName: string,
  parseFrontMatter: ParseFrontMatter,
): Promise<LoadedCoverLinkCardEntry> {
  const relativeEntry = path.posix.join(path.basename(workspacePath), folderName);
  const label = `${cardKind} ${relativeEntry}`;
  const entryDir = path.join(workspacePath, folderName);

  if (!SLUG_FOLDER_RE.test(folderName)) {
    throw new Error(
      `${cardKind} workspace ${workspacePath}: invalid entry folder "${folderName}" ` +
        `(expected lowercase kebab slug, e.g. ${slugExample(cardKind)}).`,
    );
  }

  const { indexPath, indexName } = await findUniqueGalleryIndex(entryDir, label);
  const parsed = await parseGalleryIndex(indexPath, indexName, parseFrontMatter, label);

  const title = parseRequiredString(parsed.data.title, "title", label);
  const url = parseRequiredString(parsed.data.url, "url", label);
  const coverRelative = parseRequiredString(parsed.data.cover, "cover", label);
  const order = parseOptionalOrder(parsed.data.order, label);

  let date: string | undefined;
  let dateMs: number | null = null;
  if (parsed.data.date !== undefined && parsed.data.date !== null) {
    const parsedDate = parseDateField(parsed.data.date, label);
    date = parsedDate.date;
    dateMs = parsedDate.dateMs;
  }

  const absoluteCover = await resolveEntryAssetPath(entryDir, coverRelative, "cover", label);
  const coverExt = path.extname(absoluteCover).slice(1).toLowerCase();
  if (!RASTER_EXTENSIONS.has(coverExt)) {
    throw new Error(
      `${label}: unsupported cover extension ".${coverExt}" ` +
        `(allowed: ${[...RASTER_EXTENSIONS].join(", ")}).`,
    );
  }

  const { width, height } = await readRasterImageSize(absoluteCover);
  const cover: SizedImage = {
    src: assetPathRelativeToWorkspace(workspacePath, absoluteCover),
    width,
    height,
  };

  const entry: LoadedCoverLinkCardEntry = {
    title,
    url,
    cover,
    folderName,
    dateMs,
  };
  if (order !== undefined) {
    entry.order = order;
  }
  if (date !== undefined) {
    entry.date = date;
  }
  return entry;
}

export type CoverLinkEntryFile = {
  title: string;
  /** Entry folder name. Section id on the collection page. */
  slug: string;
  /** Absolute filesystem path of the cover image. */
  coverAbsolutePath: string;
};

/**
 * Load one GameCard, TvAnimeCard, or TvSeriesCard entry by slug folder.
 * `coverAbsolutePath` is absolute so a later step can `require` it.
 */
export async function loadCoverLinkEntry(
  cardKind: CoverLinkCardKind,
  workspacePath: string,
  folderName: string,
  parseFrontMatter: ParseFrontMatter,
): Promise<CoverLinkEntryFile> {
  const absoluteWorkspace = path.resolve(workspacePath);
  const loaded = await loadCoverLinkCardEntry(
    cardKind,
    absoluteWorkspace,
    folderName,
    parseFrontMatter,
  );
  return {
    title: loaded.title,
    slug: loaded.folderName,
    coverAbsolutePath: path.resolve(absoluteWorkspace, loaded.cover.src),
  };
}

function compareCoverLinkCardEntries(
  a: LoadedCoverLinkCardEntry,
  b: LoadedCoverLinkCardEntry,
): number {
  const aHasOrder = a.order !== undefined;
  const bHasOrder = b.order !== undefined;
  if (aHasOrder && bHasOrder) {
    const orderDiff = (a.order ?? 0) - (b.order ?? 0);
    if (orderDiff !== 0) {
      return orderDiff;
    }
  } else if (aHasOrder !== bHasOrder) {
    return aHasOrder ? -1 : 1;
  }

  const aHasDate = a.dateMs !== null;
  const bHasDate = b.dateMs !== null;
  if (aHasDate && bHasDate) {
    const dateDiff = (b.dateMs ?? 0) - (a.dateMs ?? 0);
    if (dateDiff !== 0) {
      return dateDiff;
    }
  } else if (aHasDate !== bHasDate) {
    return aHasDate ? -1 : 1;
  }

  return a.folderName.localeCompare(b.folderName);
}

function toCoverLinkCardEntry(loaded: LoadedCoverLinkCardEntry): CoverLinkCardEntry {
  const entry: CoverLinkCardEntry = {
    title: loaded.title,
    url: loaded.url,
    cover: loaded.cover,
    slug: loaded.folderName,
  };
  if (loaded.order !== undefined) {
    entry.order = loaded.order;
  }
  if (loaded.date !== undefined) {
    entry.date = loaded.date;
  }
  return entry;
}

/**
 * Discover GameCard, TvAnimeCard, or TvSeriesCard entries under a Workspace.
 * `cover` values are posix paths relative to the workspace root.
 * Sort: optional `order` asc, then optional `date` desc, else stable by slug.
 */
async function loadCoverLinkCardWorkspace(
  cardKind: CoverLinkCardKind,
  workspacePath: string,
  parseFrontMatter: ParseFrontMatter,
): Promise<CoverLinkCardEntry[]> {
  const absoluteWorkspace = path.resolve(workspacePath);
  const folderNames = await listGalleryEntryFolders(absoluteWorkspace, cardKind);

  const loaded = await Promise.all(
    folderNames.map((folderName) =>
      loadCoverLinkCardEntry(cardKind, absoluteWorkspace, folderName, parseFrontMatter),
    ),
  );

  loaded.sort(compareCoverLinkCardEntries);
  return loaded.map(toCoverLinkCardEntry);
}

/**
 * Discover GameCard entries under a Workspace.
 * `cover` values are posix paths relative to the workspace root.
 * Sort: optional `order` asc, then optional `date` desc, else stable by slug.
 */
export async function loadGameCardWorkspace(
  workspacePath: string,
  parseFrontMatter: ParseFrontMatter,
): Promise<GameCardEntry[]> {
  return loadCoverLinkCardWorkspace("GameCard", workspacePath, parseFrontMatter);
}

/** Spotify open track URL: `https://open.spotify.com/track/<id>` with optional query. */
const SPOTIFY_TRACK_PATH_RE = /^\/track\/([A-Za-z0-9]+)$/;

function parseSpotifyTrackUrl(raw: string, label: string): string {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch (error) {
    throw new Error(
      `${label}: "url" must be a Spotify track URL ` +
        `(https://open.spotify.com/track/<id>, got ${JSON.stringify(raw)}).`,
      { cause: error },
    );
  }
  if (
    parsed.protocol !== "https:" ||
    parsed.hostname !== "open.spotify.com" ||
    !SPOTIFY_TRACK_PATH_RE.test(parsed.pathname)
  ) {
    throw new Error(
      `${label}: "url" must be a Spotify track URL ` +
        `(https://open.spotify.com/track/<id>, got ${JSON.stringify(raw)}).`,
    );
  }
  return raw;
}

function parseOptionalAuthor(raw: unknown, label: string): string | undefined {
  if (raw === undefined || raw === null) {
    return undefined;
  }
  if (typeof raw !== "string" || raw.trim() === "") {
    throw new Error(`${label}: "author" must be a non-empty string when present.`);
  }
  return raw.trim();
}

type LoadedSongCardEntry = Omit<SongCardEntry, "slug" | "hostIcon" | "linkLabel"> & {
  folderName: string;
  dateMs: number | null;
};

async function loadSongCardFolderEntry(
  workspacePath: string,
  folderName: string,
  parseFrontMatter: ParseFrontMatter,
): Promise<LoadedSongCardEntry> {
  const relativeEntry = path.posix.join(path.basename(workspacePath), folderName);
  const label = `SongCard ${relativeEntry}`;
  const entryDir = path.join(workspacePath, folderName);

  if (!SLUG_FOLDER_RE.test(folderName)) {
    throw new Error(
      `SongCard workspace ${workspacePath}: invalid entry folder "${folderName}" ` +
        `(expected lowercase kebab slug, e.g. again).`,
    );
  }

  const { indexPath, indexName } = await findUniqueGalleryIndex(entryDir, label);
  const parsed = await parseGalleryIndex(indexPath, indexName, parseFrontMatter, label);

  const title = parseRequiredString(parsed.data.title, "title", label);
  const url = parseSpotifyTrackUrl(parseRequiredString(parsed.data.url, "url", label), label);
  const coverRelative = parseRequiredString(parsed.data.cover, "cover", label);
  const author = parseOptionalAuthor(parsed.data.author, label);
  const order = parseOptionalOrder(parsed.data.order, label);

  let date: string | undefined;
  let dateMs: number | null = null;
  if (parsed.data.date !== undefined && parsed.data.date !== null) {
    const parsedDate = parseDateField(parsed.data.date, label);
    date = parsedDate.date;
    dateMs = parsedDate.dateMs;
  }

  const absoluteCover = await resolveEntryAssetPath(entryDir, coverRelative, "cover", label);
  const coverExt = path.extname(absoluteCover).slice(1).toLowerCase();
  if (!RASTER_EXTENSIONS.has(coverExt)) {
    throw new Error(
      `${label}: unsupported cover extension ".${coverExt}" ` +
        `(allowed: ${[...RASTER_EXTENSIONS].join(", ")}).`,
    );
  }

  const { width, height } = await readRasterImageSize(absoluteCover);
  const cover: SizedImage = {
    src: assetPathRelativeToWorkspace(workspacePath, absoluteCover),
    width,
    height,
  };

  const entry: LoadedSongCardEntry = {
    title,
    url,
    cover,
    folderName,
    dateMs,
  };
  if (author !== undefined) {
    entry.author = author;
  }
  if (order !== undefined) {
    entry.order = order;
  }
  if (date !== undefined) {
    entry.date = date;
  }
  return entry;
}

export type SongCardEntryFile = {
  title: string;
  /** Entry folder name. Section id on the songs page. */
  slug: string;
  /** Absolute filesystem path of the cover image. */
  coverAbsolutePath: string;
};

/**
 * Load one SongCard entry by slug folder.
 * `coverAbsolutePath` is absolute so a later step can `require` it.
 */
export async function loadSongCardEntry(
  workspacePath: string,
  folderName: string,
  parseFrontMatter: ParseFrontMatter,
): Promise<SongCardEntryFile> {
  const absoluteWorkspace = path.resolve(workspacePath);
  const loaded = await loadSongCardFolderEntry(absoluteWorkspace, folderName, parseFrontMatter);
  return {
    title: loaded.title,
    slug: loaded.folderName,
    coverAbsolutePath: path.resolve(absoluteWorkspace, loaded.cover.src),
  };
}

function compareSongCardEntries(a: LoadedSongCardEntry, b: LoadedSongCardEntry): number {
  return compareCoverLinkCardEntries(
    {
      title: a.title,
      url: a.url,
      cover: a.cover,
      folderName: a.folderName,
      dateMs: a.dateMs,
      order: a.order,
      date: a.date,
    },
    {
      title: b.title,
      url: b.url,
      cover: b.cover,
      folderName: b.folderName,
      dateMs: b.dateMs,
      order: b.order,
      date: b.date,
    },
  );
}

function toSongCardEntry(loaded: LoadedSongCardEntry): SongCardEntry {
  const entry: SongCardEntry = {
    title: loaded.title,
    url: loaded.url,
    cover: loaded.cover,
    slug: loaded.folderName,
  };
  if (loaded.author !== undefined) {
    entry.author = loaded.author;
  }
  if (loaded.order !== undefined) {
    entry.order = loaded.order;
  }
  if (loaded.date !== undefined) {
    entry.date = loaded.date;
  }
  return entry;
}

/**
 * Discover SongCard entries under a Workspace.
 * `cover` values are posix paths relative to the workspace root.
 * `url` must be a Spotify track open URL.
 * Sort: optional `order` asc, then optional `date` desc, else stable by slug.
 */
export async function loadSongCardWorkspace(
  workspacePath: string,
  parseFrontMatter: ParseFrontMatter,
): Promise<SongCardEntry[]> {
  const absoluteWorkspace = path.resolve(workspacePath);
  const folderNames = await listGalleryEntryFolders(absoluteWorkspace, "SongCard");

  const loaded = await Promise.all(
    folderNames.map((folderName) =>
      loadSongCardFolderEntry(absoluteWorkspace, folderName, parseFrontMatter),
    ),
  );

  loaded.sort(compareSongCardEntries);
  return loaded.map(toSongCardEntry);
}

/**
 * Discover TvAnimeCard entries under a Workspace.
 * Same slug + title/url/cover contract as GameCard.
 * Sort: optional `order` asc, then optional `date` desc, else stable by slug.
 */
export async function loadTvAnimeCardWorkspace(
  workspacePath: string,
  parseFrontMatter: ParseFrontMatter,
): Promise<TvAnimeCardEntry[]> {
  return loadCoverLinkCardWorkspace("TvAnimeCard", workspacePath, parseFrontMatter);
}

/**
 * Discover TvSeriesCard entries under a Workspace.
 * Same slug + title/url/cover contract as TvAnimeCard.
 * Sort: optional `order` asc, then optional `date` desc, else stable by slug.
 */
export async function loadTvSeriesCardWorkspace(
  workspacePath: string,
  parseFrontMatter: ParseFrontMatter,
): Promise<TvSeriesCardEntry[]> {
  return loadCoverLinkCardWorkspace("TvSeriesCard", workspacePath, parseFrontMatter);
}

async function loadWhisperCardEntry(
  workspacePath: string,
  yearFolder: string,
  stampFolder: string,
  parseFrontMatter: ParseFrontMatter,
): Promise<LoadedWhisperCardEntry> {
  const relativeEntry = path.posix.join(path.basename(workspacePath), yearFolder, stampFolder);
  const label = `WhisperCard ${relativeEntry}`;
  const entryDir = path.join(workspacePath, yearFolder, stampFolder);

  if (!STAMP_FOLDER_RE.test(stampFolder)) {
    throw new Error(
      `${label}: invalid entry folder "${stampFolder}" (expected {YYYYMMDD-hhmmss}).`,
    );
  }

  const { indexPath, indexName } = await findUniqueGalleryIndex(entryDir, label);
  const parsed = await parseGalleryIndex(indexPath, indexName, parseFrontMatter, label);

  const {
    date,
    dateMs,
    year: dateYear,
    folderName: expectedFolder,
  } = parseDateField(parsed.data.date, label);

  if (Number(yearFolder) !== dateYear) {
    throw new Error(`${label}: directory year ${yearFolder} does not match date year ${dateYear}.`);
  }

  if (stampFolder !== expectedFolder) {
    throw new Error(
      `${label}: folder name must match "date" ` +
        `(expected "${expectedFolder}" for date "${date}").`,
    );
  }

  const bodySource = galleryMdxBodySourceFromParsed(workspacePath, parsed);
  const indexRelativePath = assetPathRelativeToWorkspace(workspacePath, parsed.indexPath);
  const aboutRefs = parseWhisperAboutRefs(parsed.data.about, label, indexRelativePath);

  const entry: LoadedWhisperCardEntry = {
    date,
    dateMs,
    folderName: stampFolder,
    anchorId: stampFolder,
    indexRelativePath,
  };
  if (bodySource !== undefined) {
    entry.bodySource = bodySource;
  }
  if (aboutRefs !== undefined) {
    entry.aboutRefs = aboutRefs;
  }
  return entry;
}

/**
 * Discover WhisperCard entries under a Workspace.
 * Layout: `<year>/{YYYYMMDD-hhmmss}/index.*` (year + stamp must match `date`).
 * Only `date` is required. Every entry exposes
 * {@link WhisperCardWorkspaceEntry.indexRelativePath}. Non-empty Markdown/MDX
 * bodies also expose {@link WhisperCardWorkspaceEntry.bodySource}. A legal
 * `about` list is kept as {@link WhisperCardWorkspaceEntry.aboutRefs}; refs
 * are not resolved here. Sorted by date descending. Callers that inject cards
 * resolve `aboutRefs` afterwards.
 */
export async function loadWhisperCardWorkspace(
  workspacePath: string,
  parseFrontMatter: ParseFrontMatter,
): Promise<WhisperCardWorkspaceEntry[]> {
  const absoluteWorkspace = path.resolve(workspacePath);
  const yearFolderNames = await listGalleryEntryFolders(absoluteWorkspace, "WhisperCard");

  for (const yearFolder of yearFolderNames) {
    if (!YEAR_FOLDER_RE.test(yearFolder)) {
      throw new Error(
        `WhisperCard workspace ${absoluteWorkspace}: invalid year folder "${yearFolder}" ` +
          `(expected YYYY).`,
      );
    }
  }

  const loadedByYear = await Promise.all(
    yearFolderNames.map(async (yearFolder) => {
      const yearPath = path.join(absoluteWorkspace, yearFolder);
      const stampFolders = await listGalleryEntryFolders(
        yearPath,
        `WhisperCard ${path.posix.join(path.basename(absoluteWorkspace), yearFolder)}`,
      );
      return Promise.all(
        stampFolders.map((stampFolder) =>
          loadWhisperCardEntry(absoluteWorkspace, yearFolder, stampFolder, parseFrontMatter),
        ),
      );
    }),
  );

  const loaded = loadedByYear.flat();
  loaded.sort((a, b) => b.dateMs - a.dateMs);

  return loaded.map(({ date, bodySource, anchorId, indexRelativePath, aboutRefs }) => {
    const entry: WhisperCardWorkspaceEntry = { date, indexRelativePath };
    if (anchorId !== undefined) {
      entry.anchorId = anchorId;
    }
    if (bodySource !== undefined) {
      entry.bodySource = bodySource;
    }
    if (aboutRefs !== undefined) {
      entry.aboutRefs = aboutRefs;
    }
    return entry;
  });
}

export type GalleryWorkspaceEntries = {
  ImageCard: ImageCardWorkspaceEntry[];
  GameCard: GameCardEntry[];
  TvAnimeCard: TvAnimeCardEntry[];
  TvSeriesCard: TvSeriesCardEntry[];
  SongCard: SongCardEntry[];
  WhisperCard: WhisperCardWorkspaceEntry[];
};

/**
 * Load a Gallery Workspace for the given card kind.
 * Asset / MDX body fields are workspace-relative posix path strings for require injection.
 */
export async function loadGalleryWorkspace<K extends GalleryCardKind>(
  workspacePath: string,
  cardKind: K,
  parseFrontMatter: ParseFrontMatter,
): Promise<GalleryWorkspaceEntries[K]> {
  switch (cardKind) {
    case "ImageCard":
      return (await loadImageCardWorkspace(
        workspacePath,
        parseFrontMatter,
      )) as GalleryWorkspaceEntries[K];
    case "GameCard":
      return (await loadGameCardWorkspace(
        workspacePath,
        parseFrontMatter,
      )) as GalleryWorkspaceEntries[K];
    case "TvAnimeCard":
      return (await loadTvAnimeCardWorkspace(
        workspacePath,
        parseFrontMatter,
      )) as GalleryWorkspaceEntries[K];
    case "TvSeriesCard":
      return (await loadTvSeriesCardWorkspace(
        workspacePath,
        parseFrontMatter,
      )) as GalleryWorkspaceEntries[K];
    case "SongCard":
      return (await loadSongCardWorkspace(
        workspacePath,
        parseFrontMatter,
      )) as GalleryWorkspaceEntries[K];
    case "WhisperCard":
      return (await loadWhisperCardWorkspace(
        workspacePath,
        parseFrontMatter,
      )) as GalleryWorkspaceEntries[K];
    default: {
      const unexpected: never = cardKind;
      throw new Error(`Unknown Gallery card kind: ${String(unexpected)}`);
    }
  }
}
