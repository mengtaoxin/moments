import path from "node:path";
import { escapePath, getFileLoaderUtils, posixPath } from "@docusaurus/utils";
import type { ParseFrontMatter } from "@docusaurus/types";
import type { GalleryEntry } from "@moments/shared";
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
import { loadImageGalleryWorkspace } from "../plugins/image-gallery-workspace";

type ImageGalleryJsxNode = MdxJsxFlowElement | MdxJsxTextElement;

const parseFrontMatter: ParseFrontMatter = async (params) => params.defaultParseFrontMatter(params);

function isImageGalleryNode(node: {
  type: string;
  name?: string | null;
}): node is ImageGalleryJsxNode {
  return (
    (node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement") &&
    node.name === "ImageGallery"
  );
}

function getStringAttribute(node: ImageGalleryJsxNode, name: string): string | undefined {
  for (const attribute of node.attributes) {
    if (attribute.type !== "mdxJsxAttribute" || attribute.name !== name) {
      continue;
    }
    if (typeof attribute.value === "string") {
      return attribute.value;
    }
    // Support path={"."} style string-literal expressions.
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

async function entriesToEstree(
  entries: readonly GalleryEntry[],
  mdxFilePath: string,
  imageLoaderPrefix: string,
): Promise<Expression> {
  const { valueToEstree } = await import("estree-util-value-to-estree");
  const mdxDir = path.dirname(mdxFilePath);

  return {
    type: "ArrayExpression",
    elements: entries.map((entry) => ({
      type: "ObjectExpression",
      properties: [
        property("title", valueToEstree(entry.title) as Expression),
        property("date", valueToEstree(entry.date) as Expression),
        property("introduction", valueToEstree(entry.introduction) as Expression),
        property("images", {
          type: "ArrayExpression",
          elements: entry.images.map((image) => {
            let relativeImagePath = posixPath(path.relative(mdxDir, image.src));
            if (!relativeImagePath.startsWith(".")) {
              relativeImagePath = `./${relativeImagePath}`;
            }
            const requireString = `${imageLoaderPrefix}${escapePath(relativeImagePath)}`;
            return {
              type: "ObjectExpression",
              properties: [property("src", assetRequireExpression(requireString))],
            };
          }),
        }),
      ],
    })),
  };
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
  node: ImageGalleryJsxNode,
  entries: readonly GalleryEntry[],
  mdxFilePath: string,
  imageLoaderPrefix: string,
): Promise<void> {
  const entriesExpression = await entriesToEstree(entries, mdxFilePath, imageLoaderPrefix);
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
 * Build-time: resolve `<ImageGallery path="..." />` relative to the MDX file,
 * load/validate the Workspace, and inject packable `entries` (image `require`s
 * + Markdown introduction strings).
 */
const remarkImageGallery: Plugin<[], Root> = function remarkImageGallery(): Transformer<Root> {
  return async (root, vfile) => {
    const mdxFilePath = vfile.path;
    if (!mdxFilePath) {
      return;
    }

    const fileLoaderUtils = getFileLoaderUtils(vfile.data.compilerName === "server");
    const imageLoaderPrefix = fileLoaderUtils.loaders.inlineMarkdownImageFileLoader;

    const targets: ImageGalleryJsxNode[] = [];
    visit(root, (node) => {
      if (isImageGalleryNode(node)) {
        targets.push(node);
      }
    });

    await Promise.all(
      targets.map(async (node) => {
        const galleryPath = getStringAttribute(node, "path");
        if (galleryPath === undefined) {
          // Legacy / non-path usage (e.g. content not yet migrated): leave alone.
          return;
        }
        if (galleryPath.trim() === "") {
          throw new Error(
            `ImageGallery in ${mdxFilePath}: "path" must be a non-empty Workspace path ` +
              `(relative to this MDX file).`,
          );
        }

        const workspacePath = path.resolve(path.dirname(mdxFilePath), galleryPath);
        const entries = await loadImageGalleryWorkspace(workspacePath, parseFrontMatter);
        await injectEntriesAttribute(node, entries, mdxFilePath, imageLoaderPrefix);
      }),
    );
  };
};

export default remarkImageGallery;
