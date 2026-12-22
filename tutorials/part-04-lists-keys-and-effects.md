Status: Completed [Parts 0-3] | Active: [Part 4] | Next: [Part 5]

# Part 4 · Lists, Keys, and Effects: Memory That Survives a Reload

Series nav: [Part 0](part-00-introduction.md) · [Part 1](part-01-workbench-setup.md) · [Part 2](part-02-first-component.md) · [Part 3](part-03-state-and-events.md) · [Part 4](part-04-lists-keys-and-effects.md) · [Part 5](part-05-custom-hooks.md)

> [!NOTE]
> **Where we are:** Part 3 made TaskTracker interactive — add, toggle, filter, all provable. One refresh button away from heartbreak: every task lives only in memory and dies on reload. This part adds survival. You will learn why keys are identity tags, how `useEffect` talks to the outside world, and how to read data back from `localStorage` with full validation — because storage is an untrusted source, and parsing it naively is how apps crash on a Tuesday morning.

## The Target

TaskTracker persists: add tasks, close the tab, reopen `http://localhost:5173` — the tasks are still there, checked state included. Reads are validated (corrupt or tampered storage falls back to seed data instead of crashing), writes are debounced with proper cleanup, and the console stays free of key warnings. New file: `src/lib/taskStorage.ts`; rewritten `src/App.tsx` and `src/components/TaskList.tsx` (one line).

## The Concept

**Keys: identity, not position.** When React renders a list, it gives each element a `key` and uses keys to match old and new elements between renders. The analogy from Part 2 continues: a key is a **name tag** at a conference. If name tags say "attendee 1, attendee 2", then when the attendee in seat 2 leaves, everyone shifts a seat and the tags lie — React reuses the wrong DOM nodes, checkboxes lose focus, CSS transitions glitch. If name tags are real IDs, attendees keep their identity no matter where they sit. So: **key by a stable ID that travels with the data** (`task.id`). Array indexes are acceptable only when the list never reorders and never deletes from the middle — TaskTracker does both, so indexes are off the table here.

**Effects: the door to the outside world.** Rendering must be pure — same props and state, same UI, no side effects. But real apps must reach outside: storage, timers, network. `useEffect` is the sanctioned door. It runs *after* render, and it can return a **cleanup function** that runs before the next run of the same effect and when the component unmounts. The analogy: an effect is a **work order handed to a contractor** — React finishes painting the room, then the contractor enters; the cleanup is the contractor tidying up before the next work order starts.

The **dependency array** is the contract that says when the work order is reissued. `useEffect(fn, [tasks])` means: run after mount, and re-run whenever `tasks` changes identity. An empty array `[]` means run once after mount, never again. Omitting the array means run after *every* render — usually a bug. The contract is binary: name every value the effect reads from the component scope, or accept stale reads. No negotiation, no partial honesty — the dependency array is a promise you make to React, and React trusts it completely.

**Untrusted input.** Whatever a user's browser has in `localStorage` for your key — an old schema version, half-written data, a manual edit — is data from a stranger. So reading is a three-gate operation: does the raw value exist, is it valid JSON, and does it *match the schema* (a type guard)? Any gate fails, log a warning and fall back to seed data. Parse errors handled at the door, not in the courtroom later.

## The Implementation

### File 1: The storage module

```ts
// src/lib/taskStorage.ts — the only file allowed to touch localStorage for tasks
import { initialTasks, type Task } from "../data/tasks";
import { logger } from "./log";

const STORAGE_KEY = "tasktracker.tasks.v1";

// Type guard: proves an unknown value really is a Task at runtime.
// Types vanish at compile time; storage is runtime — so we re-verify by hand.
function isTask(value: unknown): value is Task {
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
    // Gate 2: valid JSON. Corrupt or truncated data lands here, not in a crash.
    logger.warn("Saved tasks were not valid JSON; using seed data", error);
    return initialTasks;
  }
}

export function saveTasks(tasks: Task[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch (error) {
    // Edge cases: private browsing mode, quota exceeded. The app keeps working,
    // memory-only — degradation with a warning beats a crash.
    logger.error("Could not persist tasks; continuing without persistence", error);
  }
}

export function clearTasks(): void {
  window.localStorage.removeItem(STORAGE_KEY);
  logger.info("Cleared saved tasks");
}
```

The version suffix `.v1` in the key is cheap insurance: change the schema in a future part, bump to `.v2`, and old data simply falls back instead of poisoning the new shape.

### File 2: App, now with effects

```tsx
// src/App.tsx — the owner: loads once, persists on every change, debounced
import { useEffect, useState } from "react";
import { initialTasks, type Task } from "./data/tasks";
import { logger } from "./lib/log";
import { loadTasks, saveTasks } from "./lib/taskStorage";
import AddTaskForm from "./components/AddTaskForm";
import TaskList from "./components/TaskList";

type Filter = "all" | "open" | "done";

const SAVE_DELAY_MS = 250;

export default function App() {
  // Lazy initializer: loadTasks runs ONCE, at first render — not on every render.
  const [tasks, setTasks] = useState<Task[]>(loadTasks);
  const [filter, setFilter] = useState<Filter>("all");

  // The dependency contract: this effect reads `tasks`, so `tasks` is named.
  // Every change re-issues the work order; the cleanup cancels a pending write.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      logger.debug("Persisting tasks", { count: tasks.length });
      saveTasks(tasks);
    }, SAVE_DELAY_MS);
    return () => window.clearTimeout(timer); // cleanup: cancel the pending save
  }, [tasks]);

  const addTask = (title: string) => {
    const task: Task = {
      id: `t-${crypto.randomUUID().slice(0, 8)}`,
      title,
      done: false,
      priority: "normal",
    };
    logger.info("Task added", { id: task.id, title });
    setTasks((current) => [...current, task]);
  };

  const toggleTask = (id: string) => {
    logger.debug("Toggle requested", { id });
    setTasks((current) =>
      current.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
    );
  };

  const visible =
    filter === "all" ? tasks
    : filter === "open" ? tasks.filter((t) => !t.done)
    : tasks.filter((t) => t.done);

  const doneCount = tasks.filter((t) => t.done).length;

  return (
    <main className="app">
      <h1>TaskTracker</h1>
      <AddTaskForm onAdd={addTask} />
      <div className="filters" role="group" aria-label="Filter tasks">
        {(["all", "open", "done"] as const).map((f) => (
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

Why the debounce? Rapid toggling (click five checkboxes fast) would otherwise write five times; the timer collapses them into one write 250 milliseconds after the last change. And the cleanup does the real work: when `tasks` changes *again* mid-wait, the old effect's cleanup cancels the stale timer before the new effect schedules a fresh one — the two effects never fight. This is also where timeouts enter the series properly: a `setTimeout` is a timeout, and cleanup is what keeps it honest.

### File 3: TaskList — no code change beyond a comment

```tsx
// src/components/TaskList.tsx — one line matters: key={task.id}. Identity, not position.
import type { Task } from "../data/tasks";
import TaskItem from "./TaskItem";

export interface TaskListProps {
  tasks: Task[];
  onToggle: (id: string) => void;
}

export default function TaskList({ tasks, onToggle }: TaskListProps) {
  if (tasks.length === 0) {
    return <p className="task-empty">Nothing here — add a task or switch filters.</p>;
  }
  return (
    <ul className="task-list">
      {tasks.map((task) => (
        <TaskItem key={task.id} task={task} onToggle={onToggle} />
      ))}
    </ul>
  );
}
```

## The Verification

```bash
npm run dev
```

1. Add two tasks, toggle one, note the counter. Close the tab entirely. Reopen `http://localhost:5173` — the same five tasks return, checked state intact. First load logs `[info] Loaded tasks from storage { count: 5 }`.
2. Toggle a checkbox twice quickly, then stop typing. Within half a second the console shows exactly one `[debug] Persisting tasks` — the debounce collapsed both changes.
3. Simulate corruption: in DevTools, run `localStorage.setItem("tasktracker.tasks.v1", "{not json")`, then reload. The app still opens with seed data, and the console shows `[warn] Saved tasks were not valid JSON; using seed data` — parse error handled, no crash.
4. Simulate a wrong schema: `localStorage.setItem("tasktracker.tasks.v1", JSON.stringify([{ id: "x" }]))`, reload. The schema guard rejects it: `[warn] Saved tasks failed schema validation; using seed data`.
5. Watch the console throughout — zero warnings about keys.

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Tasks vanish on reload | Effect missing or dep array wrong | Confirm `useEffect(..., [tasks])` and `saveTasks(tasks)` |
| `useState<Task[]>(loadTasks)` calls loadTasks repeatedly | Parentheses added — `loadTasks()` runs every render | Pass the function reference: `useState(loadTasks)` |
| Storage grows every keystroke burst | Debounce or cleanup missing | Keep the `setTimeout` and the `clearTimeout` cleanup |
| App crashes on reload after hand-editing storage | Read not guarded | Keep the try/catch and `isTaskArray` fallback path |
| `localStorage is not defined` | Code ran outside a browser (SSR/test) | `taskStorage` is browser-only for now; Part 5's tests import only pure logic |

## Break It, Fix It: The Duplicate Key Crime Scene

Break it on purpose. In `TaskList`, change `key={task.id}` to `key={task.title}`. Add two tasks both titled `Buy milk`. The console reports:

```text
Warning: Encountered two children with the same key, `Buy milk`. Keys should be unique
so that components maintain their identity across updates. Non-unique keys may cause
components to be duplicated and/or omitted — the behavior is unsupported and could
change in a future version.
```

Now toggle one of the two `Buy milk` checkboxes and watch closely: with duplicate keys React cannot tell the twins apart, so it may update the wrong row's DOM node — the click lands on the other twin. That is the whole reason keys are identity: **when identity is ambiguous, reconciliation guesses, and guesses become wrong rows**. Fix it by restoring `key={task.id}` — unique by construction since Part 3 generates IDs from `crypto.randomUUID()`. One cause, one effect: same title, different ID, different person at the conference.

## Deep Dive and Reference

The honest trade-offs: first, reading in the lazy initializer (`useState(loadTasks)`) instead of inside an effect. The initializer runs during the first render, so saved tasks appear instantly — no flash of seed data, no extra render. The cost is a browser dependency at render time, which is fine for this app and would need revisiting for server-side rendering. Second, the save effect writes once on mount too (the initial state gets persisted immediately) — harmless here, and it self-heals an empty-storage first visit; skipping that first write would need a ref-guard, which is complexity Part 5 will remove entirely by moving this logic into a hook. Third, `localStorage` itself: synchronous, string-only, roughly 5 MB — perfect for tasks, wrong for large or queryable data (that is IndexedDB or a server, later in the series).

| Piece | File | Responsibility | Tested in |
| --- | --- | --- | --- |
| `loadTasks` / `saveTasks` | `src/lib/taskStorage.ts` | IO with three-gate validation | Part 5 (pure guards), Part 9 (DOM) |
| `isTaskArray` guard | `src/lib/taskStorage.ts` | Runtime schema proof | Part 5 unit tests |
| Debounced save effect | `src/App.tsx` | Persist on change, cancel stale writes | Part 9 |
| Stable keys | `src/components/TaskList.tsx` | Reconciliation identity | This part's Break It, Fix It |

> [!KEYCONCEPT]
> **Part 4 · Key Concepts**
>
> - Keys are identity tags: key by a stable ID; indexes only for never-reordered lists.
> - Rendering stays pure; `useEffect` is the door to the outside world, running after render.
> - Every effect returns a cleanup; cleanup runs before the next run and on unmount.
> - The dependency array is a contract: name every value the effect reads.
> - Storage is untrusted input: existence, JSON, and schema gates; fall back, never crash.
> - Debounce bursts with a timeout and cancel it in cleanup — one cause, one effect.

## What's Next

`App.tsx` is now doing three jobs at once — task logic, persistence wiring, UI — and that crowding is exactly the smell custom hooks cure. Part 5 extracts `useTasks` and `useLocalStorage<T>` into `src/lib`, reuses the persistence hook in a second component, and previews unit testing with Vitest, [Part 5](part-05-custom-hooks.md).
