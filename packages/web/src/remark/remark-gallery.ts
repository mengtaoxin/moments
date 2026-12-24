import path from "node:path";
import { escapePath, getFileLoaderUtils, posixPath } from "@docusaurus/utils";
import type { ParseFrontMatter } from "@docusaurus/types";
import type {
  GameCardEntry,
  SongCardEntry,
  TvAnimeCardEntry,
  TvSeriesCardEntry,
} from "@moments/shared";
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
  contentsRootForWhisperWorkspace,
  resolveWhisperCardAbout,
} from "../about/resolve-whisper-about";
import {
  hostInfosDirectory,
  loadHostInfos,
  matchHostInfo,
  type HostInfo,
} from "../host-infos/host-infos";
import {
  loadGalleryWorkspace,
  type GalleryCardKind,
  type GalleryWorkspaceEntries,
  type ImageCardWorkspaceEntry,
} from "../plugins/gallery-workspace";
import { parseItemNums, takeFirstItems } from "./gallery-item-props";
import { whisperCardEntriesToEstree } from "./whisper-card-estree";

type GalleryJsxNode = MdxJsxFlowElement | MdxJsxTextElement;

const KNOWN_CARD_KINDS = new Set<GalleryCardKind>([
  "ImageCard",
  "GameCard",
  "TvAnimeCard",
  "TvSeriesCard",
  "SongCard",
  "WhisperCard",
]);

const CARD_REFERENCE_HINT =
  "card={ImageCard}, card={GameCard}, card={TvAnimeCard}, card={TvSeriesCard}, card={SongCard}, or card={WhisperCard}";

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

function findAttribute(node: GalleryJsxNode, name: string): MdxJsxAttribute | undefined {
  for (const attribute of node.attributes) {
    if (attribute.type === "mdxJsxAttribute" && attribute.name === name) {
      return attribute;
    }
  }
  return undefined;
}

function literalFromExpression(expression: Expression): unknown {
  if (expression.type === "Literal") {
    return expression.value;
  }
  if (
    expression.type === "UnaryExpression" &&
    expression.operator === "-" &&
    expression.argument.type === "Literal" &&
    typeof expression.argument.value === "number"
  ) {
    return -expression.argument.value;
  }
  return undefined;
}

function readAuthorValue(
  node: GalleryJsxNode,
  name: string,
  mdxFilePath: string,
): { present: boolean; value: unknown } {
  const attribute = findAttribute(node, name);
  if (attribute === undefined) {
    return { present: false, value: undefined };
  }
  if (attribute.value === null || attribute.value === undefined) {
    return { present: true, value: null };
  }
  if (typeof attribute.value === "string") {
    return { present: true, value: attribute.value };
  }
  if (
    attribute.value &&
    typeof attribute.value === "object" &&
    attribute.value.type === "mdxJsxAttributeValueExpression" &&
    attribute.value.data?.estree
  ) {
    const statement = attribute.value.data.estree.body[0];
    if (statement?.type === "ExpressionStatement") {
      const literal = literalFromExpression(statement.expression);
      if (literal === undefined && statement.expression.type !== "Literal") {
        throw new Error(`Gallery in ${mdxFilePath}: "${name}" must be a literal value.`);
      }
      return { present: true, value: literal };
    }
  }
  throw new Error(`Gallery in ${mdxFilePath}: "${name}" must be a literal value.`);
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
        property("stamp", valueToEstree(entry.stamp) as Expression),
        property("images", {
          type: "ArrayExpression",
          elements: entry.images.map((image) => {
            const relativeImagePath = toRequireRelativePath(mdxDir, workspacePath, image.src);
            const requireString = `${imageLoaderPrefix}${escapePath(relativeImagePath)}`;
            return {
              type: "ObjectExpression",
              properties: [
                property("src", assetRequireExpression(requireString)),
                property("width", valueToEstree(image.width) as Expression),
                property("height", valueToEstree(image.height) as Expression),
              ],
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

type CoverOrSongEntry = GameCardEntry | TvAnimeCardEntry | TvSeriesCardEntry | SongCardEntry;

async function coverLinkEntriesToEstree(
  entries: readonly CoverOrSongEntry[],
  mdxFilePath: string,
  workspacePath: string,
  imageLoaderPrefix: string,
  hostInfos: readonly HostInfo[],
): Promise<Expression> {
  const { valueToEstree } = await import("estree-util-value-to-estree");
  const mdxDir = path.dirname(mdxFilePath);

  return {
    type: "ArrayExpression",
    elements: entries.map((entry) => {
      const relativeCoverPath = toRequireRelativePath(mdxDir, workspacePath, entry.cover.src);
      const requireString = `${imageLoaderPrefix}${escapePath(relativeCoverPath)}`;
      const properties = [
        property("title", valueToEstree(entry.title) as Expression),
        property("url", valueToEstree(entry.url) as Expression),
        property("slug", valueToEstree(entry.slug) as Expression),
        property("cover", {
          type: "ObjectExpression",
          properties: [
            property("src", assetRequireExpression(requireString)),
            property("width", valueToEstree(entry.cover.width) as Expression),
            property("height", valueToEstree(entry.cover.height) as Expression),
          ],
        }),
      ];
      if ("author" in entry && entry.author !== undefined) {
        properties.push(property("author", valueToEstree(entry.author) as Expression));
      }
      const mark = matchHostInfo(entry.url, hostInfos);
      if (mark) {
        const relativeIconPath = toRequireRelativePath(
          mdxDir,
          path.dirname(mark.iconPath),
          path.basename(mark.iconPath),
        );
        properties.push(
          property("hostIcon", {
            type: "ObjectExpression",
            properties: [
              property(
                "src",
                assetRequireExpression(`${imageLoaderPrefix}${escapePath(relativeIconPath)}`),
              ),
              property("width", valueToEstree(mark.width) as Expression),
              property("height", valueToEstree(mark.height) as Expression),
            ],
          }),
          property("linkLabel", valueToEstree(mark.label) as Expression),
        );
      }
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

async function entriesToEstree(
  cardKind: GalleryCardKind,
  entries: GalleryWorkspaceEntries[GalleryCardKind],
  mdxFilePath: string,
  workspacePath: string,
  imageLoaderPrefix: string,
  hostInfos: readonly HostInfo[],
): Promise<Expression> {
  if (cardKind === "ImageCard") {
    return imageCardEntriesToEstree(
      entries as ImageCardWorkspaceEntry[],
      mdxFilePath,
      workspacePath,
      imageLoaderPrefix,
    );
  }
  if (
    cardKind === "GameCard" ||
    cardKind === "TvAnimeCard" ||
    cardKind === "TvSeriesCard" ||
    cardKind === "SongCard"
  ) {
    return coverLinkEntriesToEstree(
      entries as CoverOrSongEntry[],
      mdxFilePath,
      workspacePath,
      imageLoaderPrefix,
      hostInfos,
    );
  }
  throw new Error(
    `Gallery in ${mdxFilePath}: WhisperCard entries are injected only after about is resolved.`,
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

function setEntriesAttribute(node: GalleryJsxNode, entriesExpression: Expression): void {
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

async function injectEntriesAttribute(
  node: GalleryJsxNode,
  cardKind: GalleryCardKind,
  entries: GalleryWorkspaceEntries[GalleryCardKind],
  mdxFilePath: string,
  workspacePath: string,
  imageLoaderPrefix: string,
): Promise<void> {
  const hostInfos =
    cardKind === "GameCard" ||
    cardKind === "TvAnimeCard" ||
    cardKind === "TvSeriesCard" ||
    cardKind === "SongCard"
      ? await loadHostInfos(hostInfosDirectory)
      : [];
  const entriesExpression = await entriesToEstree(
    cardKind,
    entries,
    mdxFilePath,
    workspacePath,
    imageLoaderPrefix,
    hostInfos,
  );
  setEntriesAttribute(node, entriesExpression);
}

/**
 * Build-time: resolve `<Gallery path="..." card={Name} layout? />` relative to
 * the MDX file, load/validate the Workspace via the card-kind loader, and inject
 * packable `entries` (asset `require`s; Markdown/MDX bodies as
 * `require(index).default` components). `itemNums` injects only the first N
 * loaded entries.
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
        const itemNumsAttr = readAuthorValue(node, "itemNums", mdxFilePath);
        const itemNums = parseItemNums(
          itemNumsAttr.present ? itemNumsAttr.value : undefined,
          mdxFilePath,
        );

        const workspacePath = path.resolve(path.dirname(mdxFilePath), galleryPath);
        if (cardKind === "WhisperCard") {
          const loaded = await loadGalleryWorkspace(workspacePath, cardKind, parseFrontMatter);
          const resolved = await resolveWhisperCardAbout(loaded, {
            contentsRoot: contentsRootForWhisperWorkspace(workspacePath),
            parseFrontMatter,
          });
          const sliced = itemNums === undefined ? resolved : takeFirstItems(resolved, itemNums);
          setEntriesAttribute(
            node,
            whisperCardEntriesToEstree(sliced, mdxFilePath, workspacePath, imageLoaderPrefix),
          );
          return;
        }

        const entries = await loadGalleryWorkspace(workspacePath, cardKind, parseFrontMatter);
        const sliced =
          itemNums === undefined ? entries : (entries.slice(0, itemNums) as typeof entries);
        await injectEntriesAttribute(
          node,
          cardKind,
          sliced,
          mdxFilePath,
          workspacePath,
          imageLoaderPrefix,
        );
      }),
    );
  };
};

export default remarkGallery;
