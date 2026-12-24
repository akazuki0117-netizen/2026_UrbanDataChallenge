import { defineConfig, devices } from "@playwright/test";

// 先に `aws amplifygen3 local run`（画面 5173・DB 3001）を起動しておく。
// バックエンドの URL を持たない版は、ここで別にビルドして 5199 で配る（E07）
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 45_000,
  expect: { timeout: 8_000 },
  fullyParallel: true,
  workers: 4,
  reporter: [["list"]],
  outputDir: "node_modules/.tmp/e2e-results",
  use: { ...devices["Desktop Chrome"], channel: "chrome", baseURL: process.env.E2E_BASE_URL || "http://localhost:5173", screenshot: "only-on-failure" },
  webServer: {
    command: "npx vite build --outDir node_modules/.tmp/e2e-no-backend --logLevel error && npx vite preview --outDir node_modules/.tmp/e2e-no-backend --port 5199 --strictPort",
    url: "http://localhost:5199",
    env: { AMPLIFY_BACKEND_URL: "", AMPLIFY_BACKEND_PUBLISHABLE_KEY: "" }
  }
});
