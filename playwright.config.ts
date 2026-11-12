import { defineConfig, devices } from "@playwright/test";

const port = 3210;
const baseURL = `http://127.0.0.1:${port}`;
const runId = new Date().toISOString().replace(/[:.]/g, "-");

export default defineConfig({
  testDir: "./e2e",
  outputDir: `test-results/${runId}`,
  testIgnore: "hydration.dev.spec.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30_000,
  expect: {
    timeout: 10_000,
  },
  reporter: [["list"]],
  use: {
    ...devices["Desktop Chrome"],
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "node scripts/e2e-server.mjs",
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      ...process.env,
      E2E: "1",
      DATABASE_URL: "file:./.data/e2e.db",
      APP_ORIGIN: "http://127.0.0.1:3210",
      TRUST_PROXY: "0",
      PAYMENT_PROVIDER: "simulated",
      ADMIN_EMAIL: "e2e-admin@trustbridge.test",
      ADMIN_PASSWORD: "e2e-admin-password-only",
      ALLOW_INSECURE_COOKIES: "1",
      E2E_MODE: process.env.E2E_MODE ?? "dev",
      PAYMENT_WEBHOOK_SECRET:
        process.env.PAYMENT_WEBHOOK_SECRET ?? "trustbridge-e2e-secret",
    },
  },
});
