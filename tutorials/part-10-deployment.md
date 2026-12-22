Status: Completed [Parts 0-9] | Active: [Part 10] | Next: [None — series complete]

[← Part 9: Styling & Accessibility](part-09-styling-and-a11y.md)

# Part 10 · Deployment: From Workbench to the Web

> [!NOTE]
> **Where we are:** Ten parts of workbench discipline, and the app still exists only on your machine. Nobody else has ever seen TaskTracker. This part ships it: a production build, a base path so the app survives a sub-address, a fallback so a stranger's mistyped link still lands in the app, and a GitHub Actions pipeline that rebuilds and publishes on every push — reproducibly, and without a single secret.

## The Contract for This Part

By the end, TaskTracker lives at a URL you can send to anyone: built by `npm run build`, published by a workflow that checks out clean, caches its downloads, and installs from the lockfile. The house rules complete their arc: **everything verifiable** becomes a final checklist that ends with the stranger's-URL test, and **production-grade from day one** turns out to mean this — ten parts of verified behavior, typed contracts, and measured performance, and the deploy step is boring. Boring is the goal. The one-time Pages setting, the workflow file, and the checklist below are everything between this part and a public URL.

## Step 1 · The Production Build

### The Target

`npm run build` producing a `dist/` directory of minified, fingerprinted assets — and an understanding of why the dev server's magic does not travel.

### The Concept

**What** is the production build? A compile step that turns the workbench into cargo: TypeScript checked first (`tsc -b` refuses to ship a type error), then Vite bundles every module, minifies, and writes files whose names carry a **content hash** — a short fingerprint of what is inside. **Why** hash the names? Browsers cache aggressively; the moment the contents change, the name changes, so every deploy is cache-busted and every cache is honest. **When** do you run it? Locally to prove it builds, and in CI to publish.

The analogy: the dev server is the kitchen — fast, forgiving, everything within reach. The build packs the finished dishes into sealed cartons labeled with a tamper-evident seal number: same contents, same number; new contents, new number.

### The Implementation

```json
// package.json — the scripts this part relies on
{
  "scripts": {
    "build": "tsc -b && vite build",
    "postbuild": "cp dist/index.html dist/404.html",
    "preview": "vite preview"
  }
}
```

The `postbuild` script is npm doing you a favor: after `build` succeeds, npm runs `postbuild` automatically. Why it exists is Step 3.

### The Verification

```bash
npm run build
```

Expected output:

```text
> tasktracker@0.0.0 build
> tsc -b && vite build

✓ 38 modules transformed.
dist/index.html                   0.46 kB │ gzip:  0.30 kB
dist/assets/index-B4vp4nQw.js   187.42 kB │ gzip: 59.89 kB
dist/assets/index-Cj5AoiqL.css   12.87 kB │ gzip:  3.04 kB
✓ built in 1.42s
```

Three files: the shell, the bundle, the styles. The 187 kB is the unminified-plus-minified pair — React, the app, and Part 9's Tailwind output, compressed to 60 kB on the wire. Troubleshooting:

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `tsc` errors stop the build | Type errors exist that the dev server never surfaced | Fix them — the gate is doing its job, not failing |
| Build succeeds but the page is blank in preview | A base-path mismatch | Step 2 is exactly about this |
| No `dist/` directory | The build ran in the wrong directory | Run it at the project root, next to `vite.config.ts` |

## Step 2 · The Base Path: Building for a Sub-Address

### The Target

`vite.config.ts` reading a base from the environment, a build prefixed with `/tasktracker/`, and eyes on `dist/index.html` confirming every asset URL moved with it.

### The Concept

**What** is the base path? The prefix Vite writes onto every asset URL it emits. **Why** does it matter? GitHub Pages project sites live at `https://<username>.github.io/<repository>/` — a sub-address, not the domain root. A build hard-coded to `/assets/index-B4vp4nQw.js` asks a server, at some stranger's browser, for a file that does not exist there, and the visitor gets a blank page: the most classic deployment failure there is. **When** do you set it? At build time, from the environment, so the same config serves local development from the root and Pages from the sub-address.

The analogy: the assets' URLs are addresses on envelopes. The base decides whether the address is a city root or an apartment inside a block — and every envelope must agree.

> [!WARNING]
> **Secret hygiene, stated once and remembered always:** Vite exposes variables prefixed `VITE_` to the app *by design*, and inlines them into the bundle at build time — `import.meta.env.VITE_BASE` is not fetched from anywhere; it is printed into the JavaScript every visitor downloads. That is precisely why `VITE_BASE` is safe to ship: it is a public fact. The corollary is absolute: an API key, a token, or anything you would not print on a billboard never goes in a `VITE_` variable. Secrets belong on a server that the browser talks to, and this series' static app deliberately has none.

### The Implementation

```ts
// vite.config.ts
// The base for every emitted asset URL. Local builds serve from the root;
// a sub-address arrives through the environment at build time.
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  base: process.env.VITE_BASE ?? "/",
  plugins: [react(), tailwindcss()],
});
```

Build for the sub-address:

```bash
VITE_BASE=/tasktracker/ npm run build
```

### The Verification

Ask the emitted shell where its assets live:

```bash
grep -o 'src="[^"]*"' dist/index.html
```

```text
src="/tasktracker/assets/index-B4vp4nQw.js"
```

The stylesheet agrees:

```bash
grep -o 'href="[^"]*\.css"' dist/index.html
```

```text
href="/tasktracker/assets/index-Cj5AoiqL.css"
```

Every envelope moved together. The local proof: `npm run preview` serves `dist/` with the same base applied — the app answers at `http://localhost:4173/tasktracker/`, not at the domain root. The door moved with the build. Troubleshooting:

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Blank page on the deployed site, errors for `/assets/...` 404 | Base mismatch: built for `/`, served from a sub-address | Rebuild with `VITE_BASE` set to the real sub-address, with both slashes |
| The app loads but styles are missing | Only some URLs got the prefix | The base must come from config (as above), not hand-edited HTML |
| Something sensitive appears in `dist/assets/*.js` | A secret was named `VITE_`-something | Rotate the secret immediately; it is public now |

## Step 3 · The SPA Fallback: dist/404.html

### The Target

A copy of the app shell named `404.html`, so GitHub Pages answers *any* path under your app with TaskTracker instead of its own error page.

### The Concept

TaskTracker is a single-page app: one HTML shell loads, and JavaScript does the rest. GitHub Pages, however, serves plain files — it has no knowledge of your app and no route logic. Ask it for a path it does not have, and it serves one file: `404.html`. The trick is that nobody said what that file must contain. Copy the built shell onto that name, and every unknown path delivers the app after all.

The analogy: a concierge who, whatever room number you ask for, walks you into the lobby instead of leaving you in the street. One nuance worth knowing: Pages still sends the HTTP status `404` with that file — `curl -I` will say `404` while the browser calmly renders the app in the body. The status is for machines; the bytes are for people.

### The Implementation

The `postbuild` script from Step 1 does the work on every build:

```json
// package.json — scripts, again, with the fallback line doing its job
{
  "scripts": {
    "build": "tsc -b && vite build",
    "postbuild": "cp dist/index.html dist/404.html",
    "preview": "vite preview"
  }
}
```

### The Verification

```bash
VITE_BASE=/tasktracker/ npm run build
ls dist/
```

Expected output:

```text
404.html
assets
index.html
```

And the deep-link proof, locally — vite's preview falls back to the shell for unknown paths, which is exactly what Pages will do with `404.html`:

```bash
curl -s http://localhost:4173/tasktracker/anything/at/all | head -4
```

```text
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
```

Whatever path a stranger lands on, the shell answers, and the app takes over. Troubleshooting:

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `404.html` missing after a build | The `postbuild` script is absent or misspelled | npm runs it only when named exactly `postbuild` |
| The fallback serves but assets 404 | The shell was built with the wrong base | Rebuild with the correct `VITE_BASE`; the shell and its asset URLs must agree |
| Local curl gets a real 404 page | The preview server was started before the build | Restart `npm run preview` after building |

## Step 4 · The Pipeline: GitHub Actions Deploys on Push

### The Target

`.github/workflows/deploy-pages.yml` — a two-job workflow that rebuilds TaskTracker from a clean checkout on every push to `main` and publishes it to GitHub Pages.

### The Concept

**What** is the pipeline for? Reproducibility. Your laptop has caches, editor leftovers, and a running dev server; the workflow has none — it checks out the repository cold, installs from `package-lock.json` with `npm ci` (the strict sibling of `npm install`: exactly the lockfile, no improvisation), builds, and publishes. If it only works on your machine, the recipe is wrong; the pipeline is the stranger who cooks the recipe in a spotless kitchen.

Two clauses deserve their names explained. `actions/cache` keeps npm's download cache in `~/.npm`, keyed on a hash of the lockfile — when dependencies have not changed, the key matches and the downloads are already there. The `concurrency` group lets a new run replace a stale one without two deploys racing. The `permissions` block grants the workflow exactly three powers: read the code, write Pages, and hold the OIDC token Pages' deploy action trades on — nothing more.

The analogy for the whole arrangement: the series kept the ledger, the accountant, and the stopwatch. The pipeline is the notary: it witnesses the recipe producing the artifact, every time, from scratch.

### The Implementation

One-time setup, in the repository on GitHub: open **Settings**, then **Pages**, and set **Build and deployment → Source** to **GitHub Actions**. Pages will now accept deployments from the workflow below and nothing else.

```yaml
# .github/workflows/deploy-pages.yml
# Every push to main rebuilds TaskTracker from a clean checkout and
# publishes it to GitHub Pages. No secrets are involved anywhere.
name: Deploy to GitHub Pages

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: false

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: 22

      - name: Cache npm downloads
        uses: actions/cache@v4
        with:
          path: ~/.npm
          key: npm-${{ runner.os }}-${{ hashFiles('**/package-lock.json') }}
          restore-keys: npm-${{ runner.os }}-

      - name: Install
        working-directory: website
        run: npm ci

      - name: Build
        working-directory: website
        env:
          VITE_BASE: /${{ github.event.repository.name }}/
        run: npm run build

      - name: Upload the artifact
        uses: actions/upload-pages-artifact@v3
        with:
          path: website/dist

  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

> [!NOTE]
> The workflow assumes the series' layout, with the app living in `website/`. If your app lives at the repository root, change that one path: delete the two `working-directory: website` lines and set the artifact `path` to `dist`. Nothing else moves. Note the base path needs no editing in either case: `github.event.repository.name` is the repository's own name, so `VITE_BASE` always matches the sub-address Pages serves — the workflow cannot disagree with itself.

### The Verification

Commit the workflow, push, then watch from the terminal:

```bash
gh run list --limit 1
```

```text
STATUS     TITLE                   WORKFLOW          EVENT  ELAPSED  AGE
completed  Deploy to GitHub Pages  deploy-pages.yml  push   48s      1m
```

The run's summary prints the URL — `https://<username>.github.io/<repository>/` — and the stranger's checks begin:

```bash
curl -I https://<username>.github.io/<repository>/
```

```text
HTTP/2 200
```

```bash
curl -I https://<username>.github.io/<repository>/some/deep/link
```

```text
HTTP/2 404
```

Read that `404` with Step 3's nuance: the status is Pages being honest about the path, the body is `404.html`, which is TaskTracker. The browser renders the app. Troubleshooting:

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| The deployed site is Pages' own 404 page | Source not switched to GitHub Actions in Settings | Do the one-time setup, then re-run the workflow |
| Green locally, red in CI | `package-lock.json` not committed, or `npm ci` found drift | Commit the lockfile; `npm ci` is strict by design |
| Live site loads but assets 404 | The base did not reach the build | Check the `VITE_BASE` env in the Build step and the `??` fallback in config |
| The workflow never triggers | It is not on `main`, or `on:` was edited away | Push the file to the branch the trigger watches |

## The Final Verification Checklist

The series' last house ritual — every box provable, none of them vibes:

- [ ] A fresh clone in a new directory passes `npm ci` and `npm run build` — the recipe works in a spotless kitchen
- [ ] `dist/404.html` exists after every build (the `postbuild` line ran)
- [ ] `grep -o 'src="[^"]*"' dist/index.html` shows asset URLs under the deployed base path
- [ ] A deep link such as `https://<username>.github.io/<repository>/whatever` renders the app, not Pages' error page
- [ ] The stranger's-URL test: open the live URL in a private window, on another device, on another network — if TaskTracker loads there, it loads for anyone
- [ ] No `VITE_` variable anywhere holds anything but public facts; grep `dist/assets` for anything that would embarrass a billboard
- [ ] The Part 7 suite is green in the same commit that ships — behavior and deployment verified together

> [!IMPORTANT]
> **Part 10 · Key Concepts**
>
> - `npm run build` is a gate: `tsc -b` refuses to ship type errors, Vite minifies and fingerprints what remains.
> - Hashed asset names make caches honest: contents change, names change, browsers re-fetch.
> - The base path is a build-time fact — `VITE_BASE` arrives through the environment and lands on every asset URL.
> - `VITE_`-prefixed variables are public by design; secrets belong on a server, and this app deliberately has none.
> - `dist/404.html` turns GitHub Pages' one fallback file into the app shell; a `404` status with your body is a deployed SPA.
> - `npm ci` plus a lockfile hash makes the pipeline reproducible; the workflow holds exactly three permissions.

## Deep Dive & Reference

Trade-offs worth arguing about. GitHub Pages versus Netlify, Vercel, or Cloudflare Pages: Pages is free, simple, and static-only — perfect for this series, and precisely right until you need server logic; the commercial hosts add preview deployments per pull request and edge functions, and each would replace only Step 4, never Steps 1 through 3. The static constraint is a reminder in disguise: Part 6's mock API exists because a static site has no backend — the day TaskTracker gains a real server, the deployment story gains a second half. The monorepo `working-directory` pattern versus a root app: the sub-directory costs two lines in the workflow and buys a repository that can hold the app, the docs, and the assets together; neither layout is wrong, and only the `website/` path moves between them. Immutable caching: hashed names let a server say "cache forever" for assets while `index.html` stays no-cache — a configuration Pages applies for you, and one to re-create by hand on other hosts.

| Command | What it does | When |
| --- | --- | --- |
| `npm run build` | Type-checks, bundles, minifies, fingerprints into `dist/` | Locally, and inside CI |
| `VITE_BASE=/path/ npm run build` | Same, with every asset URL prefixed | Builds destined for a sub-address |
| `npm run preview` | Serves `dist/` locally, honoring the base | Checking a build before pushing |
| `postbuild: cp dist/index.html dist/404.html` | Clones the shell onto Pages' fallback name | Every build, automatically |
| `gh run list` | Shows pipeline status from the terminal | After every push |
| `npm ci` | Installs exactly the lockfile, no drift | Fresh clones and CI |

## What's Next

There is no next part — the roadmap is closed. Eleven parts ago, [Part 0](part-00-introduction.md) drew a map and dared you to walk it: a workbench, a component, state, lists, hooks, the network, tests, performance, style, access, and now a public URL. Open that roadmap one last time and check the final box against this checklist; the series' milestone gate is yours to close. Where you go after is yours to draw: a real router, a real backend, end-to-end tests in a real browser — every one of them a road this series has already taught you to walk with the same discipline. The ledger is balanced, the name tags are on, the app is live. Ship something else.
