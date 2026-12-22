Status: Completed [Parts 0-5] | Active: [Part 6] | Next: [Part 7]

# Part 6 · Talking to the Outside: Data Fetching and Validation

Series nav: [Part 0](part-00-introduction.md) · [Part 1](part-01-workbench-setup.md) · [Part 2](part-02-first-component.md) · [Part 3](part-03-state-and-events.md) · [Part 4](part-04-lists-keys-and-effects.md) · [Part 5](part-05-custom-hooks.md) · [Part 6](part-06-data-and-validation.md) · [Part 7](part-07-testing.md) · [Part 8](part-08-performance.md) · [Part 9](part-09-styling-and-a11y.md) · [Part 10](part-10-deployment.md)

> [!NOTE]
> **Where we are:** Through Part 5, TaskTracker has talked only to itself. Its data lives in a local file and in `localStorage` — no latency, no failure, no strangers. That is not the world real apps live in. This part introduces the outside: a network layer with real-world manners (slow, fallible, cancellable), the status machine that renders honestly while a request is in flight, and runtime validation — because TypeScript's types evaporate the moment data crosses the network boundary. You will also stage a classic silent bug, and end it with a loud, named error instead.

## The Contract for This Part

By the end of Part 6 you will have three new files under `src/lib`: a mock API module that behaves like a real network, a validation module with hand-rolled type guards, and a custom hook that owns the whole request lifecycle. The house rules apply more than ever here: **everything verifiable** (every state transition has a console trail you can watch), and **production-grade from day one** (timeouts, cancellation, and error handling are not an advanced topic — they are part of the first fetch). We keep the mock server local so that no external service, key, or account is involved; the *shape* of the code is exactly what you would point at a real server later.

## Step 1 · The Mock API That Behaves Like a Real Network

### The Target

A new module, `src/lib/taskApi.ts`, that exposes one function, `fetchTasks()`. It waits about 700 milliseconds before answering (latency), can be forced to fail (so you can rehearse the error path on demand), and accepts an `AbortSignal` so the caller can cancel it. Nothing about its call site will need to change when a real server appears one day.

### The Concept

**What** is a mock API? A module that impersonates a server: same signature, same async contract, same failure modes, but running locally with a made-up delay. **Why** start here instead of a real backend? Because the lesson of this part is *how the client behaves*, and that behavior — loading states, timeouts, retries, cancellations — is identical whether the server is local or remote. A mock gives you a switchable failure and a controlled latency, which no free public API will promise you.

**When** do you use one? While building and testing UI against data you do not control yet; swap in the real transport later without touching the components. **When not?** In production builds — the mock is a development tool, and Part 7's tests will mock at this same boundary anyway.

The analogy that will recur: the network is a **postal service**. You mail a request letter; the reply takes days (latency) and letters get lost (failure). An `AbortSignal` is the stamped self-addressed envelope you can tear up mid-delivery to cancel the order. A timeout is the deadline you write on the envelope: after five days, stop waiting.

### The Implementation

```ts
// src/lib/taskApi.ts
// The mock server for TaskTracker. It behaves like a real network: slow,
// fallible, and cancellable. One swap later, only this file changes.
import type { Task } from "../data/tasks";

// Tunable knobs, deliberately plain constants: flip them while developing
// to watch the UI cope with slowness and failure.
const API_CONFIG = {
  latencyMs: 700,       // simulated round-trip time
  forceFailure: false,  // set true to rehearse the error path
};

export class ApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ApiError"; // named errors make catch blocks decidable
  }
}

export type FetchTasksOptions = {
  signal?: AbortSignal;
  fail?: boolean; // one-shot forced failure for demos and tests
};

// A cancellable delay: when the signal fires, reject promptly instead of
// leaving the caller waiting on a request nobody wants anymore.
function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason);
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

// The return type is unknown on purpose: a real server hands you parsed
// JSON you have not inspected yet. Trust is earned in Step 2, not here.
export async function fetchTasks(options: FetchTasksOptions = {}): Promise<unknown> {
  const startedAt = performance.now();
  // Log configuration and outcomes, never credentials. Nothing here is
  // secret, but the habit is formed now, not after the first leak.
  console.info(
    "[taskApi] fetchTasks start",
    { latencyMs: API_CONFIG.latencyMs, forcedFail: options.fail === true },
  );

  await delay(API_CONFIG.latencyMs, options.signal);
  options.signal?.throwIfAborted(); // abort during the delay surfaces here

  if (options.fail || API_CONFIG.forceFailure) {
    console.warn("[taskApi] fetchTasks failed after", Math.round(performance.now() - startedAt), "ms");
    throw new ApiError("The task service is unavailable right now.");
  }

  // A frozen, module-level copy of the seed data: the "database".
  const serverTasks: Task[] = [
    { id: "t-1", title: "Read Chapter 1", done: true, priority: "high" },
    { id: "t-2", title: "Set up the workbench", done: true, priority: "high" },
    { id: "t-3", title: "Build TaskTracker v1", done: false, priority: "normal" },
    { id: "t-4", title: "Refactor into custom hooks", done: false, priority: "normal" },
  ];

  console.info(
    "[taskApi] fetchTasks ok in",
    Math.round(performance.now() - startedAt), "ms,",
    serverTasks.length, "tasks",
  );
  // A copy, not the original: callers must never mutate the "server".
  return [...serverTasks];
}
```

Three details deserve your attention. First, the return type is `Promise<unknown>` — deliberately *not* `Promise<Task[]>`, because claiming a type is not proving one. Second, the error carries a name (`ApiError`), so a `catch` block can decide *what kind* of failure happened by reading `error.name` instead of parsing messages. Third, every transition logs: when you rehearse failure in Step 3, the console will narrate exactly what the state machine did.

### The Verification

Temporarily wire the module into `src/main.tsx` so it runs on load, then revert:

```tsx
// src/main.tsx — temporary probe for Step 1; revert after verifying
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { fetchTasks } from "./lib/taskApi";

fetchTasks().then((tasks) => console.log("probe received", (tasks as unknown[]).length, "tasks"));
fetchTasks({ fail: true }).catch((error: unknown) => {
  const e = error as Error;
  console.error("probe caught:", e.name, "-", e.message);
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

Run `npm run dev` and open the browser console. Expected output:

```text
[taskApi] fetchTasks start {latencyMs: 700, forcedFail: false}
[taskApi] fetchTasks start {latencyMs: 700, forcedFail: true}
[taskApi] fetchTasks ok in 703 ms, 4 tasks
probe received 4 tasks
[taskApi] fetchTasks failed after 701 ms
probe caught: ApiError - The task service is unavailable right now.
```

Revert `src/main.tsx` to your Part 1 version when done. Troubleshooting:

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| No log lines at all | Wrong relative import path | The file lives at `src/lib/taskApi.ts`; the import is `./lib/taskApi` from `src/main.tsx` |
| Results appear instantly | Vite hot-reloaded an old module | Hard-reload the browser tab |
| `performance is not defined` | File edited outside a browser or Vitest context | Run it through the dev server, not Node |

## Step 2 · The Customs Officer: Runtime Validation with a Type Guard

### The Target

A second module, `src/lib/validate.ts`, with a hand-rolled type guard `isTask()`, a helper `isTaskArray()`, and a parser `parseTasks()` that inspects any payload and either returns a trustworthy `Task[]` or throws a named `ValidationError` saying exactly which row failed and why. No external libraries — the guard is twenty lines.

### The Concept

**What** is runtime validation? Checking the *actual value* of data at the moment it enters your program, rather than trusting the type label attached to it. **Why** does it matter? Because TypeScript's types exist only at compile time. At runtime, a value that arrived as JSON is whatever the sender sent. The annotation `Task[]` is a promise you made to the compiler; the network never signed it.

**When** do you validate? At every boundary the program does not control: HTTP responses, `localStorage`, URL parameters, form input. **When not?** Inside the app, between functions you wrote — there the compiler is the officer on duty.

The recurring analogy: runtime validation is the **customs officer** at the border. Every parcel crossing in gets declared, opened, and inspected; anything misdeclared is refused loudly at the gate, not discovered broken in your kitchen. A type assertion like `payload as Task[]` is the opposite: a stamp you apply yourself, without opening the box. The house phrasing applies with full force: *the reference is the verdict* governed how React compares your objects; *the type guard is the verdict* for data crossing the border.

### The Implementation

```ts
// src/lib/validate.ts
// Runtime validation for data crossing the network boundary. The type
// system sleeps at runtime; these guards are the ones who stay awake.
import type { Task } from "../data/tasks";

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// A type guard: returns boolean, and when true TypeScript narrows `value`
// to Task inside the block that called it.
export function isTask(value: unknown): value is Task {
  if (!isRecord(value)) return false;
  if (typeof value.id !== "string" || value.id.trim() === "") return false;
  if (typeof value.title !== "string" || value.title.trim() === "") return false;
  if (typeof value.done !== "boolean") return false;
  if (value.priority !== "high" && value.priority !== "normal") return false;
  return true;
}

export function isTaskArray(value: unknown): value is Task[] {
  return Array.isArray(value) && value.every(isTask);
}

// Parse, do not just validate: inspect everything, rebuild each object
// with only the four fields we trust, and name the offender on refusal.
export function parseTasks(payload: unknown): Task[] {
  if (!Array.isArray(payload)) {
    throw new ValidationError(`Expected an array of tasks, got ${typeof payload}`);
  }
  return payload.map((item, index) => {
    if (!isTask(item)) {
      throw new ValidationError(`Task at index ${index} failed validation`);
    }
    return {
      id: item.id,
      title: item.title.trim(),
      done: item.done,
      priority: item.priority,
    };
  });
}
```

Note what `parseTasks` returns: brand-new objects containing exactly four fields. Extra fields the server invented are dropped here, at the gate — not carried into your components to become someone's surprise later. This is why the function is called *parse* and not merely *check*.

### The Verification

Add a second probe to `src/main.tsx` (temporarily, as before):

```tsx
// src/main.tsx — temporary probe for Step 2; revert after verifying
import { parseTasks } from "./lib/validate";

const good = parseTasks([
  { id: "t-9", title: "Legitimate task", done: false, priority: "normal" },
]);
console.log("probe parsed", good.length, "valid task(s)");

try {
  parseTasks([{ id: "t-10", title: 42, done: false, priority: "normal" }]);
} catch (error) {
  const e = error as Error;
  console.error("probe caught:", e.name, "-", e.message);
}
```

Expected console output from `npm run dev`:

```text
probe parsed 1 valid task(s)
probe caught: ValidationError - Task at index 0 failed validation
```

Troubleshooting:

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| No narrowing: `item.id` still `unknown` after the guard | Guard return type not written as `value is Task` | Check the signature, not just the body |
| `ValidationError` thrown for a perfectly good task | `isRecord` rejecting arrays or nulls is correct, but your payload nests the array | Log `typeof payload` and `Array.isArray(payload)` first |
| Compiler accepts `payload as Task[]` silently | Casts always compile — that is the trap, not a mistake | Keep the cast out of the codebase; grep for `as Task` in review |

## Step 3 · The Status Machine: Loading, Error, Success

### The Target

A hook, `src/lib/useRemoteTasks.ts`, that owns one remote load end to end: a four-value status union, an `AbortController`, a five-second timeout, retries with exponential backoff, and validation at the gate. Plus an updated `src/App.tsx` that renders honestly in every state — including *not pretending to be done* while the request is in flight.

### The Concept

**What** is a status machine? One piece of state whose value is a union — `"idle" | "loading" | "success" | "error"` — instead of several loose booleans. **Why**? With `isLoading` plus `error` plus `tasks` as three independent flags, your program can represent nonsense: loading *and* errored *and* full of data. The union makes illegal combinations unrepresentable; the dial points one way at a time.

**When** to reach for it: any asynchronous outcome with mutually exclusive phases. **How** does it move? Events move it: "request sent" turns the dial to loading; validation success turns it to success; any named, non-abort failure turns it to error. The diagram below is the whole logic:

![Diagram: the four-state request status machine, with the transitions triggered by send, success, failure, and abort](assets/d-status-machine.png)

Two network lessons ride along. **Timeout**: the postal service does not get forever — after 5 seconds we cancel via the same `AbortSignal`, and the dial turns to error with a message the user can act on. **Retry with backoff**: transient failures deserve a second chance, but not instantly — each attempt waits twice as long (300ms, then 600ms, then 1200ms). Retrying a *cancel* is never correct: when the user or a timeout said stop, stopping is the answer.

### The Implementation

First, append the retry wrapper to `src/lib/taskApi.ts`:

```ts
// src/lib/taskApi.ts — append below fetchTasks
export type RetryOptions = { attempts?: number; baseDelayMs?: number };

// Retry with exponential backoff: 300ms, then 600ms, then 1200ms.
// Abort and timeout are never retried: the caller asked us to stop.
export async function fetchTasksWithRetry(
  options: FetchTasksOptions = {},
  retry: RetryOptions = {},
): Promise<unknown> {
  const attempts = retry.attempts ?? 3;
  const baseDelayMs = retry.baseDelayMs ?? 300;
  let lastError: unknown;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await fetchTasks(options);
    } catch (error) {
      lastError = error;
      const name = error instanceof Error ? error.name : "";
      const fatal = name === "AbortError" || name === "TimeoutError";
      if (fatal || attempt === attempts) throw error;
      const waitMs = baseDelayMs * 2 ** (attempt - 1);
      console.warn(`[taskApi] attempt ${attempt} failed, retrying in ${waitMs}ms`);
      await delay(waitMs, options.signal);
    }
  }
  throw lastError; // unreachable in practice, but TypeScript cannot prove it
}
```

Then the hook:

```ts
// src/lib/useRemoteTasks.ts
// One remote load, one status dial. The hook owns the AbortController,
// the timeout, the retry, and the state machine. The component owns none of it.
import { useCallback, useEffect, useState } from "react";
import { fetchTasksWithRetry } from "./taskApi";
import { parseTasks } from "./validate";
import type { Task } from "../data/tasks";

export type RequestStatus = "idle" | "loading" | "success" | "error";

const REQUEST_TIMEOUT_MS = 5000;

export function useRemoteTasks(options: { onSuccess?: (tasks: Task[]) => void } = {}) {
  const [status, setStatus] = useState<RequestStatus>("idle");
  const [tasks, setTasks] = useState<Task[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  // reload bumps the attempt counter, which re-runs the effect below.
  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    // Deadline: no answer in five seconds means cancel the request.
    const timeoutId = setTimeout(
      () => controller.abort(new DOMException("Request timed out", "TimeoutError")),
      REQUEST_TIMEOUT_MS,
    );

    async function run() {
      setStatus("loading");
      setError(null);
      try {
        const raw = await fetchTasksWithRetry({ signal: controller.signal });
        const parsed = parseTasks(raw); // the customs officer works here
        setTasks(parsed);
        setStatus("success");
        options.onSuccess?.(parsed);
      } catch (caught) {
        // An unmount abort is routine bookkeeping; only a timeout or a
        // real failure is worth showing to a human.
        if (caught instanceof DOMException && caught.name === "AbortError") return;
        const message = caught instanceof Error ? caught.message : "Unknown error";
        setError(message);
        setStatus("error");
        console.error("[useRemoteTasks] load failed:", caught);
      }
    }
    run();

    // Cleanup cancels the deadline and the request. In dev, StrictMode's
    // double mount aborts the first run on purpose: that is the check,
    // not a bug.
    return () => {
      clearTimeout(timeoutId);
      controller.abort();
    };
    // onSuccess is deliberately excluded from deps: a fresh function
    // identity must not restart the request. Pass a stable setter.
  }, [attempt]);

  return { status, tasks, error, reload };
}
```

Finally, `src/App.tsx` renders every state honestly:

```tsx
// src/App.tsx
import { useState } from "react";
import { useTasks } from "./lib/useTasks";
import { useRemoteTasks } from "./lib/useRemoteTasks";
import AddTaskForm from "./components/AddTaskForm";
import TaskList from "./components/TaskList";
import type { Task } from "./data/tasks";

function App() {
  // Persistence from Part 5 stays; the network list is a one-shot refresh.
  const { tasks, setTasks } = useTasks();
  const [filter, setFilter] = useState<"all" | "open" | "done">("all");
  // Passing setTasks (a stable setter) as onSuccess is safe.
  const { status, error, reload } = useRemoteTasks({ onSuccess: setTasks });

  const addTask = (title: string) => {
    const task: Task = {
      id: `t-${crypto.randomUUID().slice(0, 8)}`,
      title,
      done: false,
      priority: "normal",
    };
    setTasks((current) => [...current, task]);
  };

  const toggleTask = (id: string) => {
    setTasks((current) =>
      current.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
    );
  };

  const visible =
    filter === "all" ? tasks
    : filter === "open" ? tasks.filter((t) => !t.done)
    : tasks.filter((t) => t.done);

  if (status === "loading" || status === "idle") {
    // idle lasts one frame; treating it as loading is honest and simple.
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
        <p role="alert">Could not load tasks: {error}</p>
        <button onClick={reload}>Try again</button>
      </main>
    );
  }

  return (
    <main className="app">
      <h1>TaskTracker</h1>
      <AddTaskForm onAdd={addTask} />
      <div className="filters">
        {(["all", "open", "done"] as const).map((f) => (
          <button key={f} onClick={() => setFilter(f)} aria-pressed={filter === f}>
            {f}
          </button>
        ))}
      </div>
      <TaskList tasks={visible} onToggle={toggleTask} />
      <p>{tasks.filter((t) => t.done).length} of {tasks.length} done</p>
    </main>
  );
}

export default App;
```

> [!WARNING]
> In development, StrictMode mounts, unmounts, and remounts every component once. The first fetch is aborted on purpose — you will see it in the console as a cancelled attempt followed by a successful one. That is the double-render check working. Do not "fix" it; production mounts once.

### The Verification

Run `npm run dev`. Normal path, expected console:

```text
[taskApi] fetchTasks start {latencyMs: 700, forcedFail: false}
[taskApi] fetchTasks ok in 702 ms, 4 tasks
```

Failure rehearsal: set `forceFailure: true` in `API_CONFIG`, hard-reload, then set it back:

```text
[taskApi] fetchTasks start {latencyMs: 700, forcedFail: false}
[taskApi] fetchTasks failed after 701 ms
[taskApi] attempt 1 failed, retrying in 300ms
[taskApi] fetchTasks start {latencyMs: 700, forcedFail: false}
[taskApi] fetchTasks failed after 701 ms
[taskApi] attempt 2 failed, retrying in 600ms
[taskApi] fetchTasks start {latencyMs: 700, forcedFail: false}
[taskApi] fetchTasks failed after 700 ms
[useRemoteTasks] load failed: ApiError: The task service is unavailable right now.
```

The page shows the error message and a Try again button. Timeout rehearsal: set `latencyMs: 8000`; after five seconds you get `[useRemoteTasks] load failed: TimeoutError: Request timed out` and the same error UI (retries cannot rescue a request whose deadline already passed). Troubleshooting:

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Every dev load logs an AbortError before succeeding | StrictMode double mount | Expected; see the warning above |
| Timeout fires but retries continue | Retry wrapper not receiving the signal | Pass `{ signal: controller.signal }` into `fetchTasksWithRetry` |
| Error state shows but Try again does nothing | `reload` not wired to the attempt counter | Confirm `useCallback(() => setAttempt((n) => n + 1), [])` |
| `DOMException` type error at compile time | DOM lib missing from `tsconfig` | `"lib": ["ES2022", "DOM", "DOM.Iterable"]` |

## Break It, Fix It: The Cast That Lied

Staged bug, worth staging slowly. Remove the customs officer: in `useRemoteTasks`, replace `const parsed = parseTasks(raw);` with `const parsed = raw as Task[];`. Then, in `taskApi.ts` only, temporarily replace the `return [...serverTasks];` line with a raw JSON string as a misbehaving server would send it:

```ts
return JSON.parse(
  '[{"id":"t-1","title":"Read Chapter 1","done":"false","priority":"high"},{"id":"t-2","title":"Build TaskTracker v1","done":false,"priority":"normal"}]',
);
```

The cast compiles. The app loads. Nothing crashes. And now the lie goes to work: `done` arrived as the *string* `"false"`, which JavaScript treats as truthy, so Chapter 3's row class `task.done ? "task done" : "task"` paints every task as completed. Click the checkbox on "Read Chapter 1" and it flips to *not done* — because `!"false"` is `false`. A bug with no red text is the worst kind. Diagnose it by questioning the data, not the rendering:

```text
> JSON.parse('[{"done":"false"}]')[0].done
'false'
> typeof JSON.parse('[{"done":"false"}]')[0].done
'string'
```

The fix is the one you already have: put `parseTasks(raw)` back. The gate refuses the misdeclared parcel loudly — `ValidationError: Task at index 0 failed validation` — the dial turns to error, and the user sees a message and a retry button instead of a silently inverted world. One cause (unvalidated data at the boundary), one effect (named, visible refusal).

> [!KEYCONCEPT]
> **Part 6 · Key Concepts**
>
> - A mock API gives you latency, failure, and cancellation on demand — the *behavior* lessons transfer to any real server.
> - Types vanish at runtime; **validate at the boundary** with type guards, and *parse* (rebuild trusted objects), not just check.
> - One status dial: `"idle" | "loading" | "success" | "error"`. Illegal combinations become unrepresentable.
> - Every fetch gets a deadline (timeout) and a cancellation path (`AbortSignal`); unmount aborts are routine, not errors.
> - Retry with exponential backoff for transient failures; never retry an abort or timeout.
> - Named errors (`ApiError`, `ValidationError`) make `catch` blocks decidable.

## Deep Dive & Reference

Trade-offs worth arguing about at code review. Hand-rolled guards versus a schema library: guards cost twenty lines each and zero dependencies, which is right for a small schema like `Task`; a validation library pays its weight when schemas multiply or error messages need to be user-facing — the skill you practiced (inspect everything, rebuild trusted objects, throw named errors) transfers either way. Status union versus boolean flags: the union costs one extra type alias and buys you unrepresentable nonsense; with three or more phases, it is strictly better. Retries: idempotent reads are safe to retry; never blind-retry an operation that charges money or sends mail twice. Timeouts: five seconds is a starting point — too short punishes slow networks, too long punishes patient users with a frozen-looking screen.

| File | Exports | Purpose |
| --- | --- | --- |
| `src/lib/taskApi.ts` | `fetchTasks`, `fetchTasksWithRetry`, `ApiError`, types | Mock transport: latency, failure, abort, backoff |
| `src/lib/validate.ts` | `isTask`, `isTaskArray`, `parseTasks`, `ValidationError` | Runtime gate for untrusted payloads |
| `src/lib/useRemoteTasks.ts` | `useRemoteTasks`, `RequestStatus` | Request lifecycle: timeout, retry, status machine |
| `src/App.tsx` | `App` | Honest rendering of all four states |

## What's Next

TaskTracker now behaves like a networked app before it has a network. Part 7 pins all of it down: [testing with Vitest and Testing Library](part-07-testing.md) — pure-function tests, component tests with a simulated browser, and the persistence contract from Part 5.
