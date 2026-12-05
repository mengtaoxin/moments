import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { load as loadYaml } from "js-yaml";
import { readRasterImageSize } from "../images/raster-size.ts";

/** `packages/contents/host-infos` — hostname marks for cover-card links. */
export const hostInfosDirectory = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../contents/host-infos",
);

const INDEX_NAME = "index.yml";
const INDEX_LABEL = "host-infos/index.yml";

/** Raster icons, same set as gallery covers. SVG stays out so the asset loader does not turn it into a component. */
const RASTER_EXTENSIONS = new Set(["png", "jpg", "jpeg", "gif", "webp", "avif"]);

/**
 * Hostname with at least one dot. No scheme, path, or port.
 * Matched case-insensitively against the URL host and its subdomains.
 */
const HOST_PATTERN =
  /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

export type HostInfo = {
  /** Lowercase hostname from the catalog. */
  host: string;
  /** Absolute path of the icon file. */
  iconPath: string;
  /** Intrinsic pixel width of the icon (from the file). */
  width: number;
  /** Intrinsic pixel height of the icon (from the file). */
  height: number;
};

export type HostLinkMark = HostInfo & {
  /** Accessible name for the mark beside a cover-card title. */
  label: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hostname(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
}

function isHost(host: string, root: string): boolean {
  return host === root || host.endsWith(`.${root}`);
}

function parseHost(value: unknown, index: number): string {
  if (typeof value !== "string") {
    throw new Error(`${INDEX_LABEL}[${index}].host must be a hostname`);
  }
  const host = value.trim().toLowerCase();
  if (!HOST_PATTERN.test(host)) {
    throw new Error(
      `${INDEX_LABEL}[${index}].host must be a hostname without a scheme or path ` +
        `(got ${JSON.stringify(value)})`,
    );
  }
  return host;
}

async function resolveIcon(directory: string, value: unknown, index: number): Promise<string> {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${INDEX_LABEL}[${index}].icon must be a relative raster path`);
  }
  if (path.isAbsolute(value)) {
    throw new Error(
      `${INDEX_LABEL}[${index}].icon must be a relative path (got absolute ${JSON.stringify(value)})`,
    );
  }

  const resolved = path.resolve(directory, value);
  const relativeToDir = path.relative(directory, resolved);
  if (relativeToDir.startsWith("..") || path.isAbsolute(relativeToDir)) {
    throw new Error(
      `${INDEX_LABEL}[${index}].icon must stay inside the host-infos folder ` +
        `(got ${JSON.stringify(value)})`,
    );
  }

  let stat: Awaited<ReturnType<typeof fs.stat>>;
  try {
    stat = await fs.stat(resolved);
  } catch (error) {
    throw new Error(
      `${INDEX_LABEL}[${index}].icon file not found at ${value} (resolved ${resolved})`,
      { cause: error },
    );
  }
  if (!stat.isFile()) {
    throw new Error(`${INDEX_LABEL}[${index}].icon must point to a file (got ${resolved})`);
  }

  const extension = path.extname(resolved).slice(1).toLowerCase();
  if (!RASTER_EXTENSIONS.has(extension)) {
    throw new Error(
      `${INDEX_LABEL}[${index}].icon has unsupported extension ".${extension}" ` +
        `(allowed: ${[...RASTER_EXTENSIONS].join(", ")})`,
    );
  }
  return resolved;
}

/**
 * Read `index.yml` from a host-infos directory.
 * Entries keep file order. Duplicate hosts fail the load.
 */
export async function loadHostInfos(directory: string): Promise<HostInfo[]> {
  const indexPath = path.join(directory, INDEX_NAME);
  let raw: string;
  try {
    raw = await fs.readFile(indexPath, "utf8");
  } catch (error) {
    throw new Error(`${INDEX_LABEL} not found at ${indexPath}`, { cause: error });
  }

  let parsed: unknown;
  try {
    parsed = loadYaml(raw);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`${INDEX_LABEL} is invalid YAML (${detail})`, { cause: error });
  }
  if (!Array.isArray(parsed)) {
    throw new Error(`${INDEX_LABEL} must be a list of { host, icon } entries`);
  }

  const pending: { host: string; icon: unknown; index: number }[] = [];
  const seen = new Set<string>();
  for (let index = 0; index < parsed.length; index += 1) {
    const entry = parsed[index];
    if (!isRecord(entry)) {
      throw new Error(`${INDEX_LABEL}[${index}] must be an object`);
    }
    for (const key of Object.keys(entry)) {
      if (key !== "host" && key !== "icon") {
        throw new Error(`${INDEX_LABEL}[${index}] has unknown field ${JSON.stringify(key)}`);
      }
    }
    const host = parseHost(entry.host, index);
    if (seen.has(host)) {
      throw new Error(`${INDEX_LABEL}: duplicate host ${JSON.stringify(host)}`);
    }
    seen.add(host);
    pending.push({ host, icon: entry.icon, index });
  }

  return Promise.all(
    pending.map(async (entry) => {
      const iconPath = await resolveIcon(directory, entry.icon, entry.index);
      const { width, height } = await readRasterImageSize(iconPath);
      return {
        host: entry.host,
        iconPath,
        width,
        height,
      };
    }),
  );
}

/**
 * Longest catalog host that equals `url`'s hostname or is a parent of it.
 * `notimdb.com` does not match `imdb.com`. An unparseable URL matches nothing.
 */
export function matchHostInfo(url: string, infos: readonly HostInfo[]): HostLinkMark | null {
  const host = hostname(url);
  if (!host) {
    return null;
  }

  let best: HostInfo | null = null;
  for (const info of infos) {
    if (!isHost(host, info.host)) {
      continue;
    }
    if (!best || info.host.length > best.host.length) {
      best = info;
    }
  }
  if (!best) {
    return null;
  }
  return {
    host: best.host,
    iconPath: best.iconPath,
    width: best.width,
    height: best.height,
    label: `Open in ${best.host}`,
  };
}
