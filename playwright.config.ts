import { defineConfig } from "@playwright/test";

const services = "http://127.0.0.1:4100";
const PORTAL_SECRET = "a-secret-only-for-tests-0123456789";
const PORTAL_OAUTH_SECRET = "another-secret-only-for-tests";

export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: true,
  reporter: "list",
  use: { baseURL: "http://127.0.0.1:3000" },
  webServer: [
    { command: "node tests/e2e/services.mjs", url: `${services}/ready`, env: { PORTAL_SECRET, PORTAL_OAUTH_SECRET } },
    {
      // The same server as in production.
      command: "cp -r .next/static .next/standalone/.next/ && node .next/standalone/server.js",
      url: "http://127.0.0.1:3000/health",
      env: {
        PORTAL_SECRET,
        PORTAL_OAUTH_SECRET,
        ENGINE_URL: services,
        CMS_URL: services,
        CMS_PUBLIC_URL: services,
        PORTAL_PUBLIC_URL: "http://127.0.0.1:3000",
        HOSTNAME: "127.0.0.1",
      },
    },
  ],
});
