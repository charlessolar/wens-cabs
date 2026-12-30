import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "./",
  server: { hmr: false, port: 5176, strictPort: true },
  build: { outDir: "dist" },
  test: {
    testTimeout: 30000,
    coverage: {
      provider: "v8",
      include: ["src/rules/**"],
      reporter: ["text"],
      thresholds: { lines: 70 },
    },
  },
});
