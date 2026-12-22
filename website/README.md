# The React Roadmap — Interactive Learning Hub

The companion site for **The React Roadmap** (Draft Edition, Sean Wong): the complete main book and companion workbook readable online, the 11-part tutorial series with syntax-highlighted code, **Commit Run** (a React Three Fiber game about the render pipeline), a content library with uploader, and global search.

Fully self-contained: all seeded content ships in `public/content/`, so the site is complete on a fresh clone and works unchanged when this folder is copied into its own repository.

## Stack

React 19 · Vite · TypeScript 5.x · Tailwind CSS v4 · shadcn-style UI primitives (Radix) · React Router v7 · React Three Fiber + drei · idb-keyval · react-markdown + rehype-highlight

## Run locally

```bash
npm ci        # deterministic install from the committed lockfile
npm run dev   # http://localhost:5173
```

## Build for GitHub Pages (project sub-path)

```bash
VITE_BASE=/RepoName/ npm run build
npx serve dist -s
# open http://localhost:3000/RepoName/
```

Why this matters and where each piece lives:

| Concern | Implementation |
| --- | --- |
| Base path | `vite.config.ts` reads `process.env.VITE_BASE ?? "/"`; CI injects `VITE_BASE: /${{ github.event.repository.name }}/` |
| Router | `src/main.tsx` uses `<BrowserRouter basename={import.meta.env.BASE_URL}>` |
| SPA fallback | `scripts/copy-404.mjs` runs after every build, copying `dist/index.html` → `dist/404.html` (the build script chains it automatically) |
| Deterministic CI | `.github/workflows/deploy-pages.yml` (one level up in the monorepo) runs `npm ci` with the committed `package-lock.json` and npm caching |
| Content paths | All content is fetched from `${import.meta.env.BASE_URL}content/...` — no hard-coded absolute asset paths |

## Content layout

```text
public/content/
├── manifest.json          the single source of truth: books, parts, chapters,
│                          workbook sections, tutorials, comics, videos, author
├── books/main/            ch-01.md … ch-25.md  (the main book)
├── books/workbook/        wb-front, 12 labs, drills, worksheets, crime scenes, gates, rubrics
├── books/*.pdf            both books' PDFs (direct downloads on the Library shelf)
├── tutorials/             the 11 tutorial parts, mirrored from ../../tutorials
├── assets/                diagrams, cartoons, cover art
├── comics/                the cartoon set (same ten illustrations, shelf copies)
└── videos/                the sample educational animation
```

## Features

- **Learning hub** — chapter-navigated readers for the main book and workbook (progress tracking, interactive checklists that persist, prev/next, PDF downloads), and a tutorial reader with status banners.
- **Commit Run** — a 3D lane-runner built with React Three Fiber: collect verified patches, dodge stale spikes and index-key ghosts; each phase explains itself.
- **Library** — upload books (.pdf/.docx), docs (.md/.txt), comics (images), videos (mp4 or links), and stories (pasted markdown). Blobs persist in IndexedDB (idb-keyval); export/import as a JSON pack; shipped content is displayed alongside your uploads.
- **Search** — ⌘K / `/` opens a global search across every book, workbook section, and tutorial.

## Deployment

The monorepo's `.github/workflows/deploy-pages.yml` builds and deploys on every push to `main`. It detects the website directory automatically (`website/` in the monorepo, or the repo root if this folder's contents were copied standalone), runs `npm ci`, builds with the injected base path, guarantees the `404.html` fallback, and deploys via `actions/deploy-pages@v4`. After the first deploy, check repo Settings → Pages → Source is **GitHub Actions**.
