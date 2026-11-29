import { defineConfig } from "oxfmt";
import fmt from "@smtsh/oxc-config/fmt";

export default defineConfig({
  ...fmt,
  ignorePatterns: [...(fmt.ignorePatterns ?? []), ".docusaurus/", "build/"],
});
