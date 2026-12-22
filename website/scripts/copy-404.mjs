// GitHub Pages SPA support. Runs after `vite build` (see package.json).
// 1. Writes <route>.html copies of index.html so known deep links return 200.
// 2. Writes 404.html as the fallback for any other path.
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dist = join(dirname(fileURLToPath(import.meta.url)), "..", "dist");
const index = join(dist, "index.html");

if (!existsSync(index)) {
  console.error("copy-404: dist/index.html not found — run vite build first.");
  process.exit(1);
}

const m = JSON.parse(readFileSync(join(dist, "content", "manifest.json"), "utf8"));
const slug = (file) => file.replace(/\.md$/, "");
const routes = [
  "books/main",
  "books/workbook",
  "tutorials",
  "game",
  "library",
  "about",
  ...m.books.main.parts.flatMap((p) => p.chapters.map((c) => `books/main/${slug(c.file)}`)),
  ...m.books.workbook.sections.map((s) => `books/workbook/${slug(s.file)}`),
  ...m.tutorials.map((t) => `tutorials/${slug(t.file)}`),
];

for (const route of routes) {
  const target = join(dist, `${route}.html`);
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(index, target);
}
copyFileSync(index, join(dist, "404.html"));
console.log(`copy-404: wrote ${routes.length} route pages and 404.html`);
