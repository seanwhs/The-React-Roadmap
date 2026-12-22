Status: Completed [Parts 0-4] | Active: [Part 5] | Next: [Part 6]

# Part 5 · Custom Hooks: Extracting useTasks and useLocalStorage

Series nav: [Part 0](part-00-introduction.md) · [Part 1](part-01-workbench-setup.md) · [Part 2](part-02-first-component.md) · [Part 3](part-03-state-and-events.md) · [Part 4](part-04-lists-keys-and-effects.md) · [Part 5](part-05-custom-hooks.md)

> [!NOTE]
> **Where we are:** Part 4 gave TaskTracker a memory that survives reloads — and left `App.tsx` doing three jobs at once: task logic, persistence wiring, and UI. That crowding is the smell. This part you refactor: two custom hooks (`useTasks`, `useLocalStorage<T>`), the pure logic split out where tests can reach it, your first Vitest run, and proof of reuse in a second component. Refactoring to code you wrote yourself is the best argument for why hooks exist — you will feel the pain, then feel it disappear.

## The Target

`App.tsx` shrinks to UI and composition only. New files in `src/lib/`: `taskLogic.ts` (pure operations, no React), `useLocalStorage.ts` (generic, reusable persistence), `useTasks.ts` (task state, actions, persistence in one call), and `taskLogic.test.ts` (Vitest unit tests, all green). A new `Greeting` component reuses `useLocalStorage` for a name field, and the filter selection persists across reloads too. `npm test` exits zero.

## The Concept

**A custom hook is a function whose name starts with `use` and which calls other hooks** — a way to package stateful behavior so any component can have it with one call. The analogy, used all series: components are stamps and props are the ink (Part 2); a custom hook is **the ink cartridge** — the same refillable mechanism behind many stamps. `useState` itself is just a hook React ships; `useTasks` is one you manufacture.

**Why extract now?** Two rules of thumb trigger together. First, a component mixes UI with non-UI concerns (persistence, timers) — testable logic is trapped inside render functions. Second, the same behavior is wanted elsewhere (the filter deserves the same reload-survival the tasks got). Custom hooks solve both: hooks are *reusable stateful logic*, while UI stays in components. JavaScript first, React second — a hook is ordinary JavaScript that happens to call React's hooks.

**The two rules of hooks** (the contract that makes the whole mechanism work, because React identifies each hook by its *call order* within a component — think of it as a ledger with one row per hook call, and the order must be identical every render):

1. **Only at the top level.** Never inside conditions, loops, or nested functions — a conditional call would shift the ledger's rows and scramble which value belongs to which hook.
2. **Only from React functions.** Components and other hooks — never plain JS modules, never class bodies, never event handlers.

The ESLint plugin `eslint-plugin-react-hooks` (already in the Vite scaffold's lint setup) enforces both rules statically, which is why `npm run lint` is part of the gate below.

**Pure logic, separated.** `withAddedTask(tasks, id, title)` and `withToggledTask(tasks, id)` are functions from `(tasks, input)` to a new `tasks` — no React, no DOM, no storage. Reducer-style: same inputs, same output, provable. They live in `taskLogic.ts`; the hook calls them; the tests call them directly. This is the seam that makes Part 9's component tests and Part 5's unit tests both cheap.

## The Implementation

### File 1: Pure logic, finally alone

```ts
// src/lib/taskLogic.ts — pure operations: no React, no DOM, trivially testable
import type { Task } from "../data/tasks";

export function withAddedTask(tasks: Task[], id: string, title: string): Task[] {
  return [...tasks, { id, title, done: false, priority: "normal" }];
}

export function withToggledTask(tasks: Task[], id: string): Task[] {
  return tasks.map((task) => (task.id === id ? { ...task, done: !task.done } : task));
}

// The schema guards move here too: they are pure checks, not IO.
export function isTask(value: unknown): value is Task {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.title === "string" &&
    typeof candidate.done === "boolean" &&
    (candidate.priority === "high" || candidate.priority === "normal")
  );
}

export function isTaskArray(value: unknown): value is Task[] {
  return Array.isArray(value) && value.every(isTask);
}
```

### File 2: taskStorage, slimmed to IO only

```ts
// src/lib/taskStorage.ts — IO only now; all pure checks were promoted to taskLogic.ts
import { initialTasks, type Task } from "../data/tasks";
import { isTaskArray } from "./taskLogic";
import { logger } from "./log";

const STORAGE_KEY = "tasktracker.tasks.v1";

export function loadTasks(): Task[] {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw === null) {
    logger.info("No saved tasks found; using seed data");
    return initialTasks;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isTaskArray(parsed)) {
      logger.warn("Saved tasks failed schema validation; using seed data", {
        preview: raw.slice(0, 120),
      });
      return initialTasks;
    }
    logger.info("Loaded tasks from storage", { count: parsed.length });
    return parsed;
  } catch (error) {
    logger.warn("Saved tasks were not valid JSON; using seed data", error);
    return initialTasks;
  }
}

export function saveTasks(tasks: Task[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch (error) {
    logger.error("Could not persist tasks; continuing without persistence", error);
  }
}

export function clearTasks(): void {
  window.localStorage.removeItem(STORAGE_KEY);
  logger.info("Cleared saved tasks");
}
```

### File 3: The generic persistence hook

```ts
// src/lib/useLocalStorage.ts — reusable persistence for any JSON-safe, validated value
import { useEffect, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import { logger } from "./log";

interface UseLocalStorageOptions<T> {
  // The guard proves unknown stored data really is a T — types are compile-time,
  // storage is runtime, so every read re-verifies.
  validate: (value: unknown) => value is T;
  // Milliseconds to wait for changes to settle before writing (debounce).
  saveDelayMs?: number;
}

export function useLocalStorage<T>(
  key: string,
  fallback: T,
  options: UseLocalStorageOptions<T>,
): [T, Dispatch<SetStateAction<T>>] {
  const { validate, saveDelayMs = 250 } = options;

  const [value, setValue] = useState<T>(() => {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!validate(parsed)) {
        logger.warn("Stored value failed validation; using fallback", { key });
        return fallback;
      }
      return parsed;
    } catch (error) {
      logger.warn("Stored value was not valid JSON; using fallback", { key, error });
      return fallback;
    }
  });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(key, JSON.stringify(value));
      } catch (error) {
        // Private mode, quota exceeded: keep going, memory-only, logged.
        logger.error("Could not persist value", { key, error });
      }
    }, saveDelayMs);
    return () => window.clearTimeout(timer);
  }, [key, value, saveDelayMs]);

  return [value, setValue];
}
```

The returned setter is `Dispatch<SetStateAction<T>>` on purpose — it accepts both a value and a functional updater, so callers never lose the Part 3 house rule. One caveat worth knowing: `fallback` must be plain data, never a function (a function argument to a state setter means "compute it", so a function fallback would be misinterpreted).

### File 4: useTasks — the whole task concern in one call

```ts
// src/lib/useTasks.ts — task state + actions + persistence, one reusable cartridge
import { useCallback } from "react";
import { initialTasks, type Task } from "../data/tasks";
import { isTaskArray, withAddedTask, withToggledTask } from "./taskLogic";
import { useLocalStorage } from "./useLocalStorage";
import { logger } from "./log";

export interface TasksApi {
  tasks: Task[];
  addTask: (title: string) => void;
  toggleTask: (id: string) => void;
}

export function useTasks(): TasksApi {
  const [tasks, setTasks] = useLocalStorage<Task[]>(
    "tasktracker.tasks.v1",
    initialTasks,
    { validate: isTaskArray },
  );

  // useCallback keeps each action's identity stable across renders — a good
  // citizen for future memoized children; the deps are the hook's own contract.
  const addTask = useCallback(
    (title: string) => {
      const id = `t-${crypto.randomUUID().slice(0, 8)}`;
      logger.info("Task added", { id, title });
      setTasks((current) => withAddedTask(current, id, title));
    },
    [setTasks],
  );

  const toggleTask = useCallback(
    (id: string) => {
      logger.debug("Toggle requested", { id });
      setTasks((current) => withToggledTask(current, id));
    },
    [setTasks],
  );

  return { tasks, addTask, toggleTask };
}
```

### File 5: App, reduced to composition

```tsx
// src/App.tsx — UI and composition only; the how lives in hooks, the what lives here
import { useTasks } from "./lib/useTasks";
import { useLocalStorage } from "./lib/useLocalStorage";
import AddTaskForm from "./components/AddTaskForm";
import Greeting from "./components/Greeting";
import TaskList from "./components/TaskList";

type Filter = "all" | "open" | "done";
const FILTERS = ["all", "open", "done"] as const;

function isFilter(value: unknown): value is Filter {
  return value === "all" || value === "open" || value === "done";
}

export default function App() {
  const { tasks, addTask, toggleTask } = useTasks();
  const [filter, setFilter] = useLocalStorage<Filter>("tasktracker.filter.v1", "all", {
    validate: isFilter,
  });

  const visible =
    filter === "all" ? tasks
    : filter === "open" ? tasks.filter((t) => !t.done)
    : tasks.filter((t) => t.done);

  const doneCount = tasks.filter((t) => t.done).length;

  return (
    <main className="app">
      <h1>TaskTracker</h1>
      <Greeting />
      <AddTaskForm onAdd={addTask} />
      <div className="filters" role="group" aria-label="Filter tasks">
        {FILTERS.map((f) => (
          <button key={f} type="button" onClick={() => setFilter(f)} aria-pressed={filter === f}>
            {f}
          </button>
        ))}
      </div>
      <TaskList tasks={visible} onToggle={toggleTask} />
      <p className="counter">{doneCount} of {tasks.length} done</p>
    </main>
  );
}
```

### File 6: Reuse, proven — a second component, zero new persistence code

```tsx
// src/components/Greeting.tsx — same hook, different key; persistence came free
import { useLocalStorage } from "../lib/useLocalStorage";

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export default function Greeting() {
  const [name, setName] = useLocalStorage<string>("tasktracker.name.v1", "", {
    validate: isNonEmptyString,
  });

  return (
    <p className="greeting">
      {name ? `Working as ${name}.` : "Who is working today?"}
      <input
        value={name}
        onChange={(event) => setName(event.target.value)}
        aria-label="Your name"
        maxLength={40}
        className="greeting-input"
      />
    </p>
  );
}
```

### File 7: The tests — pure logic meets Vitest

Install the runner and add one script, then write the tests:

```bash
cd ~/dev/react-roadmap-labs/tasktracker
npm install -D vitest
```

In `package.json`, add to `scripts`: `"test": "vitest run"`. In `vite.config.ts`, add the test block so Vitest knows its environment (the reference comment teaches TypeScript about the `test` key):

```ts
/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
```

```ts
// src/lib/taskLogic.test.ts — pure logic needs no browser, no React, no mocks
import { describe, expect, it } from "vitest";
import { isTaskArray, withAddedTask, withToggledTask } from "./taskLogic";
import type { Task } from "../data/tasks";

const seed: Task[] = [
  { id: "t-1", title: "Read Chapter 1", done: true, priority: "high" },
  { id: "t-2", title: "Build the shell", done: false, priority: "normal" },
];

describe("withAddedTask", () => {
  it("appends a new open, normal-priority task", () => {
    const next = withAddedTask(seed, "t-9", "Write the test first");
    expect(next).toHaveLength(3);
    expect(next[2]).toEqual({
      id: "t-9",
      title: "Write the test first",
      done: false,
      priority: "normal",
    });
  });

  it("does not mutate the original array (immutability contract)", () => {
    const snapshot = [...seed];
    withAddedTask(seed, "t-9", "Mutate nothing");
    expect(seed).toEqual(snapshot);
  });
});

describe("withToggledTask", () => {
  it("flips only the matching task", () => {
    const next = withToggledTask(seed, "t-2");
    expect(next[0].done).toBe(true); // untouched
    expect(next[1].done).toBe(true); // was false
  });

  it("returns an equal array when the id is unknown", () => {
    expect(withToggledTask(seed, "no-such-id")).toEqual(seed);
  });
});

describe("isTaskArray", () => {
  it("accepts a valid task array", () => {
    expect(isTaskArray(seed)).toBe(true);
  });

  it("rejects a task missing a field", () => {
    expect(isTaskArray([{ id: "t-1", title: "x", done: true }])).toBe(false);
  });

  it("rejects an invalid priority", () => {
    expect(isTaskArray([{ id: "t-1", title: "x", done: true, priority: "urgent" }])).toBe(false);
  });

  it("rejects anything that is not an array", () => {
    expect(isTaskArray("tasks")).toBe(false);
    expect(isTaskArray(null)).toBe(false);
  });
});
```

## The Verification

```bash
npm test
```

```text
% npm test
> tasktracker@0.0.0 test
> vitest run

 ✓  src/lib/taskLogic.test.ts (8 tests) 3ms

 Test Files  1 passed (1)
      Tests  8 passed (8)
   Start at  10:22:07
   Duration  412ms
```

Then the browser gates: `npm run dev`, type your name in the greeting input, reload — the name survives (its own storage key, validated). Set the `done` filter, reload — the filter survives too. Add and toggle a task, reload — everything returns. Finally `npm run lint` exits clean, proving the hook rules hold statically.

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `Rendered fewer hooks than expected` | Hook call inside a condition | Move all hook calls to the top level, unconditional |
| Tests fail with `window is not defined` | A test imported storage IO | Tests import `taskLogic` only; IO stays browser-side |
| `setTasks` rejects functional updater | Setter typed too narrowly | Return `Dispatch<SetStateAction<T>>` from the hook |
| Filter resets to `all` on reload | Wrong validator or key typo | `isFilter` must cover all three values; key string must match |
| ESLint: `React Hook useCallback has a missing dependency` | Dep array incomplete | Name `[setTasks]` exactly |

## Deep Dive and Reference

The trade-off this part settled: where does logic live? Inline in components (fast to write, impossible to test, unshareable), in a context provider (shared globally, premature at this scale), or in custom hooks (testable, shareable, one import away) — the series standard is hooks for any stateful behavior used twice or mixed with UI. Note also the honest split: `useLocalStorage` is *generic* infrastructure (any value, any key, any validator), while `useTasks` is *domain* logic (the task vocabulary). Keeping those layers apart is what will let Part 7's data-fetching hook reuse the same shape. And the cost of the abstraction is real: one extra indirection per call. It pays for itself the moment it is reused — which happened today, twice.

| Piece | File | Kind | Tested how |
| --- | --- | --- | --- |
| `withAddedTask`, `withToggledTask`, guards | `src/lib/taskLogic.ts` | Pure functions | Vitest unit tests (this part) |
| `useLocalStorage<T>` | `src/lib/useLocalStorage.ts` | Generic hook | Reused by Greeting and filter; DOM tests in Part 9 |
| `useTasks` | `src/lib/useTasks.ts` | Domain hook | Via the app UI; component tests in Part 9 |
| `loadTasks`, `saveTasks` | `src/lib/taskStorage.ts` | IO module | Rehearsed by hand in Part 4; covered via hook in Part 9 |

> [!KEYCONCEPT]
> **Part 5 · Key Concepts**
>
> - A custom hook is a `use`-named function that calls hooks: reusable stateful logic.
> - Hook rules: top level only, React functions only — call order is the ledger.
> - Split pure logic from IO: `taskLogic` (testable) versus `taskStorage` (browser).
> - Generic hooks take a validator, so untrusted stored data is re-proven at runtime.
> - Return `Dispatch<SetStateAction<T>>` so functional updaters keep working.
> - Extract when behavior is reused or when UI and logic mix; not before.

## What's Next

TaskTracker v1 is complete: typed, interactive, persistent, hook-powered, and unit-tested. Part 6 brings in Tailwind CSS v4 and makes it look like a product — [Part 6](part-06-styling-with-tailwind.md).
