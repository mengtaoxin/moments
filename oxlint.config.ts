import { defineConfig } from "oxlint";
import react from "@smtsh/oxc-config/react";

export default defineConfig({
  extends: [react],
  // Empty array = do not re-add default plugins on top of the preset.
  plugins: [],
  ignorePatterns: [
    ".docusaurus",
    "build",
    "packages/web/.docusaurus",
    "packages/web/build",
    "test-results",
    "playwright-report",
  ],
});
