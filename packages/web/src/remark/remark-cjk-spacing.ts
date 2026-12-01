import pangu from "pangu";
import { SKIP, visit } from "unist-util-visit";
import type { Root } from "mdast";

/**
 * Node types whose entire subtree (or value) must not receive CJK spacing.
 * Fenced/inline code use `.value` (no text children); SKIP documents intent
 * and covers any nested text. Paths/URLs live on link/image `.url`, not text.
 */
const SKIP_TYPES = new Set([
  "code",
  "inlineCode",
  "yaml",
  "toml",
  "html",
  "mdxFlowExpression",
  "mdxTextExpression",
  "mdxjsEsm",
]);

function space(value: string | null | undefined): string | null | undefined {
  if (typeof value !== "string" || value.length === 0) {
    return value;
  }
  return pangu.spaceText(value);
}

/**
 * remark plugin: insert pangu-style spaces between CJK and Latin/digits
 * in Markdown/MDX prose (docs, blog, homepage, whispers shell and entry
 * bodies compiled via the Docusaurus / whispers MDX loaders). Spaces text
 * nodes plus visible alt/title fields; never mutates urls or code.
 */
export default function remarkCjkSpacing() {
  return (tree: Root): void => {
    visit(tree, (node) => {
      if (SKIP_TYPES.has(node.type)) {
        return SKIP;
      }

      if (node.type === "text") {
        node.value = space(node.value) ?? node.value;
        return undefined;
      }

      if (node.type === "link" || node.type === "definition") {
        if ("title" in node) {
          node.title = space(node.title) ?? null;
        }
        return undefined;
      }

      if (node.type === "image" || node.type === "imageReference") {
        if ("alt" in node) {
          node.alt = space(node.alt) ?? null;
        }
        if (node.type === "image" && "title" in node) {
          node.title = space(node.title) ?? null;
        }
        return undefined;
      }

      return undefined;
    });
  };
}
