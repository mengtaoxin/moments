import { defineConfig, devices } from "@playwright/test";

const host = "127.0.0.1";
const port = 4173;
const origin = `http://${host}:${port}`;
const basePath = "/";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: {
    ...devices["Desktop Chrome"],
    baseURL: origin,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: `npm run serve -- --host ${host} --port ${port} --no-open`,
    url: `${origin}${basePath}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
