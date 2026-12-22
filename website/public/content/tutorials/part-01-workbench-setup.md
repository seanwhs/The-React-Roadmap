Status: Completed [Part 0] | Active: [Part 1] | Next: [Part 2]

# Part 1 · The Workbench: Node 22, npm, and Your First Vite Project

Series nav: [Part 0](part-00-introduction.md) · [Part 1](part-01-workbench-setup.md) · [Part 2](part-02-first-component.md) · [Part 3](part-03-state-and-events.md) · [Part 4](part-04-lists-keys-and-effects.md) · [Part 5](part-05-custom-hooks.md)

> [!NOTE]
> **Where we are:** Part 0 gave you the map. Today you build the machine: a Node.js 22 LTS runtime managed by nvm, a scaffolded Vite + React + TypeScript project called `tasktracker`, strict TypeScript settings read line by line, a Git repository, and a running dev server you can prove exists. Everything here is mechanical — but it is also where most tutorials say "just install Node" and lose half their readers to version chaos. We will not.

## The Target

By the end of this part, exactly this will be true on your machine:

- The command `node -v` prints `v22.14.0` (or any `v22.x`), in any new terminal, wherever you are.
- The project `~/dev/react-roadmap-labs/tasktracker` exists, scaffolded by Vite from the `react-ts` template, with dependencies installed.
- `npm run dev` serves the default scaffold app at `http://localhost:5173`, and the browser shows the Vite + React welcome screen.
- The project is a Git repository with an initial commit, and the scaffold's TypeScript config is tightened to full strictness.

## The Concept

Three tools, three jobs. **Node.js** is a JavaScript runtime — a program that executes JavaScript outside a browser. You never ship Node to users; you use it to *run the tools that build and serve* your app. **npm** is Node's package manager: it downloads libraries into `node_modules/` and records exact choices in `package.json`. **Vite** (French for "fast", pronounced "veet") is both a dev server and a production bundler: during development it serves your source files nearly as-is with on-the-fly transformation, and for production it packs everything into optimized static files.

The analogy that will recur all series: **the toolchain is a kitchen**. Node is the power supply, npm is the pantry delivery service, Vite is the cook. You are the chef — and the first rule of the kitchen is mise en place: ingredients labeled, versions pinned, everything verifiable.

**Why nvm for Node?** Projects pin different Node versions; a global install gives you exactly one, forever, with upgrades done by hand and breakage done for free. **nvm** (Node Version Manager) installs multiple versions side by side and switches per shell. One command installs, one command selects, and a `.nvmrc` file in the project tells every future terminal which version this project expects. In a team, that file is documentation that runs.

> [!IMPORTANT]
> **Secret hygiene starts here.** Everything a browser downloads is public — including any "config" baked into client code. Vite exposes only environment variables prefixed with `VITE_` to your app, so treat even those as public. Real secrets (API keys, tokens) belong in server-side code or a backend you call, never in `tasktracker/src`. This series needs no secrets at all, which is the safest configuration of all.

## The Implementation

Open a terminal in `~/dev/react-roadmap-labs` from Part 0. Work top to bottom; do not skip a command, because each block's expected output confirms the previous one landed.

### Step 1: Install Node 22 via nvm

```bash
# Install nvm itself (v0.40.3 is the current release line; it manages Node, not npm projects)
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash

# Load nvm into the current shell (new terminals get it automatically from your shell profile)
source ~/.nvm/nvm.sh

# Install and select Node 22 LTS, then pin it for this project
nvm install 22
nvm use 22
nvm alias default 22
```

Expected output, trimmed to the lines that matter:

```text
% nvm install 22
Downloading and installing node v22.14.0...
Now using node v22.14.0 (npm v10.9.2)
% node -v
v22.14.0
% npm -v
10.9.2
```

### Step 2: Scaffold the Vite react-ts project

```bash
cd ~/dev/react-roadmap-labs
npm create vite@latest tasktracker -- --template react-ts
cd tasktracker
npm install
```

Expected output:

```text
% npm create vite@latest tasktracker -- --template react-ts
✔ Scaffolding project in /home/you/dev/react-roadmap-labs/tasktracker...
Done. Now run:

  cd tasktracker
  npm install
  npm run dev

% npm install
added 152 packages, and audited 153 packages in 9s

found 0 vulnerabilities
```

The `--` before `--template` matters: it passes the flag to Vite's scaffolder instead of npm itself. The scaffold is deliberately tiny — about a dozen source files — because every file it contains is one you will read, and several you will replace in Part 2.

### Step 3: Read the scaffold you now own

Never run code you have not read. These are the four files that define the app's shape; open each and compare against the listing.

```tsx
// src/main.tsx — the entry point: finds the DOM node and mounts React into it
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

```tsx
// src/App.tsx — the scaffold's sample component; Part 2 replaces it entirely
import { useState } from "react";
import viteLogo from "/vite.svg";
import reactLogo from "./assets/react.svg";

function App() {
  const [count, setCount] = useState(0);
  return (
    <>
      <div>
        <a href="https://vite.dev" target="_blank">
          <img src={viteLogo} className="logo" alt="Vite logo" />
        </a>
        <a href="https://react.dev" target="_blank">
          <img src={reactLogo} className="logo react" alt="React logo" />
        </a>
      </div>
      <h1>Vite + React</h1>
      <button onClick={() => setCount((count) => count + 1)}>
        count is {count}
      </button>
    </>
  );
}

export default App;
```

```tsx
// vite.config.ts — the dev server and bundler configuration
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
});
```

```html
<!-- index.html — the single HTML page; the <div id="root"> is React's mount point -->
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>tasktracker</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

Three observations worth stating aloud. The `!` in `getElementById("root")!` is TypeScript's non-null assertion — you are telling the compiler "this element exists; trust me", acceptable exactly once, at the entry point. `StrictMode` renders every component twice in development to surface impure code early; it is free bug detection. And the script tag points at TypeScript source — the browser never sees TypeScript; Vite transpiles it on the way through.

### Step 4: The npm scripts and strict TypeScript flags

`package.json` defines the commands you will run all series:

```json
{
  "name": "tasktracker",
  "private": true,
  "version": "0.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "lint": "eslint .",
    "preview": "vite preview"
  }
}
```

`dev` runs the dev server; `build` first type-checks the whole project with `tsc -b` and only then bundles; `preview` serves the built output as a rehearsal for production. Now open `tsconfig.app.json` — the config that governs your app source — and confirm it matches this listing:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "noEmit": true,
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,
    "noUncheckedSideEffectImports": true,
    "verbatimModuleSyntax": true
  },
  "include": ["src"]
}
```

The flags worth knowing by name: `strict` turns on the whole family of null-and-type checks — this one word is most of TypeScript's value. `noUnusedLocals` and `noUnusedParameters` refuse dead code. `verbatimModuleSyntax` forces you to write `import type` for type-only imports, which keeps type imports out of the runtime bundle. `noUncheckedSideEffectImports` makes bare side-effect imports be resolved — an import that does not exist is now an error, not a silent no-op. This series' contract is **production-grade from day one**, so nothing gets loosened later.

### Step 5: Git init and the first verification run

```bash
cd ~/dev/react-roadmap-labs/tasktracker

# Pin the Node version for every future terminal in this folder
echo "22" > .nvmrc

# The scaffold already ships a .gitignore covering node_modules/ and dist/ — check it
cat .gitignore

git init
git add .
git commit -m "Scaffold tasktracker with Vite react-ts template"
```

Expected output:

```text
% git init
Initialized empty Git repository in /home/you/dev/react-roadmap-labs/tasktracker/.git/
% git add .
% git commit -m "Scaffold tasktracker with Vite react-ts template"
[main (root-commit) 4f9c1ab] Scaffold tasktracker with Vite react-ts template
 17 files changed, 1546 insertions(+)
```

Now the moment the whole part exists for:

```bash
npm run dev
```

```text
  VITE v7.1.7  ready in 289 ms

  ➜  Local:   http://localhost:5173/
  ➜  Network: use --host to expose
  ➜  press h + enter to show help
```

Open `http://localhost:5173` in a browser. You should see the Vite + React welcome screen with two logos and a working counter button. Edit `src/App.tsx`, change the heading text to "TaskTracker soon", save, and watch the browser update without a reload — that is **HMR** (Hot Module Replacement): Vite pushes just the changed module over a WebSocket and the page re-renders in place. Stop the server with `Ctrl+C`.

## The Verification

Run every gate; each one is proof, not ceremony:

```bash
node -v && npm -v        # v22.14.0 / 10.9.2 — the pinned runtime
npm run dev              # serves at http://localhost:5173; browser shows the scaffold app
npm run build            # tsc -b passes, then Vite writes dist/
npm run lint             # 0 errors on the pristine scaffold
```

Expected `build` output:

```text
% npm run build
> tasktracker@0.0.0 build
> tsc -b && vite build

vite v7.1.7 building for production...
✓ 33 modules transformed.
dist/index.html                  0.46 kB │ gzip:  0.35 kB
dist/assets/react-CHdo5h0h.js  189.71 kB │ gzip: 59.30 kB
✓ built in 1.42s
```

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `nvm: command not found` after install | Shell profile not reloaded | Close and reopen the terminal, or `source ~/.nvm/nvm.sh` |
| `npm create vite` hangs on prompts | Missing `--` before `--template` | Re-run with the exact flags shown in Step 2 |
| `EACCES` errors during `npm install` | Node installed with sudo | Use nvm only; never `sudo npm` |
| Port 5173 already in use | Another dev server running | Vite auto-falls back to 5174 — read the URL it prints |
| `node -v` shows an old version | Default alias not set | `nvm alias default 22`, then reopen the terminal |
| Browser shows blank page | Wrong URL or server stopped | Check the terminal URL; restart `npm run dev` |

## Break It, Fix It: The TypeScript Net Is Real

Do not trust claims — tripwire them. Open `src/App.tsx` and deliberately break it: change `const [count, setCount] = useState(0);` to `const [count, setCount] = useState<string>("zero");`. The button's `setCount((count) => count + 1)` now adds `1` to a string. Run the gate:

```text
% npm run build
> tasktracker@0.0.0 build
> tsc -b && vite build

src/App.tsx:12:36 - error TS2365: Operator '+' cannot be applied to types 'string' and 'number'.

12   <button onClick={() => setCount((count) => count + 1)}>
                                       ~~~~~~~~~~~~~~~~~~~~

Found 1 error in src/App.tsx:12
```

The build refused to produce a bundle — the bug died in CI, not in a user's browser. That is the entire value proposition of TypeScript: the type check is a net, and `npm run build` is the first thing that walks into it. Revert the line, re-run `npm run build`, watch it go green, and keep the memory of that red output: you will see it on purpose several times in this series.

## Deep Dive and Reference

The main trade-off this part made is the toolchain's shape. Vite's dev server serves unbundled source over native ES modules, so startup and HMR stay instant even as the project grows — the cost is that development behavior and built behavior are not literally identical, which is why `npm run preview` exists to rehearse the real artifact. nvm similarly trades a little ceremony (one install script, one alias) for isolation between projects — a global Node install is faster to set up once and slower forever after, especially the day a second project needs a different version.

The other quiet decision is the scaffold's minimalism. It ships no router, no state library, no CSS framework — and none of that is accidental; Part 6 adds Tailwind CSS v4 only when the UI exists to be styled, and Part 8 adds a router only when there are views to route between. Dependencies are a budget; spend them when the need is real, not because a starter template included them.

| Command | What it does | When you run it | Frequency |
| --- | --- | --- | --- |
| `nvm use 22` | Select Node 22 in this shell | Whenever `node -v` looks wrong | Rarely |
| `npm install` | Restore dependencies from package-lock | Fresh clone; after adding a dep | Rarely |
| `npm run dev` | Dev server + HMR at :5173 | Start of every work session | Constantly |
| `npm run build` | Type-check, then bundle to dist/ | Before committing; before deploys | Daily |
| `npm run lint` | ESLint static analysis | Before committing | Daily |
| `npm run preview` | Serve the built dist/ locally | Rehearsing a production build | Per release |

> [!KEYCONCEPT]
> **Part 1 · Key Concepts**
>
> - Node runs tools; npm manages packages; Vite serves (dev) and bundles (build).
> - nvm installs and switches Node versions per shell; `.nvmrc` pins one per project.
> - `npm run dev` + HMR = edit-save-see in under a second, no reload.
> - `strict: true` and friends are the net: the build refuses broken types.
> - Client bundles are public by definition; secrets never live in `src/`.
> - Read the scaffold before you replace it — no file is magic.

## What's Next

The scaffold's counter is a toy. In Part 2 you replace it with the real thing: the canonical `Task` schema in `src/data/tasks.ts`, your first typed components with props interfaces, and the TaskTracker shell rendering four seed tasks — [Part 2](part-02-first-component.md).
