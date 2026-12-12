import { defineConfig } from "playwright/test";
import { canonicalSiteUrl } from "./site-url.config.json";

const baseURL = "http://127.0.0.1:3120";

export default defineConfig({
  testDir: "./tests/golden",
  testMatch: "**/*.golden.ts",
  timeout: 20 * 60_000,
  reporter: [["list", { printSteps: true }]],
  use: { baseURL },
  webServer: {
    command:
      "node node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port 3120",
    url: `${baseURL}/api/health`,
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      NODE_ENV: "development",
      FLIPPER_SMOKE_BUILD: "1",
      NEXT_PUBLIC_SITE_URL: canonicalSiteUrl,
      NEXT_PUBLIC_UMAMI_SCRIPT_URL: "",
      NEXT_PUBLIC_UMAMI_WEBSITE_ID: "",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
});
