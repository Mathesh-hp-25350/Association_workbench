import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      "@shared": path.resolve(__dirname, "../shared"),
    },
  },
  server: {
    port: 2404,
    strictPort: true,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:2405",
        changeOrigin: false,
      },
      "/auth": {
        target: "http://127.0.0.1:2405",
        changeOrigin: false,
      },
      "/shared-data": {
        target: "http://127.0.0.1:2405",
        changeOrigin: false,
      },
    },
  },
  build: {
    outDir: "dist",
    sourcemap: false,
    chunkSizeWarningLimit: 900,
  },
});
