/**
 * Author `itemNums` on a Gallery: omitted → no limit; otherwise a positive
 * integer. Invalid values fail the build with the MDX path.
 */
export function parseItemNums(value: unknown, mdxFilePath: string): number | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1) {
    throw new Error(`Gallery in ${mdxFilePath}: "itemNums" must be a positive integer.`);
  }
  return value;
}

/** Keep the first `itemNums` entries from the loader's sorted list. */
export function takeFirstItems<T>(entries: readonly T[], itemNums: number): T[] {
  return entries.slice(0, itemNums);
}
