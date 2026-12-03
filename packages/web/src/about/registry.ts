import { aboutRefError } from "./errors.ts";
import { aboutKinds } from "./kinds/index.ts";
import type { AboutKind, AboutResolveContext, AboutResolvedLink } from "./types.ts";

export type {
  AboutKind,
  AboutResolveContext,
  AboutResolvedLink,
  AboutWhisperTarget,
} from "./types.ts";

/**
 * Resolve one opaque about ref.
 * Exactly one kind may `match`. Zero or several throw, naming `whisperIndexPath` and `ref`.
 * Pass `kinds` only to exercise overlap; production callers use the registered list.
 */
export async function resolveAboutRef(
  ref: string,
  ctx: AboutResolveContext,
  kinds: readonly AboutKind[] = aboutKinds,
): Promise<AboutResolvedLink> {
  const matched = kinds.filter((kind) => kind.match(ref));
  const kind = matched[0];
  if (matched.length !== 1 || kind === undefined) {
    const detail =
      matched.length === 0
        ? "no about kind claimed this ref."
        : `${matched.length} about kinds claimed this ref.`;
    throw aboutRefError(ctx.whisperIndexPath, ref, detail);
  }
  return kind.resolve(ref, ctx);
}
