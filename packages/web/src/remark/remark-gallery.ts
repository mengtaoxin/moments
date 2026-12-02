import path from "node:path";
import { escapePath, getFileLoaderUtils, posixPath } from "@docusaurus/utils";
import type { ParseFrontMatter } from "@docusaurus/types";
import type { GameCardEntry, TvAnimeCardEntry, TvSeriesCardEntry } from "@moments/shared";
import type { Root } from "mdast";
import type { Expression, Program } from "estree";
import type {
  MdxJsxAttribute,
  MdxJsxAttributeValueExpression,
  MdxJsxFlowElement,
  MdxJsxTextElement,
} from "mdast-util-mdx";
import type { Plugin, Transformer } from "unified";
import { visit } from "unist-util-visit";
import {
  loadGalleryWorkspace,
  type GalleryCardKind,
  type GalleryWorkspaceEntries,
  type ImageCardWorkspaceEntry,
  type WhisperCardWorkspaceEntry,
} from "../plugins/gallery-workspace";

type GalleryJsxNode = MdxJsxFlowElement | MdxJsxTextElement;

const KNOWN_CARD_KINDS = new Set<GalleryCardKind>([
  "ImageCard",
  "GameCard",
  "TvAnimeCard",
  "TvSeriesCard",
  "WhisperCard",
]);

const CARD_REFERENCE_HINT =
  "card={ImageCard}, card={GameCard}, card={TvAnimeCard}, card={TvSeriesCard}, or card={WhisperCard}";

const parseFrontMatter: ParseFrontMatter = async (params) => params.defaultParseFrontMatter(params);

function isGalleryNode(node: { type: string; name?: string | null }): node is GalleryJsxNode {
  return (
    (node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement") &&
    node.name === "Gallery"
  );
}

function getStringAttribute(node: GalleryJsxNode, name: string): string | undefined {
  for (const attribute of node.attributes) {
    if (attribute.type !== "mdxJsxAttribute" || attribute.name !== name) {
      continue;
    }
    if (typeof attribute.value === "string") {
      return attribute.value;
    }
    // Support path={"."} / layout={"stack"} style string-literal expressions.
    if (
      attribute.value &&
      typeof attribute.value === "object" &&
      attribute.value.type === "mdxJsxAttributeValueExpression" &&
      attribute.value.data?.estree
    ) {
      const program = attribute.value.data.estree;
      const statement = program.body[0];
      if (statement?.type === "ExpressionStatement" && statement.expression.type === "Literal") {
        const { value } = statement.expression;
        if (typeof value === "string") {
          return value;
        }
      }
    }
  }
  return undefined;
}

/**
 * Resolve `card={Identifier}` to the exported component name (e.g. GameCard).
 */
function getCardIdentifier(node: GalleryJsxNode, mdxFilePath: string): string {
  for (const attribute of node.attributes) {
    if (attribute.type !== "mdxJsxAttribute" || attribute.name !== "card") {
      continue;
    }
    if (attribute.value === null || attribute.value === undefined) {
      break;
    }
    if (typeof attribute.value === "string") {
      throw new Error(
        `Gallery in ${mdxFilePath}: "card" must be a component reference ` +
          `(${CARD_REFERENCE_HINT}), not a string.`,
      );
    }
    if (attribute.value.type === "mdxJsxAttributeValueExpression" && attribute.value.data?.estree) {
      const program = attribute.value.data.estree;
      const statement = program.body[0];
      if (statement?.type === "ExpressionStatement" && statement.expression.type === "Identifier") {
        return statement.expression.name;
      }
    }
    throw new Error(
      `Gallery in ${mdxFilePath}: "card" must be a JSX identifier ` + `(${CARD_REFERENCE_HINT}).`,
    );
  }

  throw new Error(
    `Gallery in ${mdxFilePath}: missing required "card" prop ` + `(${CARD_REFERENCE_HINT}).`,
  );
}

function parseCardKind(cardName: string, mdxFilePath: string): GalleryCardKind {
  if (KNOWN_CARD_KINDS.has(cardName as GalleryCardKind)) {
    return cardName as GalleryCardKind;
  }
  throw new Error(
    `Gallery in ${mdxFilePath}: unknown card "${cardName}". ` +
      `Supported: ${[...KNOWN_CARD_KINDS].join(", ")}.`,
  );
}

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

function property(
  key: string,
  value: Expression,
): {
  type: "Property";
  method: false;
  shorthand: false;
  computed: false;
  kind: "init";
  key: { type: "Identifier"; name: string };
  value: Expression;
} {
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

function toRequireRelativePath(
  mdxDir: string,
  workspacePath: string,
  assetRelativeToWorkspace: string,
): string {
  const absoluteAssetPath = path.resolve(workspacePath, assetRelativeToWorkspace);
  let relativeImagePath = posixPath(path.relative(mdxDir, absoluteAssetPath));
  if (!relativeImagePath.startsWith(".")) {
    relativeImagePath = `./${relativeImagePath}`;
  }
  return relativeImagePath;
}

async function imageCardEntriesToEstree(
  entries: readonly ImageCardWorkspaceEntry[],
  mdxFilePath: string,
  workspacePath: string,
  imageLoaderPrefix: string,
): Promise<Expression> {
  const { valueToEstree } = await import("estree-util-value-to-estree");
  const mdxDir = path.dirname(mdxFilePath);

  return {
    type: "ArrayExpression",
    elements: entries.map((entry) => {
      const properties = [
        property("title", valueToEstree(entry.title) as Expression),
        property("date", valueToEstree(entry.date) as Expression),
        property("images", {
          type: "ArrayExpression",
          elements: entry.images.map((image) => {
            const relativeImagePath = toRequireRelativePath(mdxDir, workspacePath, image.src);
            const requireString = `${imageLoaderPrefix}${escapePath(relativeImagePath)}`;
            return {
              type: "ObjectExpression",
              properties: [property("src", assetRequireExpression(requireString))],
            };
          }),
        }),
      ];
      if (entry.introductionSource !== undefined) {
        const relativeIndexPath = toRequireRelativePath(
          mdxDir,
          workspacePath,
          entry.introductionSource.indexRelativePath,
        );
        properties.push(
          property("introduction", assetRequireExpression(escapePath(relativeIndexPath))),
        );
      }
      return {
        type: "ObjectExpression",
        properties,
      };
    }),
  };
}

async function coverLinkEntriesToEstree(
  entries: readonly (GameCardEntry | TvAnimeCardEntry | TvSeriesCardEntry)[],
  mdxFilePath: string,
  workspacePath: string,
  imageLoaderPrefix: string,
): Promise<Expression> {
  const { valueToEstree } = await import("estree-util-value-to-estree");
  const mdxDir = path.dirname(mdxFilePath);

  return {
    type: "ArrayExpression",
    elements: entries.map((entry) => {
      const relativeCoverPath = toRequireRelativePath(mdxDir, workspacePath, entry.cover);
      const requireString = `${imageLoaderPrefix}${escapePath(relativeCoverPath)}`;
      const properties = [
        property("title", valueToEstree(entry.title) as Expression),
        property("url", valueToEstree(entry.url) as Expression),
        property("cover", assetRequireExpression(requireString)),
      ];
      if (entry.order !== undefined) {
        properties.push(property("order", valueToEstree(entry.order) as Expression));
      }
      if (entry.date !== undefined) {
        properties.push(property("date", valueToEstree(entry.date) as Expression));
      }
      return {
        type: "ObjectExpression",
        properties,
      };
    }),
  };
}

/**
 * WhisperCard entries: date / optional anchorId / optional MDX `body` via
 * `require(index).default` (same relative-path pattern as ImageCard introduction).
 */
async function whisperCardEntriesToEstree(
  entries: readonly WhisperCardWorkspaceEntry[],
  mdxFilePath: string,
  workspacePath: string,
): Promise<Expression> {
  const { valueToEstree } = await import("estree-util-value-to-estree");
  const mdxDir = path.dirname(mdxFilePath);

  return {
    type: "ArrayExpression",
    elements: entries.map((entry) => {
      const properties = [property("date", valueToEstree(entry.date) as Expression)];
      if (entry.anchorId !== undefined) {
        properties.push(property("anchorId", valueToEstree(entry.anchorId) as Expression));
      }
      if (entry.bodySource !== undefined) {
        const relativeIndexPath = toRequireRelativePath(
          mdxDir,
          workspacePath,
          entry.bodySource.indexRelativePath,
        );
        properties.push(property("body", assetRequireExpression(escapePath(relativeIndexPath))));
      }
      return {
        type: "ObjectExpression",
        properties,
      };
    }),
  };
}

async function entriesToEstree(
  cardKind: GalleryCardKind,
  entries: GalleryWorkspaceEntries[GalleryCardKind],
  mdxFilePath: string,
  workspacePath: string,
  imageLoaderPrefix: string,
): Promise<Expression> {
  if (cardKind === "ImageCard") {
    return imageCardEntriesToEstree(
      entries as ImageCardWorkspaceEntry[],
      mdxFilePath,
      workspacePath,
      imageLoaderPrefix,
    );
  }
  if (cardKind === "GameCard" || cardKind === "TvAnimeCard" || cardKind === "TvSeriesCard") {
    return coverLinkEntriesToEstree(
      entries as (GameCardEntry | TvAnimeCardEntry | TvSeriesCardEntry)[],
      mdxFilePath,
      workspacePath,
      imageLoaderPrefix,
    );
  }
  return whisperCardEntriesToEstree(
    entries as WhisperCardWorkspaceEntry[],
    mdxFilePath,
    workspacePath,
  );
}

function toAttributeValueExpression(expression: Expression): MdxJsxAttributeValueExpression {
  const program: Program = {
    type: "Program",
    body: [
      {
        type: "ExpressionStatement",
        expression,
      },
    ],
    sourceType: "module",
  };
  return {
    type: "mdxJsxAttributeValueExpression",
    value: "",
    data: {
      estree: program,
    },
  };
}

async function injectEntriesAttribute(
  node: GalleryJsxNode,
  cardKind: GalleryCardKind,
  entries: GalleryWorkspaceEntries[GalleryCardKind],
  mdxFilePath: string,
  workspacePath: string,
  imageLoaderPrefix: string,
): Promise<void> {
  const entriesExpression = await entriesToEstree(
    cardKind,
    entries,
    mdxFilePath,
    workspacePath,
    imageLoaderPrefix,
  );
  const entriesAttribute: MdxJsxAttribute = {
    type: "mdxJsxAttribute",
    name: "entries",
    value: toAttributeValueExpression(entriesExpression),
  };

  node.attributes = [
    ...node.attributes.filter(
      (attribute) => !(attribute.type === "mdxJsxAttribute" && attribute.name === "entries"),
    ),
    entriesAttribute,
  ];
}

/**
 * Build-time: resolve `<Gallery path="..." card={Name} layout? />` relative to
 * the MDX file, load/validate the Workspace via the card-kind loader, and inject
 * packable `entries` (asset `require`s; Markdown/MDX bodies as
 * `require(index).default` components).
 */
const remarkGallery: Plugin<[], Root> = function remarkGallery(): Transformer<Root> {
  return async (root, vfile) => {
    const mdxFilePath = vfile.path;
    if (!mdxFilePath) {
      return;
    }

    const fileLoaderUtils = getFileLoaderUtils(vfile.data.compilerName === "server");
    const imageLoaderPrefix = fileLoaderUtils.loaders.inlineMarkdownImageFileLoader;

    const targets: GalleryJsxNode[] = [];
    visit(root, (node) => {
      if (isGalleryNode(node)) {
        targets.push(node);
      }
    });

    await Promise.all(
      targets.map(async (node) => {
        const galleryPath = getStringAttribute(node, "path");
        if (galleryPath === undefined) {
          throw new Error(
            `Gallery in ${mdxFilePath}: missing required "path" prop ` +
              `(Workspace path relative to this MDX file).`,
          );
        }
        if (galleryPath.trim() === "") {
          throw new Error(
            `Gallery in ${mdxFilePath}: "path" must be a non-empty Workspace path ` +
              `(relative to this MDX file).`,
          );
        }

        const cardName = getCardIdentifier(node, mdxFilePath);
        const cardKind = parseCardKind(cardName, mdxFilePath);

        const workspacePath = path.resolve(path.dirname(mdxFilePath), galleryPath);
        const entries = await loadGalleryWorkspace(workspacePath, cardKind, parseFrontMatter);
        await injectEntriesAttribute(
          node,
          cardKind,
          entries,
          mdxFilePath,
          workspacePath,
          imageLoaderPrefix,
        );
      }),
    );
  };
};

export default remarkGallery;
