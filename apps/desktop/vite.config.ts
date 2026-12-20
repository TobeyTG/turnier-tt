import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import path from "node:path";
import pkg from "./package.json" with { type: "json" };

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  plugins: [tanstackRouter({ target: "react", autoCodeSplitting: true }), react(), tailwindcss()],
  clearScreen: false,
  server: {
    strictPort: true,
    port: 3003,
  },
  envPrefix: ["VITE_", "TAURI_ENV_*"],
  define: { "import.meta.env.APP_VERSION": JSON.stringify(pkg.version) },
  build: {
    outDir: "out",
    target: process.env.TAURI_ENV_PLATFORM == "windows" ? "chrome120" : "safari17",
    minify: !process.env.TAURI_ENV_DEBUG,
    sourcemap: !!process.env.TAURI_ENV_DEBUG,
  },
});
