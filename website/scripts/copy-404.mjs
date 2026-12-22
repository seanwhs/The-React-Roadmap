// SPA fallback for GitHub Pages: Pages serves /404.html for unknown paths,
// and an identical copy of index.html there lets React Router take over
// any deep link. Runs after every `vite build` (see package.json scripts).
import { copyFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const distIndex = join(root, "dist", "index.html");
const dist404 = join(root, "dist", "404.html");

if (!existsSync(distIndex)) {
  console.error("copy-404: dist/index.html not found — run vite build first.");
  process.exit(1);
}
copyFileSync(distIndex, dist404);
console.log("copy-404: wrote dist/404.html (SPA fallback for GitHub Pages)");
