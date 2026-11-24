import { defineConfig, devices } from "@playwright/test";
import type { ReporterDescription } from "@playwright/test";

const baseURL = process.env.VERIFY_BASE_URL ?? "http://localhost:5173";

const reporters: ReporterDescription[] = [
  ["list"],
  ["./scripts/e2e-results-reporter.mjs", { outputFile: ".audit/evidence/e2e-results.json" }],
];

export default defineConfig({
  testDir: "tests/e2e",
  outputDir: ".audit/playwright",
  fullyParallel: false,
  workers: 1,
  timeout: 120_000,
  forbidOnly: Boolean(process.env.CI),
  reporter: reporters,
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: process.env.CI ? "on" : "off",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1920, height: 1080 } } }],
});
