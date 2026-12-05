import path from "node:path";
import { aliasedSitePath, escapePath } from "@docusaurus/utils";

export type WhisperPageAboutSource = {
  label: string;
  href: string;
  imageAbsolutePath?: string;
  imageWidth?: number;
  imageHeight?: number;
};

/** Build-time whisper row passed to the list-page data module. */
export type WhisperPageEntrySource = {
  date: string;
  anchorId?: string;
  bodySource?: { indexRelativePath: string };
  about?: readonly WhisperPageAboutSource[];
};

function aboutPropertySource(links: readonly WhisperPageAboutSource[], siteDir: string): string {
  const objects = links.map((link) => {
    const fields = [`label: ${JSON.stringify(link.label)}`, `href: ${JSON.stringify(link.href)}`];
    if (link.imageAbsolutePath !== undefined) {
      if (link.imageWidth === undefined || link.imageHeight === undefined) {
        throw new Error(
          `About link "${link.label}" has imageAbsolutePath but missing imageWidth/imageHeight.`,
        );
      }
      const requirePath = escapePath(aliasedSitePath(link.imageAbsolutePath, siteDir));
      fields.push(
        `image: {\n        src: require("${requirePath}").default,\n        width: ${link.imageWidth},\n        height: ${link.imageHeight},\n      }`,
      );
    }
    return `{\n      ${fields.join(",\n      ")},\n    }`;
  });
  return `about: [\n    ${objects.join(",\n    ")},\n  ]`;
}

/**
 * CommonJS data module for one whispers list page.
 * `body` and about `image` are webpack `require(...).default`.
 * `href` is the site path string; this module does not prefix `baseUrl`.
 */
export function whisperPageEntriesModuleSource(
  entries: readonly WhisperPageEntrySource[],
  contentPath: string,
  siteDir: string,
): string {
  const objects = entries.map((entry) => {
    const properties = [`date: ${JSON.stringify(entry.date)}`];
    if (entry.anchorId !== undefined) {
      properties.push(`anchorId: ${JSON.stringify(entry.anchorId)}`);
    }
    if (entry.bodySource !== undefined) {
      const absoluteIndex = path.resolve(contentPath, entry.bodySource.indexRelativePath);
      const requirePath = escapePath(aliasedSitePath(absoluteIndex, siteDir));
      properties.push(`body: require("${requirePath}").default`);
    }
    if (entry.about !== undefined) {
      properties.push(aboutPropertySource(entry.about, siteDir));
    }
    return `  {\n    ${properties.join(",\n    ")},\n  }`;
  });
  return `module.exports = [\n${objects.join(",\n")}\n];\n`;
}
