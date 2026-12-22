Status: Completed [Parts 0-6] | Active: [Part 7] | Next: [Part 8]

[← Part 6: Data & Validation](part-06-data-and-validation.md) · [Part 8: Performance →](part-08-performance.md)

# Part 7 · Testing: Trust, but Verify

> [!NOTE]
> **Where we are:** Through Part 6, every guarantee about TaskTracker was made with your own eyes: add a task in the browser, watch the console, reload the page. That works — until the app grows faster than you can click. This part replaces eyeballs with an executable specification. You will test the pure core, test the components the way a user drives them, and pin the persistence contract from Part 5 so it can never silently regress.

## The Contract for This Part

By the end of this part the repository carries four test files: one for the pure ledger logic, one for storage, one for the persistence hook, and one that renders the whole TaskTracker tree in a simulated browser. The house rules apply in their strongest form here: **everything verifiable** (a green terminal is the deliverable, not a feeling) and **production-grade from day one** (the test script, the configuration, and the mock boundary are set up the way a team would run them, not the way a demo would). Part 5 ran its first Vitest unit tests on the default Node environment with zero configuration — pure functions need nothing more. Components do, and that is where we start.

## Step 1 · A Harness That Owns a Browser Replica

### The Target

The testing dependencies installed, a `vitest.config.ts` that runs every test inside a DOM, and a setup file that arms richer assertions. After this step, `npm test` is the single command that tells you whether the app still behaves.

### The Concept

**What** is jsdom? A library that implements the browser's document and DOM APIs in pure JavaScript — no window chrome, no network stack, no pixels, but a real `document` your components can mount into. **Why** does the harness need it? Vitest ran in Node until now, and Node has no DOM; the moment `render(<App />)` executes, something must answer `document.createElement`. **When** do you reach for it? For any test that touches React rendering. **When not?** For pure functions — they stay fast and DOM-free, exactly as in Part 5.

The analogy that will recur: jsdom is a **museum replica of the browser**. You can walk through every room (elements, events, storage), but nothing is load-bearing — no layout, no paint. Tests that depend on looks belong to a real browser; tests that depend on behavior belong here.

One trap deserves its own sentence: when `vitest.config.ts` exists, Vitest uses *it* and ignores `vite.config.ts` entirely. The React plugin must be declared again, or the JSX inside test files will not compile.

### The Implementation

```bash
npm install -D vitest jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom
```

`vitest` may already be present from Part 5 — `npm install -D` is idempotent, so the command is safe either way.

```ts
// vitest.config.ts
// The test harness. It overrides vite.config.ts completely, so the React
// plugin must be re-declared here or test JSX will not transform.
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom", // every test runs inside a simulated browser
    globals: true, // describe/it/expect exist everywhere, and React
    // Testing Library registers its automatic cleanup only when globals
    // are on — without it, one test's DOM leaks into the next.
    setupFiles: "./src/test/setup.ts",
  },
});
```

```ts
// src/test/setup.ts
// Custom matchers for the DOM: toBeChecked, toBeInTheDocument, and friends.
// Without this import they exist only in Jest, not in Vitest.
import "@testing-library/jest-dom/vitest";
```

```json
// package.json — the scripts and devDependencies this part relies on
{
  "scripts": {
    "test": "vitest run",
    "test:coverage": "vitest run --coverage"
  },
  "devDependencies": {
    "@testing-library/jest-dom": "^8.0.0",
    "@testing-library/react": "^16.3.3",
    "@testing-library/user-event": "^14.6.15",
    "jsdom": "^31.3.0",
    "typescript": "^5.9.3",
    "vitest": "^5.1.2"
  }
}
```

`vitest run` executes the suite once and exits — the mode a script and a CI pipeline want. `vitest` alone watches files, which is the mode you want while writing tests.

### The Verification

```bash
npm test
```

Expected output (Part 5's logic tests, now running under the new configuration):

```text
 ✓ src/lib/taskLogic.test.ts (2 tests) 4ms

 Test Files  1 passed (1)
      Tests  2 passed (2)
   Start at  10:14:09
   Duration  1.12s (transform 31%, setup 24%, collect 18%, tests 8%, environment 15%)
```

Troubleshooting:

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `document is not defined` | `environment` missing or misspelled in `vitest.config.ts` | The key is `test.environment: "jsdom"` |
| `Unexpected token` on JSX inside a test | `vitest.config.ts` exists but lacks the React plugin | Import and add `react()` to `plugins` |
| `Matchers missing: toBeChecked is not a function` | Setup file not loaded | Check `setupFiles` points at `src/test/setup.ts` |

## Step 2 · Test the Pure Core

### The Target

The ledger operations extracted from `App.tsx` into `src/lib/taskLogic.ts` — `addTask`, `toggleTask`, `filterTasks` — and a complete unit suite that pins each one's contract.

### The Concept

**What** moves? The three operations Part 6 defined inline in `App.tsx` become pure functions: same arguments in, new array out, nothing else touched. **Why** extract before testing? Because the cheapest test in the world runs a function on an input and checks the output — no DOM, no events, no waiting. Logic buried in a component can only be tested by operating the component, which is the expensive test you save for behavior that only exists at that level.

The analogy that will recur: the ledger is our state, and these functions are the **ledger's arithmetic**. A unit test is the accountant re-adding the column by hand: entries go in, the arithmetic must be right, and the accountant never needs to visit the shop.

**When** does a function deserve extraction? When you can describe its contract in one sentence — "given tasks and a title, return tasks plus one open task" — without mentioning React.

### The Implementation

```ts
// src/lib/taskLogic.ts
// The pure core of TaskTracker. Every function takes the ledger, returns
// a new ledger, and touches nothing else — that is what makes it testable.
import type { Task } from "../data/tasks";

export type TaskFilter = "all" | "open" | "done";

export function addTask(tasks: Task[], title: string): Task[] {
  const task: Task = {
    id: `t-${crypto.randomUUID().slice(0, 8)}`, // the ledger invents ids, never the caller
    title,
    done: false,
    priority: "normal",
  };
  return [...tasks, task];
}

export function toggleTask(tasks: Task[], id: string): Task[] {
  // map rebuilds the array, so untouched tasks keep their identity —
  // a fact Part 8's memoization will lean on.
  return tasks.map((task) => (task.id === id ? { ...task, done: !task.done } : task));
}

export function filterTasks(tasks: Task[], filter: TaskFilter): Task[] {
  if (filter === "open") return tasks.filter((t) => !t.done);
  if (filter === "done") return tasks.filter((t) => t.done);
  return tasks;
}
```

```tsx
// src/App.tsx
// The component keeps the state machine and the markup; the arithmetic
// moved to taskLogic. Same behavior as Part 6, now with a testable spine.
import { useState } from "react";
import { useTasks } from "./lib/useTasks";
import { useRemoteTasks } from "./lib/useRemoteTasks";
import { addTask, filterTasks, toggleTask, type TaskFilter } from "./lib/taskLogic";
import AddTaskForm from "./components/AddTaskForm";
import TaskList from "./components/TaskList";

export default function App() {
  const { tasks, setTasks } = useTasks();
  const [filter, setFilter] = useState<TaskFilter>("all");
  const { status, reload } = useRemoteTasks({ onSuccess: setTasks });

  const visible = filterTasks(tasks, filter);

  if (status === "loading" || status === "idle") {
    return (
      <main className="app">
        <h1>TaskTracker</h1>
        <p role="status">Fetching your tasks. This takes a moment on a slow network.</p>
      </main>
    );
  }

  if (status === "error") {
    return (
      <main className="app">
        <h1>TaskTracker</h1>
        <p role="alert">Could not load tasks.</p>
        <button onClick={reload}>Try again</button>
      </main>
    );
  }

  return (
    <main className="app">
      <h1>TaskTracker</h1>
      <AddTaskForm onAdd={(title) => setTasks((current) => addTask(current, title))} />
      <div className="filters">
        {(["all", "open", "done"] as const).map((f) => (
          <button key={f} onClick={() => setFilter(f)} aria-pressed={filter === f}>
            {f}
          </button>
        ))}
      </div>
      <TaskList
        tasks={visible}
        onToggle={(id) => setTasks((current) => toggleTask(current, id))}
      />
      <p>
        {tasks.filter((t) => t.done).length} of {tasks.length} done
      </p>
    </main>
  );
}
```

```ts
// src/lib/taskLogic.test.ts
// One describe block per function, one it per contract sentence.
import { describe, expect, it } from "vitest";
import type { Task } from "../data/tasks";
import { addTask, filterTasks, toggleTask } from "./taskLogic";

const ledger: Task[] = [
  { id: "t-1", title: "Read Chapter 1", done: true, priority: "high" },
  { id: "t-2", title: "Build TaskTracker v1", done: false, priority: "normal" },
];

describe("toggleTask", () => {
  it("flips only the targeted task", () => {
    const next = toggleTask(ledger, "t-1");
    expect(next[0].done).toBe(false);
    expect(next[1].done).toBe(false);
  });

  it("leaves the original array untouched", () => {
    toggleTask(ledger, "t-2");
    expect(ledger[1].done).toBe(false);
  });
});

describe("addTask", () => {
  it("appends a fresh, open, normal-priority task", () => {
    const next = addTask(ledger, "Repot the monstera");
    expect(next).toHaveLength(3);
    expect(next[2]).toMatchObject({
      title: "Repot the monstera",
      done: false,
      priority: "normal",
    });
  });

  it("gives the new task an id it did not have to be told", () => {
    const next = addTask(ledger, "Water the fern");
    expect(typeof next[2].id).toBe("string");
    expect(next[2].id.length).toBeGreaterThan(0);
  });
});

describe("filterTasks", () => {
  it("returns everything untouched for the all filter", () => {
    expect(filterTasks(ledger, "all")).toHaveLength(2);
  });

  it("returns only unfinished tasks for the open filter", () => {
    const open = filterTasks(ledger, "open");
    expect(open).toHaveLength(1);
    expect(open[0].title).toBe("Build TaskTracker v1");
  });

  it("returns only finished tasks for the done filter", () => {
    const done = filterTasks(ledger, "done");
    expect(done).toHaveLength(1);
    expect(done[0].title).toBe("Read Chapter 1");
  });
});
```

### The Verification

```bash
npm test
```

Expected output:

```text
 ✓ src/lib/taskLogic.test.ts (7 tests) 5ms

 Test Files  1 passed (1)
      Tests  7 passed (7)
   Start at  10:16:41
   Duration  0.98s (transform 32%, setup 25%, collect 17%, tests 9%, environment 14%)
```

Troubleshooting:

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `crypto is not defined` in `addTask` | Test running in a stale Node process | Restart `npm test`; Node 22 and the jsdom environment both provide `crypto` |
| `toEqual` fails on the whole array | Asserting far more than the contract | Assert on the slice you care about: `next[2]`, lengths, single fields |
| Filter tests pass but the UI ignores filters | `App.tsx` still computing `visible` by hand | Import `filterTasks` and call it — one source of arithmetic |

## Step 3 · Test the Component Like a User

### The Target

`src/App.test.tsx`: the whole TaskTracker tree mounted in jsdom, driven with real keystrokes and clicks, asserting on what a user would see — add, toggle, filter, and the progress footer.

### The Concept

**What** changes at the component level? The unit of assertion becomes behavior: "typing a title and pressing Enter makes that title appear in a list." **Why** query by role and accessible name instead of implementation details? Because roles and names are the stable, user-facing surface. Class names, internal state, and `data-testid` attributes describe *how the code is built*; `getByRole("checkbox", { name: /repot the monstera/i })` describes *what the user experiences*. When you refactor, behavior tests survive; implementation tests die and take your confidence with them. This is the part's doctrine: **test behavior, not implementation**.

The two components under test, for orientation — note that the label from Part 3 is about to earn its keep a second time, because Testing Library finds the input *through* it:

```tsx
// src/components/AddTaskForm.tsx
// The visible label gives the input an accessible name. Screen readers
// announce it; tests query it. One attribute, two audiences.
import { useState, type FormEvent } from "react";

export default function AddTaskForm({ onAdd }: { onAdd: (title: string) => void }) {
  const [title, setTitle] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onAdd(title);
    setTitle("");
  }

  return (
    <form onSubmit={handleSubmit}>
      <label htmlFor="new-task-title">Task title</label>
      <input
        id="new-task-title"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
      />
      <button type="submit">Add</button>
    </form>
  );
}
```

```tsx
// src/components/TaskList.tsx
// Rows are list items with a checkbox wrapped in a label: the label text
// becomes the checkbox's accessible name, which is how tests find it.
import type { Task } from "../data/tasks";

export default function TaskList({
  tasks,
  onToggle,
}: {
  tasks: Task[];
  onToggle: (id: string) => void;
}) {
  return (
    <ul>
      {tasks.map((task) => (
        <li key={task.id} className={task.done ? "task done" : "task"}>
          <label>
            <input
              type="checkbox"
              checked={task.done}
              onChange={() => onToggle(task.id)}
            />
            <span>{task.title}</span>
          </label>
        </li>
      ))}
    </ul>
  );
}
```

The analogy: Testing Library is the **QA hire who only uses the app the way a stranger does** — eyes on the screen, hands on the keyboard. They cannot see `useState`; they see buttons, boxes, and labels.

> [!TIP]
> Reach for the `findBy*` queries whenever the UI needs a moment to appear — the fetch from Part 6 must land before the form exists. `findByLabelText` is `getByLabelText` with patience built in.

### The Implementation

```tsx
// src/App.test.tsx
// Mock at the boundary Part 6 drew: taskApi. The component tree cannot
// tell the mock from a server. Returning an empty list means every task
// the tests see is a task the tests put there.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";

vi.mock("./lib/taskApi", () => ({
  fetchTasksWithRetry: vi.fn(async () => []),
}));

beforeEach(() => {
  localStorage.clear(); // jsdom ships a real localStorage; start each test empty
});

describe("TaskTracker (the App tree)", () => {
  it("adds a task when the user types and submits", async () => {
    const user = userEvent.setup();
    render(<App />);

    const input = await screen.findByLabelText("Task title");
    await user.type(input, "Repot the monstera{Enter}");

    expect(screen.getByText("Repot the monstera")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: /repot the monstera/i })).not.toBeChecked();
  });

  it("toggles a task when its checkbox is clicked", async () => {
    const user = userEvent.setup();
    render(<App />);

    const input = await screen.findByLabelText("Task title");
    await user.type(input, "Repot the monstera{Enter}");

    const checkbox = screen.getByRole("checkbox", { name: /repot the monstera/i });
    await user.click(checkbox);
    expect(checkbox).toBeChecked();
  });

  it("filters the list when a filter button is pressed", async () => {
    const user = userEvent.setup();
    render(<App />);

    const input = await screen.findByLabelText("Task title");
    await user.type(input, "Repot the monstera{Enter}");
    await user.click(screen.getByRole("checkbox", { name: /repot the monstera/i }));

    await user.click(screen.getByRole("button", { name: "open" }));
    expect(screen.queryByText("Repot the monstera")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "done" }));
    expect(screen.getByText("Repot the monstera")).toBeInTheDocument();
  });

  it("reports progress in the footer", async () => {
    const user = userEvent.setup();
    render(<App />);

    const input = await screen.findByLabelText("Task title");
    await user.type(input, "Repot the monstera{Enter}");
    await user.click(screen.getByRole("checkbox", { name: /repot the monstera/i }));

    expect(screen.getByText(/1 of 1 done/)).toBeInTheDocument();
  });
});
```

### The Verification

```bash
npm test
```

Expected output:

```text
 ✓ src/App.test.tsx (4 tests) 512ms
 ✓ src/lib/taskLogic.test.ts (7 tests) 5ms

 Test Files  2 passed (2)
      Tests  11 passed (11)
   Start at  10:21:18
   Duration  2.24s (transform 22%, setup 16%, collect 12%, tests 38%, environment 10%)
```

Troubleshooting:

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `Unable to find role "textbox"` | The label's `htmlFor` and the input's `id` disagree | Both must read `new-task-title` |
| `Found multiple elements with role checkbox` | Leftover DOM from a previous test | Keep `globals: true` so Testing Library auto-cleans; do not remove it |
| Test times out waiting for the form | The mock was not applied | The `vi.mock` path must resolve to the same module the app imports: `./lib/taskApi` |
| Assertion runs before the click lands | Missing `await` on a `user.` call | Every `userEvent` call is a promise; await all of them |

## Step 4 · Pin the Persistence Contract

### The Target

Two more test files: `src/lib/taskStorage.test.ts` proving that what `saveTasks` writes, `loadTasks` reads back and that corrupt storage never becomes corrupt state; and `src/lib/useTasks.test.ts` proving the hook persists through the debounced save from Part 4.

### The Concept

**What** is the persistence contract? One sentence: *what the ledger saves, the ledger reloads, and garbage in storage never becomes garbage in state.* **Why** test it twice, at two levels? Because `taskStorage` can be perfect while the hook forgets to call it, and the hook can be perfect while storage lets a bad payload through. Each level pins a different half of the sentence.

One question answers itself here: do we need to *mock* localStorage? No — jsdom ships a real, working one, and it is empty at the start of every test file. Write, then read back, against the genuine article.

The analogy: storage is the **fireproof copy of the ledger**. Part 4's debounced save is the clerk who waits until you stop writing, then copies the page. The tests check both the clerk (the hook waits, then writes) and the copy (what was written can be read back, and a burned page means the shop resets to seed data, not to nonsense).

The hook test uses `renderHook`, Testing Library's tool for mounting a hook inside a minimal component it creates for you — the harness's answer to "there is no component to render."

### The Implementation

```ts
// src/lib/taskStorage.ts
// The storage primitives, as built in Part 4 and gated by Part 6's
// validation: read carefully, fall back to seed data, write the whole page.
import { seedTasks, type Task } from "../data/tasks";
import { isTaskArray } from "./validate";

export const STORAGE_KEY = "tasktracker.tasks.v1";

export function loadTasks(): Task[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return [...seedTasks];
    const parsed: unknown = JSON.parse(raw);
    if (isTaskArray(parsed)) return parsed;
    console.warn("[taskStorage] stored payload failed validation, using seed data");
    return [...seedTasks];
  } catch {
    console.warn("[taskStorage] stored payload was corrupt, using seed data");
    return [...seedTasks];
  }
}

export function saveTasks(tasks: Task[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}
```

```ts
// src/lib/useTasks.ts
// The Part 5 hook: state starts from validated storage, and the debounced
// save from Part 4 lives here now, so every caller gets persistence free.
import { useEffect, useState } from "react";
import type { Task } from "../data/tasks";
import { loadTasks, saveTasks } from "./taskStorage";

const SAVE_DEBOUNCE_MS = 300;

export function useTasks() {
  const [tasks, setTasks] = useState<Task[]>(() => loadTasks());

  useEffect(() => {
    const timer = setTimeout(() => saveTasks(tasks), SAVE_DEBOUNCE_MS);
    return () => clearTimeout(timer); // a change inside the window cancels the write
  }, [tasks]);

  return { tasks, setTasks };
}
```

```ts
// src/lib/taskStorage.test.ts
// Half the contract: the copy itself. Write then read back; corrupt input
// must come back as valid data, whatever its source.
import { beforeEach, describe, expect, it } from "vitest";
import type { Task } from "../data/tasks";
import { isTaskArray } from "./validate";
import { loadTasks, saveTasks, STORAGE_KEY } from "./taskStorage";

const sample: Task[] = [
  { id: "t-7", title: "Buy oat milk", done: false, priority: "normal" },
];

beforeEach(() => {
  localStorage.clear();
});

describe("taskStorage", () => {
  it("round-trips tasks: what saveTasks writes, loadTasks reads back", () => {
    saveTasks(sample);
    expect(loadTasks()).toEqual(sample);
  });

  it("never returns invalid data, even when storage is corrupt", () => {
    localStorage.setItem(STORAGE_KEY, "{not json at all");
    const loaded = loadTasks();
    expect(isTaskArray(loaded)).toBe(true);
    expect(loaded.some((task) => task.title === "Buy oat milk")).toBe(false);
  });
});
```

```ts
// src/lib/useTasks.test.ts
// The other half: the clerk. The write is debounced, so the assertion
// waits for it with waitFor instead of pretending timing does not exist.
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { useTasks } from "./useTasks";
import { STORAGE_KEY } from "./taskStorage";

beforeEach(() => {
  localStorage.clear();
});

describe("useTasks", () => {
  it("persists an added task to localStorage through the debounced save", async () => {
    const { result } = renderHook(() => useTasks());

    act(() => {
      result.current.setTasks((current) => [
        ...current,
        { id: "t-9", title: "Repot the monstera", done: false, priority: "normal" },
      ]);
    });

    await waitFor(() => {
      expect(localStorage.getItem(STORAGE_KEY)).toContain("Repot the monstera");
    });
  });

  it("starts from what was persisted before it", () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([{ id: "t-8", title: "Book the dentist", done: true, priority: "high" }]),
    );

    const { result } = renderHook(() => useTasks());
    expect(result.current.tasks[0].title).toBe("Book the dentist");
  });
});
```

### The Verification

```bash
npm test
```

Expected output — the full suite, four files, all green:

```text
 ✓ src/App.test.tsx (4 tests) 505ms
 ✓ src/lib/taskLogic.test.ts (7 tests) 5ms
 ✓ src/lib/taskStorage.test.ts (2 tests) 5ms
 ✓ src/lib/useTasks.test.ts (2 tests) 321ms

 Test Files  4 passed (4)
      Tests  15 passed (15)
   Start at  10:24:52
   Duration  2.61s (transform 21%, setup 15%, collect 12%, tests 39%, environment 11%)
```

Troubleshooting:

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Persistence test times out | Assertion runs before the 300ms debounce window closes | Wrap the storage assertion in `waitFor` |
| Round-trip test fails on deep equality | A stale value in storage from another test | Keep `beforeEach(() => localStorage.clear())` in both files |
| `renderHook is not exported` | Old `@testing-library/react` | Version 14 or later exports it; re-run the Step 1 install |

## Step 5 · Coverage: A Question, Not a Score

### The Target

The coverage toolchain installed and a report you can read — not as a grade, but as a map of what no test ever touched.

### The Concept

**What** is coverage? A per-file census: which statements, branches, and functions the suite actually executed. **Why** treat it as a question? Because "85%" answers nothing; "the remote-loading hook's error paths are unpinned" answers everything. A score can be gamed by testing trivia; a question cannot. **When** do you look? After a behavior is pinned, and before you claim an area is done.

The analogy: the coverage report is a **street-light map of the codebase**. The lit streets are tested; the dark alleys are not necessarily broken — but anything could live there, and you have agreed not to know.

### The Implementation

```bash
npm install -D @vitest/coverage-v8
```

```json
// package.json — scripts only; the test:coverage script already added in Step 1
{
  "scripts": {
    "test": "vitest run",
    "test:coverage": "vitest run --coverage"
  }
}
```

### The Verification

```bash
npm run test:coverage
```

Expected output (yours will differ in the decimals):

```text
 Test Files  4 passed (4)
      Tests  15 passed (15)
   Start at  10:29:07
   Duration  3.10s (transform 20%, setup 14%, collect 11%, tests 42%, environment 11%)

 % Coverage report from v8
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
All files          |   84.31 |    77.08 |   92.10 |   88.88 |
 src               |   93.75 |    83.33 |     100 |   92.30 |
  App.tsx          |   93.75 |    83.33 |     100 |   92.30 | 25
 src/components    |     100 |      100 |     100 |     100 |
  AddTaskForm.tsx  |     100 |      100 |     100 |     100 |
  TaskList.tsx     |     100 |      100 |     100 |     100 |
 src/lib           |   80.26 |       75 |    87.5 |   86.20 |
  taskLogic.ts     |     100 |      100 |     100 |     100 |
  taskStorage.ts   |   84.61 |      100 |     100 |   81.81 | 12-13
  useRemoteTasks.ts|   78.26 |       40 |   66.66 |   90.00 | 28-29
```

Read the last column like the question it is: `App.tsx` line 25 is the error branch, and `useRemoteTasks`' low branch coverage is the timed-out and retried paths — the next test campaign, not a failing grade. Troubleshooting:

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `Coverage enabled with v8` then nothing else | `@vitest/coverage-v8` missing or mismatched | Install the version matching your `vitest` major |
| Test files appear in the report | Coverage including its own suite | Leave Vitest's defaults alone; tests are excluded out of the box |
| Report feels alarming | Reading it as a score | Ask one question per dark row: which behavior is unpinned? |

## Break It, Fix It: The Title That Never Was

Staged bug, worth staging honestly: it is a real hole, not a constructed one. AddTaskForm hands `App` whatever was submitted, and `addTask` stores the title as typed. So `user.type(input, "   {Enter}")` — three spaces and Enter — puts a task in the ledger whose title is three spaces. Every test passed, because none of them pinned that case. Write the test that documents what *should* happen:

```ts
// src/lib/taskLogic.test.ts — append below the existing describes
describe("addTask whitespace guard", () => {
  it("ignores whitespace-only titles", () => {
    expect(addTask([], "   ")).toEqual([]);
  });
});
```

```text
 FAIL  src/lib/taskLogic.test.ts > addTask whitespace guard > ignores whitespace-only titles
AssertionError: expected [ { id: 't-ab65fd96', …(3) } ] to deeply equal []

- Expected
+ Received

- []
+ [
+   {
+     "done": false,
+     "id": "t-ab65fd96",
+     "priority": "normal",
+     "title": "   ",
+   },
+ ]
```

The ledger accepted an entry with no content. The fix belongs where the ledger accepts an entry — in `addTask`, at the gate:

```ts
// src/lib/taskLogic.ts — the guarded version of addTask
export function addTask(tasks: Task[], title: string): Task[] {
  const trimmed = title.trim(); // an entry must have content to exist
  if (trimmed === "") return tasks;
  const task: Task = {
    id: `t-${crypto.randomUUID().slice(0, 8)}`,
    title: trimmed,
    done: false,
    priority: "normal",
  };
  return [...tasks, task];
}
```

```text
 ✓ src/lib/taskLogic.test.ts (8 tests) 5ms

 Test Files  1 passed (1)
      Tests  8 passed (8)
   Start at  10:33:14
   Duration  0.71s (transform 30%, setup 26%, collect 16%, tests 10%, environment 16%)
```

One cause — unvalidated input at the ledger's gate — one effect: a named, failing test first, then a named, passing one. That is the whole discipline in miniature.

> [!IMPORTANT]
> **Part 7 · Key Concepts**
>
> - `vitest.config.ts` replaces `vite.config.ts` for tests; re-declare the React plugin or JSX will not transform.
> - jsdom is a museum replica of the browser: real DOM and events, no layout or paint.
> - Query by role and accessible name; **test behavior, not implementation**. `data-testid` is a last resort, never the default.
> - Mock at the boundary the app already has (`taskApi`), not at every module seam.
> - jsdom ships a real localStorage — write, then read back; corrupt storage must return valid state.
> - The debounced save is real timing; `waitFor` is how tests wait honestly.
> - Coverage is a question — "which behavior is unpinned?" — never a score.

## Deep Dive & Reference

Trade-offs worth arguing about. Behavior tests versus implementation tests: behavior tests cost slightly more to write and survive every refactor; implementation tests are faster to write and die on the first rename — a suite full of them is worse than no suite, because it trains you to ignore red. jsdom versus a real browser: jsdom cannot show you a broken layout, an unstyled focus ring, or a paint stall — that work belongs to the Part 9 accessibility sweep and eventually to a browser runner such as Playwright. Mocking at one boundary versus mocking everywhere: one boundary keeps the tree's real logic under test; per-module mocks can end up testing the mocks. Coverage thresholds: gating CI on a percentage breeds tests that execute lines; gating on named, unpinned behaviors breeds tests that mean something.

| File | Exports | Pins |
| --- | --- | --- |
| `src/lib/taskLogic.test.ts` | 8 tests | Ledger arithmetic: add, toggle, filter, whitespace guard |
| `src/lib/taskStorage.test.ts` | 2 tests | Round-trip and corrupt-storage refusal |
| `src/lib/useTasks.test.ts` | 2 tests | Debounced persistence and validated startup |
| `src/App.test.tsx` | 4 tests | User behavior: add, toggle, filter, progress |

## What's Next

The suite now guarantees *what* TaskTracker does. Part 8 asks *what it costs*: [performance — measuring before cutting](part-08-performance.md), with the React DevTools Profiler, a 1,000-row stress list, and the discipline of touching nothing until a flame chart says so.
