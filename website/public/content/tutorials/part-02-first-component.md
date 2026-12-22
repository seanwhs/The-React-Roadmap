Status: Completed [Parts 0-1] | Active: [Part 2] | Next: [Part 3]

# Part 2 · The First Component: A Typed TaskTracker Shell

Series nav: [Part 0](part-00-introduction.md) · [Part 1](part-01-workbench-setup.md) · [Part 2](part-02-first-component.md) · [Part 3](part-03-state-and-events.md) · [Part 4](part-04-lists-keys-and-effects.md) · [Part 5](part-05-custom-hooks.md)

> [!NOTE]
> **Where we are:** Part 1 left you with a running scaffold and a strict TypeScript net. This part deletes the toy counter and builds the real shell: the canonical `Task` data schema, a tiny leveled logger, your first components with explicit props interfaces, and a JSX recap you will lean on for the rest of the series. Nothing is interactive yet — Part 3 installs the memory. First, the shape.

## The Target

When this part is done, the browser shows **TaskTracker** with four seed tasks rendered from data, each row showing a checkbox, a title, and a priority. The toy scaffold code is gone. The project has three new or replaced files — `src/data/tasks.ts`, `src/lib/log.ts`, and rewritten `src/components/TaskItem.tsx`, `src/components/TaskList.tsx`, `src/App.tsx` — and `npm run build` still type-checks clean.

## The Concept

**A component is a function that takes props and returns UI.** Props (short for "properties") are the data a parent hands down; the component renders whatever it receives and nothing else. The analogy for this part, which recurs every time we compose UI: **a component is a stamp, props are the ink**. The same stamp pressed with different ink produces different impressions; the stamp itself never changes the paper by surprise. Components that only read their props are called *pure*, and purity is what makes React apps debuggable — one cause, one effect.

**Why types first?** Because the data model is the contract everything else obeys. TypeScript is JavaScript with a type system checked before your code ever runs; the type of `Task` is the single source of truth about what a task *is*. Define it once, import it everywhere, and the compiler becomes a colleague who reviews every line. This is "JavaScript first, React second" made literal: model the data, then wire the UI.

**JSX, recapped** — the syntax every `.tsx` file uses. JSX looks like HTML but it is JavaScript: it compiles to function calls that create UI objects React renders. Five rules cover daily use:

1. **One root element** per return — wrap siblings in a fragment `<>...</>` if needed.
2. **Curly braces embed JavaScript** — `{task.title}` evaluates the expression and renders the result.
3. **Attributes are camelCase** — `className`, not `class`; `onClick`, not `onclick`.
4. **Anything you can compute, you can render** — `.map()` an array into elements, ternaries into branches.
5. **JSX escapes by default** — user text is rendered as text, never as markup. This is a security feature you get for free.

![Diagram: the TaskTracker component tree with data flowing down as props](assets/d-component-tree.png)

## The Implementation

Four files, complete, in dependency order. Every code block is the *entire* file — replace what the scaffold had.

### File 1: The canonical Task schema

```ts
// src/data/tasks.ts — the canonical Task schema and seed data; the whole app imports from here
export type Task = {
  id: string;
  title: string;
  done: boolean;
  priority: "high" | "normal";
};

export const initialTasks: Task[] = [
  { id: "t-1", title: "Read Chapter 1", done: true, priority: "high" },
  { id: "t-2", title: "Install Node.js 22", done: true, priority: "normal" },
  { id: "t-3", title: "Scaffold the TaskTracker project", done: true, priority: "high" },
  { id: "t-4", title: "Build the first component", done: false, priority: "normal" },
];
```

Two deliberate choices. `priority: "high" | "normal"` is a *union type*: the compiler now rejects any task whose priority is `"urgent"` or `3` — impossible states cannot compile. And the seed `id`s (`t-1` through `t-4`) are stable strings, which Part 4 turns into rendering keys; IDs are identity, never array positions.

### File 2: The tiny logger

```ts
// src/lib/log.ts — a leveled logger: debug noise in dev, warnings and errors everywhere
export type LogLevel = "debug" | "info" | "warn" | "error";

const LEVEL_ORDER: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };

// In production builds only warn/error reach the console — debug chatter stays in dev.
const MIN_LEVEL: LogLevel = import.meta.env.DEV ? "debug" : "warn";

function write(level: LogLevel, message: string, detail?: unknown): void {
  if (LEVEL_ORDER[level] < LEVEL_ORDER[MIN_LEVEL]) return;
  const stamp = new Date().toISOString().slice(11, 23);
  const target = level === "error" ? console.error : level === "warn" ? console.warn : console.log;
  if (detail === undefined) {
    target(`[${stamp}] [${level}] ${message}`);
  } else {
    target(`[${stamp}] [${level}] ${message}`, detail);
  }
}

export const logger = {
  debug: (message: string, detail?: unknown) => write("debug", message, detail),
  info: (message: string, detail?: unknown) => write("info", message, detail),
  warn: (message: string, detail?: unknown) => write("warn", message, detail),
  error: (message: string, detail?: unknown) => write("error", message, detail),
};
```

Why a logger instead of bare `console.log`? Because bare logs have no off switch and no structure. This one file gives every later part consistent, level-controlled, timestamped output — and `import.meta.env.DEV` is Vite telling the code which mode it runs in.

### File 3: The row and the list components

```tsx
// src/components/TaskItem.tsx — one row; reads props, reports nothing yet (Part 3 adds events)
import type { Task } from "../data/tasks";

export interface TaskItemProps {
  task: Task;
}

export default function TaskItem({ task }: TaskItemProps) {
  return (
    <li className={task.done ? "task task-done" : "task"}>
      <label>
        {/* readOnly because nothing can change it yet; Part 3 wires onChange */}
        <input type="checkbox" checked={task.done} readOnly />
        <span className="task-title">{task.title}</span>
      </label>
      <span className={`task-priority priority-${task.priority}`}>{task.priority}</span>
    </li>
  );
}
```

```tsx
// src/components/TaskList.tsx — renders the rows it is given; owns nothing
import type { Task } from "../data/tasks";
import TaskItem from "./TaskItem";

export interface TaskListProps {
  tasks: Task[];
}

export default function TaskList({ tasks }: TaskListProps) {
  if (tasks.length === 0) {
    // Edge case made visible: an empty list is a state, not a blank screen.
    return <p className="task-empty">Nothing here yet — add your first task.</p>;
  }
  return (
    <ul className="task-list">
      {tasks.map((task) => (
        <TaskItem key={task.id} task={task} />
      ))}
    </ul>
  );
}
```

Note `export interface TaskItemProps` — the props interface is *exported* so parents and future tests can name it. Note the `key={task.id}`: React uses keys to match elements between renders (Part 4 explains the whole contract; for now, keys are identity tags, and identity is the ID, not the position).

### File 4: The App shell

```tsx
// src/App.tsx — the owner: holds the data for now, hands it down, decides nothing per-row
import { initialTasks } from "./data/tasks";
import TaskList from "./components/TaskList";
import { logger } from "./lib/log";
import "./index.css";

export default function App() {
  logger.info("App rendered", { taskCount: initialTasks.length });

  return (
    <main className="app">
      <h1>TaskTracker</h1>
      <p className="app-subtitle">Production-grade from day one.</p>
      <TaskList tasks={initialTasks} />
    </main>
  );
}
```

Finally, replace `src/index.css` so the classes mean something (Tailwind arrives in Part 6; until then, a dozen lines of plain CSS keep the demo legible):

```css
/* src/index.css — minimal legibility until Part 6 introduces Tailwind CSS v4 */
body { font-family: system-ui, sans-serif; margin: 0; background: #f6f7f9; }
.app { max-width: 34rem; margin: 3rem auto; padding: 0 1rem; }
.app h1 { font-size: 1.6rem; margin-bottom: 0.25rem; }
.app-subtitle { color: #667; margin-top: 0; }
.task-list { list-style: none; padding: 0; }
.task { display: flex; justify-content: space-between; align-items: center;
        background: #fff; border: 1px solid #dde; border-radius: 8px; padding: 0.6rem 0.9rem; margin-bottom: 0.5rem; }
.task-done .task-title { text-decoration: line-through; color: #99a; }
.task-priority { font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.05em; }
.priority-high { color: #b00; }
.priority-normal { color: #667; }
.task-empty { color: #667; font-style: italic; }
```

## The Verification

Start the server and check the console as well as the screen — logging is part of the deliverable:

```bash
npm run dev
```

```text
  VITE v7.1.7  ready in 287 ms

  ➜  Local:   http://localhost:5173/
```

Browser at `http://localhost:5173` shows: the heading **TaskTracker**, the subtitle, and four rows. Rows `t-1` through `t-3` are checked and struck through; `t-4` is open. Each row shows its priority badge (`high` in red, `normal` in gray). The browser console shows:

```text
[09:41:02.114] [info] App rendered { taskCount: 4 }
[09:41:02.118] [info] App rendered { taskCount: 4 }
```

The double log is **StrictMode at work** — Part 1's "free bug detection" rendering every component twice in development to expose impure code. In a production build it logs once. Then close the loop with the compile gate:

```text
% npm run build
> tsc -b && vite build
vite v7.1.7 building for production...
✓ 34 modules transformed.
✓ built in 1.38s
```

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `Cannot find module './data/tasks'` | Typo or wrong relative path | Paths are from the importing file: `../data/tasks` from `components/` |
| `Module ... has no exported member 'Task'` | `type` not exported | Add `export` to the `type Task` line |
| Console warning about `checked` without `onChange` | `readOnly` omitted on the checkbox | Keep `readOnly` until Part 3 adds the handler |
| Rows show but look unstyled | `index.css` not saved or not imported | Confirm `import "./index.css";` in `App.tsx` |
| Blank page, console error about `#root` | `index.html` edited | Restore `<div id="root"></div>` |

## Break It, Fix It: Let the Type Net Catch You

Break it on purpose. In `App.tsx`, pass a malformed task: change the prop line to `<TaskList tasks={[...initialTasks, { id: "t-5", title: "Broken", done: "no" }]} />`. You have invented a task whose `done` is a string. Run the gate:

```text
% npm run build
> tsc -b && vite build

src/App.tsx:11:36 - error TS2322: Type 'string' is not assignable to type 'boolean'.
Did you mean to convert 'done' to a boolean?

11       <TaskList tasks={[...initialTasks, { id: "t-5", title: "Broken", done: "no" }]} />
                                        ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

Found 1 error in src/App.tsx:11
```

The diagnosis: object literals passed to a typed prop are checked *field by field* against `Task`. `"no"` is not a boolean, so the compiler names the exact file, line, and column. Fix it by reverting the line — and notice what just happened: the schema you defined in one small file protected a component three files away. **The reference is the verdict** applies to types too: the `Task` type is the reference, and the compiler is the verdict.

## Deep Dive and Reference

Two trade-offs deserve honesty. First, passing the whole `Task` object to `TaskItem` versus passing only the fields it needs: whole objects keep props stable as the schema grows (add `createdAt` later and no signature changes), while minimal props make each component's needs explicit but churn on every schema change. The series standard is whole objects plus a stable ID for callbacks — flexible now, refactor-friendly later. Second, the seed data lives in code rather than a JSON file: importing it gives you type checking at the data itself, and Part 4 will move persistence into the browser without ever needing a fetch.

| Piece | File | Exports | Consumed by |
| --- | --- | --- | --- |
| `Task` type, seed data | `src/data/tasks.ts` | `Task`, `initialTasks` | App, TaskList, TaskItem, later hooks |
| Leveled logger | `src/lib/log.ts` | `logger`, `LogLevel` | Every part from 3 on |
| Row component | `src/components/TaskItem.tsx` | `TaskItem`, `TaskItemProps` | TaskList |
| List component | `src/components/TaskList.tsx` | `TaskList`, `TaskListProps` | App |
| Owner shell | `src/App.tsx` | `App` | `src/main.tsx` |

> [!KEYCONCEPT]
> **Part 2 · Key Concepts**
>
> - Component = function taking **props**, returning UI; pure components read, never decide.
> - The data model is the contract: `type Task` is defined once and imported everywhere.
> - Union types (`"high" | "normal"`) make impossible states unrepresentable.
> - JSX is JavaScript: camelCase attributes, `{}` for expressions, escaping by default.
> - `key` is identity (the ID), not position — full contract in Part 4.
> - StrictMode double-renders in dev by design; the build gate (`tsc -b`) is the type net.

## What's Next

The rows render, but clicking a checkbox does nothing and the form does not exist. Part 3 installs the memory — `useState`, controlled inputs, and event handlers — until add, toggle, and filter all work, [Part 3](part-03-state-and-events.md).
