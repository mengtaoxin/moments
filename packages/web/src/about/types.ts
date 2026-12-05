import type { ParseFrontMatter } from "@docusaurus/types";

/**
 * Build-time about link. `imageAbsolutePath` is an absolute file path for a
 * later `require()`. Intrinsic size is read at resolve time. The page-data
 * shape (`image` as `{ src; width; height }`) is `AboutLink` in `@moments/shared`.
 */
export interface AboutResolvedLink {
  label: string;
  /** Site path starting with `/`, optional hash, no `baseUrl`. */
  href: string;
  /** Absolute filesystem path. Omit when the target has no image. */
  imageAbsolutePath?: string;
  /** Present when `imageAbsolutePath` is set. */
  imageWidth?: number;
  /** Present when `imageAbsolutePath` is set. */
  imageHeight?: number;
}

/**
 * One whisper already loaded for this build.
 * Date, year, and stamp come from phase-1 loading. `indexPath` is the
 * workspace-relative index (`2026/<stamp>/index.md`).
 */
export interface AboutWhisperTarget {
  /** Front matter `date` text. This is the card label. */
  date: string;
  /** Year folder `YYYY`. */
  year: string;
  /** Stamp folder `{YYYYMMDD-hhmmss}`. */
  stamp: string;
  /** Index path relative to the whispers workspace. */
  indexPath: string;
}

/** Inputs a kind needs to find a target. The registry does not interpret `ref`. */
export interface AboutResolveContext {
  /** Absolute contents directory (`packages/contents` or a temp stand-in). */
  contentsRoot: string;
  /** Caller-supplied whisper index path. Included in every failure. */
  whisperIndexPath: string;
  parseFrontMatter: ParseFrontMatter;
  /**
   * Date-descending whispers already loaded for this build.
   * The whisper kind reads this list and does not load the workspace again,
   * so resolving a target does not validate that target's own `about`.
   */
  whispers: readonly AboutWhisperTarget[];
  /** Override `site-specs.yml`. Defaults to the real package file. */
  siteSpecsPath?: string;
  /** Override the `packages/` root used to resolve `home-page`. */
  packagesRoot?: string;
}

export interface AboutKind {
  /** Whether this kind owns the author ref. Must not throw. */
  match(ref: string): boolean;
  resolve(ref: string, ctx: AboutResolveContext): Promise<AboutResolvedLink>;
}
