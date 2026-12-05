/**
 * Gallery workspace and whisper paths kept off the docs plugin.
 * Callers also spread `GlobExcludeDefault` from `@docusaurus/utils`.
 * A collection entry pattern leaves that collection's index.mdx on a docs route.
 */
export const docsWorkspaceExclude = [
  "image-gallery/*/**",
  "games/*/**",
  "anime/*/**",
  "tv-series/*/**",
  "songs/*/**",
  "whispers/**",
] as const;
