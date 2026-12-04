import path from "node:path";
import type { Plugin } from "@docusaurus/types";
import { hostInfosDirectory } from "../host-infos/host-infos";

/**
 * Watch `packages/contents/host-infos` so a catalog edit reloads the dev server.
 * Remark reads the YAML when a gallery page compiles; this plugin does not serve icons.
 */
export default function hostInfosPlugin(): Plugin {
  return {
    name: "host-infos",
    getPathsToWatch() {
      return [hostInfosDirectory, path.join(hostInfosDirectory, "index.yml")];
    },
  };
}
