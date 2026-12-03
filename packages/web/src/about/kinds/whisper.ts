import { whisperListPagePath } from "../../plugins/whisper-pagination.ts";
import { aboutRefError } from "../errors.ts";
import type { AboutKind, AboutResolveContext, AboutResolvedLink } from "../types.ts";

/** Year folder plus stamp folder. A single segment is not this id. */
const YEAR_RE = /^\d{4}$/;
const STAMP_RE = /^\d{8}-\d{6}$/;
const PREFIX = "whispers/";
const LIST_BASE = "/pages/whispers";

function whisperIdFromRef(ref: string): { year: string; stamp: string } | undefined {
  if (!ref.startsWith(PREFIX)) {
    return undefined;
  }
  const parts = ref.slice(PREFIX.length).split("/");
  if (parts.length !== 2) {
    return undefined;
  }
  const year = parts[0];
  const stamp = parts[1];
  if (year === undefined || stamp === undefined) {
    return undefined;
  }
  if (!YEAR_RE.test(year) || !STAMP_RE.test(stamp)) {
    return undefined;
  }
  return { year, stamp };
}

function resolveWhisper(ref: string, ctx: AboutResolveContext): Promise<AboutResolvedLink> {
  const id = whisperIdFromRef(ref);
  if (id === undefined) {
    throw aboutRefError(ctx.whisperIndexPath, ref, "not a whisper id.");
  }

  const matches = ctx.whispers.flatMap((entry, index) =>
    entry.year === id.year && entry.stamp === id.stamp ? [{ entry, index }] : [],
  );
  const match = matches[0];
  if (matches.length !== 1 || match === undefined) {
    const detail =
      matches.length === 0
        ? "whisper not found in the loaded list."
        : "more than one loaded whisper matches this id.";
    throw aboutRefError(ctx.whisperIndexPath, ref, detail);
  }

  const pagePath = whisperListPagePath(match.index, LIST_BASE);
  return Promise.resolve({
    label: match.entry.date,
    href: `${pagePath}#${match.entry.stamp}`,
  });
}

export const whisperKind = {
  match(ref: string): boolean {
    return whisperIdFromRef(ref) !== undefined;
  },
  resolve: resolveWhisper,
} satisfies AboutKind;
