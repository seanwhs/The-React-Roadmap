# The React Roadmap — Complete Learning Suite

**The React Roadmap · Draft Edition** by Sean Wong — a self-contained educational ecosystem: a 25-chapter main book, a 12-lab companion workbook with complete answer keys, an 11-part engineering tutorial series, and an interactive learning hub with a 3D render-pipeline game. Everything is versioned together in this repository, and everything is consistent: the same names, schemas, projects (TaskTracker → WordSeek → Country Explorer → DevDeals), and the same verification culture throughout.

## What is inside

```text
react-roadmap/
├── README.md                          you are here
├── books/
│   ├── main-book.docx                 The React Roadmap — From First Render to Production Storefront (226 pages)
│   ├── main-book.pdf                  same book, PDF for reading anywhere
│   ├── companion-workbook.docx        The React Roadmap Companion Workbook — Labs, Drills & Answer Keys (193 pages)
│   └── companion-workbook.pdf         same workbook, PDF
├── tutorials/                         the 11-part engineering series (one standalone .md per part)
│   ├── part-00-introduction.md        product, architecture, roadmap, workspace
│   ├── part-01-workbench-setup.md     … through part-10-deployment.md
├── website/                           the interactive learning hub (fully self-contained)
│   ├── public/content/                seeded books, PDFs, tutorials, comics, videos, manifest
│   └── src/                           React 19 + Vite + TypeScript + Tailwind v4 + React Three Fiber
└── .github/workflows/
    └── deploy-pages.yml               GitHub Pages deployment (works for monorepo AND standalone website/)
```

## Read it, run it, ship it

**Read online (recommended):** deploy the website (below) — the complete main book, workbook, and tutorial series are readable in the hub, with both PDFs available as direct downloads on the Library shelf. The content ships inside `website/public/content/`, so a fresh clone is complete with zero setup.

**Run the website locally:**

```bash
cd website
npm ci            # deterministic install from the committed package-lock.json
npm run dev       # http://localhost:5173
```

**Verify a project-pages build locally** (the same thing CI does):

```bash
cd website
VITE_BASE=/RepoName/ npm run build
npx serve dist -s
# open http://localhost:3000/RepoName/
```

**Deploy to GitHub Pages:**

1. Push this repository (or copy `website/` into a new repo — the workflow handles both layouts).
2. Repo Settings → Pages → Build and deployment → **Source: GitHub Actions**.
3. Every push to `main` runs `deploy-pages.yml`: `npm ci` → `vite build` with `VITE_BASE: /<repo-name>/` → `index.html` copied to `404.html` (SPA fallback) → deployed. Deep links like `/game` and `/books/main/ch-05` work, no blank pages.

## The curriculum

- **Main book (25 chapters, 6 parts):** the mental model, JSX, components & props, render/diff/commit, state & events, lists & keys, effects, data fetching & custom hooks, routing, context & reducers, forms, Tailwind v4, TypeScript in depth, debugging & error boundaries, and the DevDeals capstone (catalog → cart → checkout → tests → performance → deployment).
- **Companion workbook:** 12 guided labs, 8 drill sets with worked answers, architecture worksheets, 5 debugging crime scenes, review gates, self-assessment rubrics — every answer key complete and self-sufficient.
- **Tutorial series (11 parts):** build TaskTracker end to end with TypeScript 5.x on Node.js 22 LTS — workbench, components, state, keys & effects, custom hooks, data & validation, testing (Vitest), performance, Tailwind & a11y, and a GitHub Pages ship gate. Each part follows Target → Concept → Implementation → Verification, with deep-dive reference sections.
- **Commit Run (the 3D game):** steer a component node through the Trigger → Render → Diff → Commit lanes, collect verified patches, dodge stale spikes and index-key ghosts. Built with React Three Fiber; every obstacle teaches a concept from the books.

## Notes

- All companies, products, datasets, and prices in the books are fictional sample data created for teaching.
- The books are labeled **Draft Edition** on their covers, headers, and footers.
- The author: Sean Wong — Enterprise Architect, AI-Native Full-Stack Developer, and ACTA-certified Technical Trainer based in Singapore, working at the intersection of agentic AI engineering and cybersecurity operations.
