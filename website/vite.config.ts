import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import path from "node:path"

// The base path is injected by CI (VITE_BASE=/<repo-name>/) so the site works
// when served from a GitHub Pages project sub-path. Locally it defaults to "/".
// This single switch is what prevents the classic "blank page on Pages" failure.
const base = process.env.VITE_BASE ?? "/"

export default defineConfig({
  base,
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  build: {
    chunkSizeWarningLimit: 1500,
  },
})
