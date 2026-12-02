import { defineConfig } from "@playwright/test";

/** Testes ponta a ponta contra `npm run web` + backend descartável (ver scripts/e2e-*.ts). */
export default defineConfig({
  testDir: ".",
  testMatch: "e2e-*.ts",
  timeout: 180_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  outputDir: "../test-results/e2e",
});
