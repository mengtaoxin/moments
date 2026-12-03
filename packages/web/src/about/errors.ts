import fs from "node:fs/promises";

/** Build failure for one whisper `about` ref. The message names the field, ref, and index. */
export class AboutRefError extends Error {
  readonly ref: string;
  readonly whisperIndexPath: string;

  constructor(whisperIndexPath: string, ref: string, detail: string, options?: ErrorOptions) {
    super(`"about" ref ${JSON.stringify(ref)} (${whisperIndexPath}): ${detail}`, options);
    this.name = "AboutRefError";
    this.ref = ref;
    this.whisperIndexPath = whisperIndexPath;
  }
}

export function aboutRefError(
  whisperIndexPath: string,
  ref: string,
  detail: string,
  cause?: unknown,
): AboutRefError {
  return new AboutRefError(
    whisperIndexPath,
    ref,
    detail,
    cause === undefined ? undefined : { cause },
  );
}

/** Wrap a loader failure as an {@link AboutRefError}. Already-wrapped errors pass through. */
export function asAboutRefError(
  whisperIndexPath: string,
  ref: string,
  error: unknown,
): AboutRefError {
  if (error instanceof AboutRefError) {
    return error;
  }
  const detail = error instanceof Error ? error.message : String(error);
  return aboutRefError(whisperIndexPath, ref, detail, error);
}

/** Fail when the target entry directory is missing. Does not read the entry. */
export async function requireAboutEntryDirectory(
  entryDir: string,
  whisperIndexPath: string,
  ref: string,
): Promise<void> {
  try {
    const stat = await fs.stat(entryDir);
    if (!stat.isDirectory()) {
      throw aboutRefError(whisperIndexPath, ref, `entry folder not found at ${entryDir}.`);
    }
  } catch (error) {
    if (error instanceof AboutRefError) {
      throw error;
    }
    throw aboutRefError(whisperIndexPath, ref, `entry folder not found at ${entryDir}.`, error);
  }
}
