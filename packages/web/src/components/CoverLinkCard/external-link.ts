export type ExternalLinkKind = "steam" | "imdb" | "external";

export type ExternalLinkMark = {
  kind: ExternalLinkKind;
  label: string;
};

const STEAM: ExternalLinkMark = { kind: "steam", label: "Open in Steam" };
const IMDB: ExternalLinkMark = { kind: "imdb", label: "Open in IMDb" };
const EXTERNAL: ExternalLinkMark = { kind: "external", label: "Open link" };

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

/** Branded mark for a cover card's external URL. Unknown hosts stay a plain link. */
export function externalLinkMark(url: string): ExternalLinkMark {
  const host = hostname(url);
  if (!host) {
    return EXTERNAL;
  }
  if (isHost(host, "steampowered.com") || isHost(host, "steamcommunity.com")) {
    return STEAM;
  }
  if (isHost(host, "imdb.com")) {
    return IMDB;
  }
  return EXTERNAL;
}
