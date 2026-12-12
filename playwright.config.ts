import { defineConfig } from "playwright/test";
import { canonicalSiteUrl } from "./site-url.config.json";

const hostname = "127.0.0.1";
const port = 3100;
const baseURL = `http://${hostname}:${port}`;

export default defineConfig({
  testDir: "./tests/smoke",
  testMatch: "**/*.smoke.ts",
  reporter: "list",
  use: {
    baseURL,
    browserName: "chromium",
    trace: "retain-on-failure",
  },
  webServer: {
    command: `npm run build && npm run start -- --hostname ${hostname} --port ${port}`,
    url: `${baseURL}/api/health`,
    reuseExistingServer: false,
    timeout: 300_000,
    stdout: "pipe",
    env: {
      NODE_ENV: "production",
      FLIPPER_SMOKE_BUILD: "1",
      NEXT_PUBLIC_SITE_URL: canonicalSiteUrl,
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:1",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "smoke-test-anon-key",
      SUPABASE_SERVICE_ROLE_KEY: "",
      NEXT_PUBLIC_UMAMI_SCRIPT_URL: "",
      NEXT_PUBLIC_UMAMI_WEBSITE_ID: "",
    },
  },
});
