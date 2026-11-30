import path from "node:path";
import type { Plugin } from "@docusaurus/types";

/**
 * At build time, resolve `@moments/shared` to real web implementations
 * while content packages still import the shared contract package.
 */
export default function sharedAliasPlugin(): Plugin {
  return {
    name: "shared-alias",
    configureWebpack() {
      return {
        resolve: {
          alias: {
            "@moments/shared$": path.resolve(__dirname, "../shared-shim"),
          },
        },
      };
    },
  };
}
