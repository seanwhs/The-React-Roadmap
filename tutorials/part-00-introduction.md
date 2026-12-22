Status: Completed [None yet] | Active: [Part 0] | Next: [Part 1]

# Part 0 · Introduction: The Road to TaskTracker

Series nav: [Part 0](part-00-introduction.md) · [Part 1](part-01-workbench-setup.md) · [Part 2](part-02-first-component.md) · [Part 3](part-03-state-and-events.md) · [Part 4](part-04-lists-keys-and-effects.md) · [Part 5](part-05-custom-hooks.md)

> [!NOTE]
> **Where we are:** This is the trailhead. No code yet, no setup yet — just the map. In the next ten parts you will build one real application, TaskTracker, from an empty folder to a tested, production-grade build. Read this part once, run its setup step once, and keep it bookmarked as the reference for where every file lives and why.

## What You Are Building, and What You Will Be Able to Do

You are building **TaskTracker**: a task list that sounds trivial and is not. A to-do app is the perfect vehicle for learning React because it exercises every core mechanic a real product needs — typed data models, components with props, interactive state, event handling, list rendering with stable keys, browser persistence, custom hooks, and tests — while staying small enough that you can hold the whole thing in your head. By the final part, TaskTracker will let a user add tasks, mark them done, filter them, keep them across page reloads, and do all of it with code that is type-safe, logged, validated, and covered by tests.

This series is **code-heavy and beginner-friendly at the same time**. Every implementation step follows the same four-part rhythm: **The Target** (what will exist when the step is done), **The Concept** (what it is, why it matters, and an analogy that will recur every time the idea returns), **The Implementation** (complete, runnable code — never fragments), and **The Verification** (commands with their real expected output, plus a troubleshooting table). The method is the learning ladder you will see throughout the suite: **Explain it, See it, Build it, Break it, Fix it, Teach it**. Several parts deliberately stage a classic bug — a "Break It, Fix It" segment — because you cannot dodge a trap you have never seen sprung.

When you finish Part 5, you will be able to do all of the following without copying a line:

- Set up a Node.js 22 LTS toolchain from scratch and scaffold a Vite + React 19 + TypeScript 5.x project.
- Write typed components with explicit props interfaces, and read JSX fluently — JavaScript first, React second.
- Manage application state with `useState`, handle events correctly, and avoid the stale-state trap that bites every beginner.
- Render lists with stable keys, persist data to `localStorage` with validation on read, and honor the `useEffect` dependency-array contract.
- Extract your own hooks (`useTasks`, `useLocalStorage`) and unit-test pure logic with Vitest.

The later parts of the series (6 through 10, listed in the roadmap below) carry the same project forward into styling with Tailwind CSS v4, asynchronous data, routing with React Router v7, full component testing, and a production build. This tutorial series is a hands-on companion to the main book, *The React Roadmap — From First Render to Production Storefront* (Draft Edition); where the book explains, the tutorial makes you type.

## Who This Series Is For, and What You Need First

You are the intended reader if you are smart and curious but new to React — perhaps new to front-end frameworks entirely. You do not need React experience, and you do not need to have read the main book first. You do need a working grasp of modern JavaScript, because React is a library, not a language: **JavaScript first, React second**. Concretely, arrive with:

- **Modern JavaScript fundamentals:** functions and arrow functions, arrays with `map` and `filter`, objects and spread syntax, destructuring, template literals, `import`/`export` modules, and a rough idea of what a Promise is.
- **HTML and CSS basics:** elements, attributes, classes. You do not need layout mastery; the UI is deliberately plain until Part 6.
- **Command-line comfort:** opening a terminal, running commands, navigating folders.
- **Git, optionally:** Part 1 initializes a repository and explains each command, so zero Git experience is survivable.

Hardware and operating system requirements are modest: any Windows, macOS, or Linux machine from the last several years with about 500 MB of free disk space for tooling. Everything in the series runs locally, on your machine, with no accounts and no cloud services — and therefore no secrets to leak. That last point is a house rule you will see again in Part 1: a client-side React bundle is public by definition, so it never contains credentials, tokens, or private keys.

## The End-to-End Architecture

### The Three Loops: Develop, Verify, Ship

Before writing a line of code, you should know how the pieces of the toolchain relate — what happens between saving a file and shipping an app. Think of the toolchain as a kitchen: the dev server is the tasting spoon (instant, disposable samples), the test suite is the recipe check (repeatable proof), and the build is the plated dish (the artifact a customer actually receives).

```mermaid
flowchart LR
    subgraph Loop1["Loop 1: Develop (seconds)"]
        A["You edit .tsx files"] --> B["Vite dev server"]
        B --> C["Browser updates via HMR, no reload"]
        C --> A
    end
    subgraph Loop2["Loop 2: Verify (seconds to minutes)"]
        D["Vitest runs pure-logic and component tests"]
        E["TypeScript checks types on build"]
    end
    subgraph Loop3["Loop 3: Ship (once per release)"]
        F["npm run build: tsc + Vite"]
        F --> G["dist/ folder of static files"]
        G --> H["Static host serves dist/ to users"]
    end
    Loop1 --> Loop2
    Loop2 --> Loop3
```

Three facts about this diagram are worth memorizing now. First, during development **Vite serves your source files almost directly** — the browser loads the TypeScript-aware modules Vite transforms on the fly, and Hot Module Replacement (HMR, explained in Part 1) swaps changed modules without a page reload. Second, verification is two independent nets: Vitest proves behavior, and the TypeScript compiler proves types. Neither replaces the other. Third, the deployed artifact is a static folder — React apps ship as HTML, CSS, and JavaScript files that any static host can serve; there is no special server process to babysit.

![Diagram: the build and deploy pipeline from source files to a hosted static bundle](assets/d-deploy-pipeline.png)

### The Component Tree

React apps are trees of components. A component is a function that takes data (props) and returns UI; complex screens are composed from small ones, with data flowing **down** as props and decisions flowing **up** as callback events. TaskTracker's final tree after Part 5 looks like this:

```text
App                      ("the owner": holds tasks and filter state, makes decisions)
├── Greeting             (reuses useLocalStorage; persists your name)
├── AddTaskForm          (owns the draft input; reports new titles up via onAdd)
├── filter buttons       (rendered by App itself; setFilter decides what is visible)
└── TaskList             (pure presentation: renders whatever rows it is given)
    └── TaskItem         (one row: checkbox + title + priority; reports up via onToggle)
```

Two house rules govern this tree for the whole series. **State lives in the closest common ancestor** of everything that reads it — so the task array lives in `App`, not in `TaskList`, because the form, the filters, and the counter all need it. And **components below the owner stay pure**: `TaskList` and `TaskItem` display what they receive and report what happened; they never decide. This one-way flow is what makes the app debuggable — one cause, one effect.

## The Series Roadmap: 11 Parts, 11 Gates

Each part ends at a **verification gate**: a command or a click-through whose output proves the milestone actually landed. Everything verifiable — if you cannot run the gate, the part is not done, no matter how confident you feel.

| Part | Title | Milestone: what exists afterward | Verification gate |
| --- | --- | --- | --- |
| 0 | Introduction and the Workspace | The map: architecture, roadmap, workspace | Directory tree matches this part; tool inventory printed |
| 1 | Workbench Setup | Node 22 via nvm; Vite react-ts scaffold "tasktracker"; Git initialized | `npm run dev` serves the scaffold at http://localhost:5173 |
| 2 | First Component | Typed shell: `Task` schema in `src/data/tasks.ts`; `TaskList`, `TaskItem` with props | Browser renders the four seed tasks; `npm run build` type-checks clean |
| 3 | State and Events | Full interactivity: add, toggle, filter, controlled input | Add two tasks, toggle one, filter — the counter tracks truth |
| 4 | Lists, Keys, and Effects | Stable keys; `localStorage` persistence with validated reads | Reload keeps tasks; no console warnings; debounced save visible |
| 5 | Custom Hooks | `useTasks` and `useLocalStorage<T>` in `src/lib`; reuse; Vitest preview | `npm test` green; a second component reuses the persistence hook |
| 6 | Styling with Tailwind CSS v4 | Utility-class styling, zero custom CSS files to maintain | Styled UI in the browser; `npm run build` emits a lean CSS bundle |
| 7 | Fetching Data and Async UI | Loading, error, and success states for remote data | Simulated API with timeout and abort; the error state is provable |
| 8 | Routing with React Router v7 | Multi-view app: task list and stats views, real URLs | Navigating routes updates the URL without a full page reload |
| 9 | Testing with Vitest and Testing Library | Component tests driving a real rendered DOM | User-event tests pass; a coverage report prints in the terminal |
| 10 | Production Build and Deploy | An optimized build, ready for a static host | `npm run build` succeeds; `vite preview` serves the built app |

Parts 6 through 10 are sketched here so you can see the whole road, but Parts 0 through 5 are self-contained: by the end of Part 5 you will have a working, tested, persistent application and every fundamental React mechanic in your hands.

## Workspace Directory Tree and Setup

One project, one folder, growing part by part. Here is the **final** shape of the project after Part 5 — the destination the next five parts walk toward:

![Diagram: the final TaskTracker workspace directory tree after Part 5](assets/d-workspace-tree.png)

```text
react-roadmap-labs/
└── tasktracker/
    ├── .git/
    ├── .gitignore
    ├── .nvmrc
    ├── eslint.config.js
    ├── index.html
    ├── package.json
    ├── tsconfig.json
    ├── tsconfig.app.json
    ├── tsconfig.node.json
    ├── vite.config.ts
    ├── public/
    └── src/
        ├── main.tsx
        ├── App.tsx
        ├── index.css
        ├── data/
        │   └── tasks.ts            (canonical Task schema + seed data)
        ├── components/
        │   ├── AddTaskForm.tsx
        │   ├── Greeting.tsx
        │   ├── TaskItem.tsx
        │   └── TaskList.tsx
        └── lib/
            ├── log.ts              (tiny leveled logger)
            ├── taskLogic.ts        (pure, testable task operations)
            ├── taskStorage.ts      (localStorage IO with validation)
            ├── useLocalStorage.ts  (generic persistence hook)
            ├── useTasks.ts         (task state + actions + persistence)
            └── taskLogic.test.ts   (Vitest unit tests)
```

Notice the folder vocabulary now, because the names are contracts: `src/data` holds typed schemas and seed data, `src/components` holds UI components, and `src/lib` holds logic that is not UI — storage, logging, hooks, and the pure functions your tests will target in Part 5. Keeping these apart is what makes "production-grade from day one" possible instead of aspirational.

### The Target

A folder called `react-roadmap-labs` on your machine, ready to receive the project that Part 1 scaffolds, with Git available and your tool inventory printed for the record.

### The Concept

Setting up a workspace before writing code is the software equivalent of a chef's *mise en place*: every ingredient in its place before the heat goes on. Doing it once, deliberately, means Parts 1 through 5 never fight the environment — the failures you hit later will be interesting failures (React concepts), not boring ones (a missing folder).

### The Implementation

```bash
# ~/dev (anywhere you keep code) — create the series workspace
mkdir -p ~/dev/react-roadmap-labs
cd ~/dev/react-roadmap-labs

# Confirm Git exists (Part 1 initializes the repo inside the project)
git --version

# Print your tool inventory; Node and npm are installed in Part 1 if missing
node -v
npm -v
```

### The Verification

```text
$ git --version
git version 2.47.1
$ node -v
v22.14.0
$ npm -v
10.9.2
```

If `node -v` prints a version at or above `v22.0.0`, you are already set. If it prints `command not found` or a version below 22, that is exactly what Part 1 fixes — do not install Node by hand yet; the nvm route in Part 1 keeps versions clean and switchable.

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `git: command not found` | Git not installed | Install from git-scm.com, or `sudo apt install git` on Debian/Ubuntu |
| `node: command not found` | Node not installed yet | Expected for many readers — proceed to Part 1 and use nvm |
| `mkdir: No such file or directory` | Typo in path | Copy the command exactly; `~` expands to your home folder |
| Permission denied creating the folder | Restricted home directory | Choose a folder you own, such as `~/dev` |

## Deep Dive and Reference

A fair question at this point: why build one project across eleven parts instead of handing you eleven separate mini-apps? The trade-off is deliberate. Separate mini-apps give more fresh starts but zero accumulation — every part pays the setup tax and nothing compounds. One growing project gives you archaeology you can feel: in Part 5 you will refactor the exact code you wrote in Part 3, and the reason custom hooks exist will be obvious because you will have lived the pain they cure. The cost is that each part assumes the last one's gate passed — which is exactly why every part begins with a status banner and ends with a verification gate.

The second trade-off is the stack itself: Vite plus React plus TypeScript, rather than a batteries-included framework. A framework would hand you routing, data fetching, and build config pre-wired, at the price of magic you cannot yet see through. The Vite route keeps every moving part visible and swappable — and the skills transfer directly to framework projects later, because frameworks are React underneath.

| Tool | Role in this series | Where you meet it | Common alternative |
| --- | --- | --- | --- |
| Node.js 22 LTS | JavaScript runtime for tools and builds | Part 1 | Node 24 (also LTS; series locks 22) |
| nvm | Node version manager, per-shell switching | Part 1 | Direct installer, fnm, Volta |
| Vite | Dev server and production bundler | Parts 1, 10 | webpack, Rsbuild |
| React 19 | UI library: components, state, hooks | Parts 2-5 | Vue, Svelte (different models) |
| TypeScript 5.x | Static types over JavaScript | Parts 1-5 | Plain JS (no compile-time safety) |
| Vitest | Test runner for logic and components | Part 5, Part 9 | Jest |
| localStorage | Browser key-value persistence | Part 4 | IndexedDB (larger, async) |

## What's Next

Part 1 turns this map into a machine: Node 22 via nvm, a verified toolchain, the Vite scaffold, strict TypeScript flags, and your first running dev server. See you at the command line — [Part 1](part-01-workbench-setup.md).
