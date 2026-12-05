import path from "node:path";
import { escapePath, posixPath } from "@docusaurus/utils";
import type { Expression, Property } from "estree";
import type { AboutResolvedLink } from "../about/types.ts";

export type WhisperCardEstreeEntry = {
  date: string;
  anchorId?: string;
  bodySource?: { indexRelativePath: string };
  about?: readonly AboutResolvedLink[];
};

function assetRequireExpression(requireString: string): Expression {
  return {
    type: "MemberExpression",
    object: {
      type: "CallExpression",
      callee: { type: "Identifier", name: "require" },
      arguments: [
        {
          type: "Literal",
          value: requireString,
          raw: JSON.stringify(requireString),
        },
      ],
      optional: false,
    },
    property: { type: "Identifier", name: "default" },
    computed: false,
    optional: false,
  };
}

function property(key: string, value: Expression): Property {
  return {
    type: "Property",
    method: false,
    shorthand: false,
    computed: false,
    kind: "init",
    key: { type: "Identifier", name: key },
    value,
  };
}

function stringLiteral(value: string): Expression {
  return {
    type: "Literal",
    value,
    raw: JSON.stringify(value),
  };
}

function requireRelativePath(fromDir: string, absolutePath: string): string {
  let relativePath = posixPath(path.relative(fromDir, absolutePath));
  if (!relativePath.startsWith(".")) {
    relativePath = `./${relativePath}`;
  }
  return relativePath;
}

function numberLiteral(value: number): Expression {
  return {
    type: "Literal",
    value,
    raw: String(value),
  };
}

function aboutLinksToEstree(
  links: readonly AboutResolvedLink[],
  mdxDir: string,
  imageLoaderPrefix: string,
): Expression {
  return {
    type: "ArrayExpression",
    elements: links.map((link) => {
      const properties = [
        property("label", stringLiteral(link.label)),
        property("href", stringLiteral(link.href)),
      ];
      if (link.imageAbsolutePath !== undefined) {
        if (link.imageWidth === undefined || link.imageHeight === undefined) {
          throw new Error(
            `About link "${link.label}" has imageAbsolutePath but missing imageWidth/imageHeight.`,
          );
        }
        const relativeImagePath = requireRelativePath(mdxDir, link.imageAbsolutePath);
        const requireString = `${imageLoaderPrefix}${escapePath(relativeImagePath)}`;
        properties.push(
          property("image", {
            type: "ObjectExpression",
            properties: [
              property("src", assetRequireExpression(requireString)),
              property("width", numberLiteral(link.imageWidth)),
              property("height", numberLiteral(link.imageHeight)),
            ],
          }),
        );
      }
      return {
        type: "ObjectExpression",
        properties,
      };
    }),
  };
}

/**
 * WhisperCard `entries` expression for remark-gallery.
 * MDX bodies are `require(relative index).default`. About pictures use the
 * markdown image loader, same as cover assets. `href` is a string literal.
 */
export function whisperCardEntriesToEstree(
  entries: readonly WhisperCardEstreeEntry[],
  mdxFilePath: string,
  workspacePath: string,
  imageLoaderPrefix: string,
): Expression {
  const mdxDir = path.dirname(mdxFilePath);
  return {
    type: "ArrayExpression",
    elements: entries.map((entry) => {
      const properties = [property("date", stringLiteral(entry.date))];
      if (entry.anchorId !== undefined) {
        properties.push(property("anchorId", stringLiteral(entry.anchorId)));
      }
      if (entry.bodySource !== undefined) {
        const absoluteIndex = path.resolve(workspacePath, entry.bodySource.indexRelativePath);
        const relativeIndexPath = requireRelativePath(mdxDir, absoluteIndex);
        properties.push(property("body", assetRequireExpression(escapePath(relativeIndexPath))));
      }
      if (entry.about !== undefined) {
        properties.push(
          property("about", aboutLinksToEstree(entry.about, mdxDir, imageLoaderPrefix)),
        );
      }
      return {
        type: "ObjectExpression",
        properties,
      };
    }),
  };
}
