import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { contentPlugin } from "./src/content/plugin.ts";

export default defineConfig({
  plugins: [react(), contentPlugin()],
  test: {
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
    // Some tests load real 3D clips and pictures, which takes long on a busy machine.
    testTimeout: 60_000,
  },
});
