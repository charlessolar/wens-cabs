import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  server: { hmr: false, port: 5173, strictPort: true },
  build: { outDir: "dist" },
});
