import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests. Uses the Chrome already installed on the machine (no browser download).
 *   pnpm test:e2e            → starts `pnpm dev` on :3100 if it isn't running
 *   BASE_URL=https://… pnpm test:e2e   → runs against a deployed site
 */
const baseURL = process.env.BASE_URL ?? "http://localhost:3100";

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: { baseURL, trace: "retain-on-failure", locale: "es-ES", timezoneId: "Europe/Lisbon" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel: "chrome" }, testIgnore: /mobile.spec.ts/ },
    { name: "mobile", use: { ...devices["Pixel 7"], channel: "chrome" }, testMatch: /mobile\.spec\.ts/ },
  ],
  webServer: process.env.BASE_URL
    ? undefined
    : { command: "pnpm dev --port 3100", url: `${baseURL}/es`, reuseExistingServer: true, timeout: 180_000 },
});
