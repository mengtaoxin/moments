import type { Plugin } from "@docusaurus/types";

const PLUGIN_NAME = "mdx-partial-front-matter";
const MDX_LOADER_PATH_MARKER = "@docusaurus/mdx-loader";

/**
 * Gallery (and similar) Markdown under `pages/` is excluded from docs routes,
 * so the docs MDX loader treats those files as partials. Their front matter is
 * part of the gallery contract. The loader throws on partial front matter when
 * `CI` or `NODE_ENV=test` is set, and only warns otherwise. Disable that
 * branch on every `@docusaurus/mdx-loader` use already merged into this config
 * so local verify and GitHub Actions build the same content.
 */
export default function mdxPartialFrontMatterPlugin(): Plugin {
  return {
    name: PLUGIN_NAME,
    configureWebpack(config) {
      visitRules(config.module?.rules);
    },
  };
}

function visitRules(rules: unknown): void {
  if (Array.isArray(rules)) {
    for (const rule of rules) {
      visitRule(rule);
    }
    return;
  }
  visitRule(rules);
}

function visitRule(rule: unknown): void {
  if (!isRecord(rule)) {
    return;
  }
  visitUse(rule.use);
  visitRules(rule.oneOf);
  visitRules(rule.rules);
}

function visitUse(use: unknown): void {
  if (Array.isArray(use)) {
    for (const item of use) {
      visitUse(item);
    }
    return;
  }
  if (!isRecord(use)) {
    return;
  }
  const loader = use.loader;
  if (typeof loader !== "string" || !loader.includes(MDX_LOADER_PATH_MARKER)) {
    return;
  }
  if (!isRecord(use.options)) {
    return;
  }
  use.options.isMDXPartialFrontMatterWarningDisabled = true;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
