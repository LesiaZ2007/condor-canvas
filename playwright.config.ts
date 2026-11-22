import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  use: { baseURL: "http://localhost:3123", channel: "chrome", viewport: { width: 1280, height: 800 } },
  webServer: { command: "node node_modules/next/dist/bin/next dev -p 3123", url: "http://localhost:3123", reuseExistingServer: true, timeout: 120_000 },
});
