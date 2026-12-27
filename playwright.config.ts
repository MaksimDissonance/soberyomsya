import { defineConfig, devices } from "@playwright/test";
import path from "node:path";

const PORT = 3100;
const baseURL = `http://localhost:${PORT}`;
const dbPath = path.resolve(process.cwd(), "data", "e2e.db");

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  expect: {
    timeout: 10_000,
  },
  reporter: [["list"]],
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: `node ./node_modules/next/dist/bin/next dev --port ${PORT}`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      DATABASE_PATH: dbPath,
      UPLOAD_DIR: path.resolve(process.cwd(), "data", "e2e-uploads"),
      APP_TIMEZONE: "Europe/Moscow",
      APP_URL: baseURL,
      ADMIN_EMAILS: "admin@e2e.test,moderator@e2e.test",
      SMTP_HOST: "",
      SMTP_FROM: "",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
});
