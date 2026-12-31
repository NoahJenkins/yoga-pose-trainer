import { defineConfig, devices } from "@playwright/test";

// A random port, so the tests never open another project's server. Worker processes inherit it.
process.env.PORT ??= String(20000 + Math.floor(Math.random() * 20000));
const url = `http://127.0.0.1:${process.env.PORT}`;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // Without a graphics card, every test that shows 3D draws on all processor cores. So run fewer at once on a machine that
  // also does other work, and wait longer. A longer wait changes no result.
  workers: process.env.CI ? undefined : "33%",
  timeout: 180_000,
  expect: { timeout: 60_000 },
  use: { baseURL: url },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
    { name: "phone", use: { ...devices["Pixel 7"], viewport: { width: 375, height: 812 } } },
  ],
  webServer: {
    command: `npx vite preview --host 127.0.0.1 --port ${process.env.PORT} --strictPort`,
    url,
    reuseExistingServer: false,
  },
});
