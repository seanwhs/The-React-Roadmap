# Lab 1 · Assemble the Workbench

Companion to Chapter 2 — *Your Workbench: Environment & Tooling*. Engineers lose entire afternoons to environments that half-work, so this lab makes yours boring, predictable, and verifiable: Node 22 through nvm, a real `tasktracker` project from the Vite `react-ts` template, every scaffold file read like a stage play, and a dev server you can edit against. The least glamorous hour in the book — and the one that makes every later hour possible.

## The Target

When this lab is done, you can demonstrate all of this:

- `node --version` prints `v22.x.x` and `npm --version` prints `10.x.x` or newer, in a *fresh* terminal.
- A folder `tasktracker` exists, scaffolded with the `react-ts` template, dependencies installed from the lockfile.
- `npm run dev` serves `http://localhost:5173`; editing `src/App.tsx` updates the browser without a reload.
- You can name the job of every file in the scaffold table without looking.
- `src/components`, `src/data`, and `src/lib` exist, and you can say what each is for.
- You have watched `npm ci` refuse a desynchronized lockfile, and you know why it refused.

## The Concept

**What** are you assembling? Three layers: **Node.js** executes JavaScript outside the browser (the bundler, dev server, and type checker live there), **npm** fetches other people's code into `node_modules/` under the terms `package.json` declares, and **Vite** serves your modules natively in development and bundles, tree-shakes, and minifies for production.

**Why** a version manager instead of a system installer? Because projects pin different Node versions, and nvm lets each project get what it needs without a knife fight on your `PATH` — the ordered list of directories your shell searches for commands. This book standardizes on **Node 22 LTS**: the long-term-support line, security-fixed on a schedule, the same version Chapter 24's CI will use.

**When** do `npm install` and `npm ci` differ? `package.json` declares intent (a range like `"^19.3.1"`); `package-lock.json` pins reality. `npm install` respects the lockfile and updates it when dependencies change; `npm ci` installs *precisely* what the lockfile says and refuses loudly if the files disagree — automation uses it because identical lockfiles produce identical machines.

**How** will you work? Install the runtime, verify before you trust, scaffold, read what the tool generated, run it, edit it, and break the lockfile contract once — on purpose — so its error message is a memory instead of a surprise.

## Time & Prerequisites

**Time:** 40–45 minutes of work; first-time downloads can take longer on slow networks.

**Prerequisites:** a computer with internet access, a terminal, and an editor that shows TypeScript errors (VS Code is the book's default). No chapters strictly required, but Chapter 1's model and Chapter 2's narrative make each step mean something.

## The Work

1. **Explain — verify before you trust.** Every lab begins with a version check, because expensive debugging sessions start with wrong runtimes. Check what you have right now, before installing anything:

   ```bash
   node --version
   npm --version
   ```

   If `node` prints `command not found`, you are starting clean — good. If it prints v14, v16, or v18, an old Node already lives on your machine; the debugging challenge below covers exactly this disease.

2. **Build — install nvm, then Node 22.** A version manager keeps Node out of the system directories and gives every shell a switchable version:

   ```bash
   curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash
   ```

   Close and reopen your terminal (nvm edits your shell profile — the new `PATH` exists only in fresh shells), then:

   ```bash
   nvm install 22
   nvm use 22
   nvm alias default 22
   ```

   `nvm alias default 22` is the step people skip and regret: it makes every *future* terminal open on Node 22. Verify in a brand-new terminal:

   ```bash
   node --version
   # → v22.x.x   (any v22 is fine)
   npm --version
   # → 10.x.x or newer
   ```

   **Question (answer in the key):** why does the fix for a wrong Node version belong in the shell *profile* and the nvm *alias*, not in a manual copy of the node binary?

3. **Build — scaffold the tasktracker project.** From your projects folder:

   ```bash
   npm create vite@latest tasktracker -- --template react-ts
   cd tasktracker
   npm install
   ```

   The scaffold prints something like:

   ```text
   Scaffolding project in /home/you/projects/tasktracker
   Done. Now run:
     cd tasktracker
     npm install
     npm run dev
   ```

   `npm install` reads the shipped lockfile and fetches exactly those versions into `node_modules/`:

   ```text
   added 150 packages, and audited 151 packages in 4s
   ```

4. **See — read every file like a stage play.** Scaffolding tools are not magic; every generated file has a job you can name. Open the folder in your editor and meet the cast:

   | File | Its job in one sentence |
   | --- | --- |
   | `index.html` | The single real HTML page; loads `/src/main.tsx` inside a `<div id="root">` |
   | `src/main.tsx` | The entry point: imports styles, creates the React root, renders `<App />` |
   | `src/App.tsx` | The starter component you will edit in step 6 |
   | `src/index.css` | Global styles |
   | `vite.config.ts` | Build-tool configuration: the React plugin and any aliases |
   | `tsconfig*.json` | How strict the TypeScript compiler is and which files it checks |
   | `package.json` | Dependencies and the scripts (`dev`, `build`, `preview`) |
   | `package-lock.json` | Pinned exact versions — commit it, always |
   | `.gitignore` | Skips `node_modules/` (installed, not source) and `dist/` (built, rebuildable) |

   Two files deserve a full read, because every React app begins and ends with them:

   ```tsx
   // src/main.tsx — the front door of the application
   import { StrictMode } from "react";
   import { createRoot } from "react-dom/client";
   import "./index.css";
   import App from "./App.tsx";

   // StrictMode is a lie detector: in development it double-invokes
   // components and effects so hidden side effects reveal themselves
   // as visible bugs now, not silent debt in production.
   createRoot(document.getElementById("root")!).render(
     <StrictMode>
       <App />
     </StrictMode>,
   );
   ```

   **Question (answer in the key):** what is the exclamation mark in `getElementById("root")!` doing, and who guarantees it is not a lie?

5. **Build — run it.** Start the dev server and open the printed URL:

   ```bash
   npm run dev
   ```

   Expected output:

   ```text
   VITE v7.x.x  ready in 312 ms

   Local:   http://localhost:5173/
   Network: use --host to expose
   ```

   You should see the Vite + React starter page counting clicks. Leave the server running.

6. **Build — make it yours.** Replace `src/App.tsx` with this complete file, save, and watch the browser update without a reload (hot module replacement):

   ```tsx
   // src/App.tsx — first edit: prove the feedback loop
   function App() {
     return (
       <>
         <h1>TaskTracker</h1>
         <p>A screen you will never patch by hand.</p>
       </>
     );
   }

   export default App;
   ```

7. **Build — adopt the folder conventions.** The rest of the book assumes this layout; create it now so future imports have a home:

   ```bash
   mkdir -p src/components src/data src/lib
   ```

   `components/` holds React components, `data/` holds typed sample data, and `lib/` holds logic that is not a component — formatters, validators, and later, custom hooks.

8. **Break — desynchronize the lockfile, on purpose.** Add a dependency to `package.json` *without* running `npm install`, simulating a teammate who edited dependencies by hand. Inside `"dependencies"`, add (keeping the JSON valid — a comma after the previous last entry):

   ```json
   "chalk": "^5.0.0"
   ```

   Now run the command CI will run in Chapter 24:

   ```bash
   npm ci
   ```

   `npm ci` refuses, loudly and correctly:

   ```text
   npm error code EUSAGE
   npm error
   npm error `npm ci` can only install packages when your package.json and package-lock.json or npm-shrinkwrap.json are in sync. Please update your lock file with `npm install` before continuing.
   npm error
   npm error Missing: chalk@5.6.0 from lock file
   npm error Found: (none)
   ```

   (The exact version npm names may differ — it resolves the range against the registry at that moment.) **Fix it** by doing what the error says — the fix is the command, not an edit:

   ```bash
   npm install        # reconciles package.json and the lockfile, installs chalk
   npm ci             # now succeeds
   ```

   Then remove the dependency cleanly, since TaskTracker does not use it:

   ```bash
   npm uninstall chalk
   ```

   **Question (answer in the key):** why does `npm ci` refuse where `npm install` would have shrugged and updated the lockfile?

9. **Teach — name the cast from memory.** Close the editor. On paper or out loud to a rubber duck, state the one-sentence job of these five files: `index.html`, `src/main.tsx`, `src/App.tsx`, `package.json`, `package-lock.json`. Compare with the table in step 4 — every wobble is a file to reopen.

## Checklist

- [ ] A fresh terminal prints `v22.x.x` for `node --version` and `10.x.x` or newer for `npm --version`.
- [ ] `tasktracker/` exists, scaffolded with `--template react-ts`, and `npm install` completed against the lockfile.
- [ ] You can name the job of every file in the scaffold table without looking.
- [ ] `npm run dev` serves `http://localhost:5173`, and editing `src/App.tsx` updates the browser without a reload.
- [ ] `src/components`, `src/data`, and `src/lib` exist, and you can say what each is for.
- [ ] You have seen `npm ci` refuse a desynchronized lockfile, and fixed it with `npm install`.
- [ ] `package-lock.json` exists and would be tracked by git, not ignored (`git status` shows it).
- [ ] You can state the difference between `npm install` and `npm ci` in two sentences.

## Debugging Challenge

You followed every step, and yet — in a brand-new terminal — this happens:

```bash
node --version
# → v16.20.2
```

nvm said `nvm install 22` succeeded. Your teammate's terminal, on the same machine, prints `v22.21.1`. You run two diagnostic commands:

```bash
which -a node
# → /usr/local/bin/node
# → /home/you/.nvm/versions/node/v22.21.1/bin/node

command -v node
# → /usr/local/bin/node
```

And you find this line in `~/.bashrc`, left by a previous project:

```bash
export PATH="/usr/local/bin:$PATH"
```

Diagnose before reading the key: **why does this shell see Node 16 while your teammate's sees Node 22, which binary is "the" node for this shell, and what is the complete fix — immediate, for this shell, and permanent, for every future shell?** There are two distinct problems here; find both.

## Stretch Goals

- **Type-check on demand:** add a `"typecheck": "tsc --noEmit"` script to `package.json` and run `npm run typecheck` — nothing printed, exit 0 is a clean bill of health.
- **Editor armament:** install the ESLint and Prettier extensions if the scaffold ships their configs, then type `class=` in `src/App.tsx` and watch the squiggle arrive before the browser warning could.
- **Second project, same template:** scaffold a `scratchpad` project and run `npm ci` inside it. Compare the two lockfiles — different projects, different pinned realities, which is why the lockfile travels with the project.

## Self-Assessment

Core skill of this lab: **toolchain literacy — installing, verifying, and reasoning about your build environment.**

| Score | What it sounds like |
| --- | --- |
| 1 | I ran the commands; something works, but I could not say which layer does what. |
| 2 | I can name Node, npm, and Vite's roles, and my version check passes. |
| 3 | I can explain package.json vs package-lock.json, and why nvm beats a system installer, with the book open. |
| 4 | I diagnosed the npm ci refusal and the PATH shadowing from the evidence alone, then verified each fix. |
| 5 | I could set up a colleague's machine cold, narrating each step and its verification. |

## Answer Key

### The Debugging Challenge, diagnosed

**Evidence first.** `which -a node` lists *every* `node` on `PATH`, in search order; `command -v node` names the one the shell will use. The output shows two installations, and `/usr/local/bin/node` comes **first**. The shell resolves a command by walking `PATH` left to right and running the **first match** — so this shell's "node" is the stale system install, printing `v16.20.2`. nvm's Node 22 is installed and healthy; it is simply *shadowed*.

**Problem one — the stale system binary** at `/usr/local/bin/node`:

```bash
# Debian/Ubuntu package installs:
sudo apt remove nodejs
# A manual binary dropped into /usr/local/bin:
sudo rm /usr/local/bin/node /usr/local/bin/npm /usr/local/bin/npx
```

**Problem two — the profile line** forcing `/usr/local/bin` to the *front* of the search order in every new shell. Delete the `export PATH="/usr/local/bin:$PATH"` line from `~/.bashrc`.

**The complete fix:**

```bash
# 1. Remove the shadowing binary (one of the two commands above).
# 2. Delete the stale export line from ~/.bashrc.
# 3. Make nvm's choice the default for every future shell:
nvm use 22
nvm alias default 22
# 4. Clear bash's remembered command path in THIS shell:
hash -r
# 5. Verify — evidence, not hope:
node --version
# → v22.21.1
command -v node
# → /home/you/.nvm/versions/node/v22.21.1/bin/node
```

`hash -r` matters: bash caches "command name → path" lookups, so the current shell may keep finding the removed binary until the cache is cleared. Your teammate saw v22 because their shell was opened after a correct profile state — same machine, different `PATH`, different truth. That is why every verification in this book happens in a fresh terminal.

### Step Questions, answered

**Step 2 — why fix Node via the profile and the alias, not by copying a binary?** The problem was never "the wrong bytes on disk" — it was *which directory the shell searches first*. nvm keeps every version in its own directory and switches them by changing `PATH` per shell (`nvm use`) and per future shell (`nvm alias default`). Hand-copying binaries recreates the exact disease the challenge diagnoses: two `node`s, one shadowing the other, with no manager to arbitrate.

**Step 4 — the exclamation mark in `getElementById("root")!`.** TypeScript types `getElementById` as returning `HTMLElement | null`, because a query for a missing element returns null. The `!` is the non-null assertion: "I have checked; this is not null." The guarantee lives in `index.html` — it contains `<div id="root">`, so the query cannot miss. Without the assertion the compiler would refuse to call `.render()` on a possibly-null value; with it, you have promised to keep the claim true.

**Step 8 — why does `npm ci` refuse where `npm install` shrugs?** Different contracts. `npm install` is a *reconciler*: it reads the ranges, installs what is needed, and updates the lockfile. `npm ci` is a *guarantor*: its entire value is "what I install is exactly what the lockfile pinned, no interpretation". A desync means it cannot keep that promise, so it stops instead of silently picking a version for you. Automation uses `npm ci` for exactly this: any drift fails loudly instead of producing "works on my machine".

### The Teach step — model answers

- `index.html`: the single real HTML page; its React-related job is the empty `<div id="root">` and the script tag loading `/src/main.tsx`.
- `src/main.tsx`: the entry point — imports global styles, calls `createRoot` on `#root` exactly once, renders `<App />` inside `StrictMode`.
- `src/App.tsx`: the root component — a function returning a description of the screen, which React turns into DOM.
- `package.json`: declares intent — dependencies as version ranges, and the scripts that name the project's vocabulary.
- `package-lock.json`: pins the exact installed reality, transitively, so `npm ci` produces the same tree on every machine.
