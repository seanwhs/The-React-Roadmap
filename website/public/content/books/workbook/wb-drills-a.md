# Drill Sets 1–4 (with Worked Answers)

> [!NOTE]
> Eight drill sets carry the book's core skills from reading to reflex; this file holds Sets 1 through 4, covering Chapters 3 through 10 and Labs 1 through 5. Each set has six short-answer questions (answer from memory, in writing) and two code-fix exercises (fix the code before you read the answers). Worked Answers follow each set with full reasoning, because a right answer without a why is a coin flip you got lucky on. House rule throughout: JavaScript first, React second.

## How to run a set

Do each set in two passes, a week apart. First pass: short answers from memory, code fixes with the chapter open, then grade yourself against the Worked Answers and mark every piece of reasoning you missed. Second pass, seven days later: the marked questions again, from memory. A drill you can re-explain a week later has become reflex; one you cannot has merely been visited. Twenty minutes per set is enough — this is calibration, not endurance.

## Drill Set 1: JSX & Components (Chapters 3–4)

**Short answer**

1. What does JSX compile to, and what is actually inside the objects React ends up with?
2. What does a pair of braces in JSX mean, and what may and may not go between them?
3. Why `className` and `htmlFor` instead of `class` and `for`, and why does `style` take an object?
4. What is the children slot, and how do you hand a component a tree instead of a string?
5. Why must props be read-only, and where do you "change" what a child shows instead?
6. What is a callback prop, and what naming convention makes it visible at a glance?

**Code-fix exercises**

Fix the component that writes HTML habits into JSX:

```tsx
// src/components/Badge.tsx (broken)
export function Badge({ text, tone }: { text: string; tone: string }) {
  return (
    <span class="badge" style="color: red; font-weight: bold">
      {text}
    </span>
  );
}
```

Fix the component that edits its props:

```tsx
// src/components/TaskRow.tsx (broken)
import type { Task } from "../types";

export function TaskRow({ task }: { task: Task; onToggle: (id: string) => void }) {
  return (
    <li>
      <input
        type="checkbox"
        checked={task.done}
        onChange={() => {
          task.done = !task.done;
        }}
      />
      {task.title}
    </li>
  );
}
```

**Worked Answers**

1. JSX compiles to calls of the automatic JSX runtime (`jsx(type, props)`), which return plain JavaScript objects describing an element: a `type`, a props bag, and `children` nested inside those props. Nothing is rendered yet — the array React works with is a tree of these description objects, which render walks to build the next tree.
2. Braces mean "an expression": a value computed here and now, such as `{user.name}`, `{tasks.length}`, or `{tasks.map(t => t.title)}`. Statements (`if`, `for`, declarations) produce no value, so they cannot go between braces; use ternaries, `map`, or compute above the `return`.
3. JSX is JavaScript first: `class` and `for` are reserved words, and these attributes become object keys in the props bag, where `className` and `htmlFor` are the real DOM property names. `style` takes an object because it maps onto `element.style` properties — camelCase keys (`fontWeight`), string values — not a CSS string.
4. Everything you nest between a component's opening and closing tag arrives as `props.children`: text, expressions, or whole subtrees of elements and components. Passing a tree is nothing special — you just nest it — and the component decides where to place `{children}` in its output.
5. Props belong to the parent that owns the data; a child mutating them would corrupt data it does not own, and the parent would never hear about it. To change what a child shows, the parent passes new props, or the child reports up through a callback and the owner updates the truth.
6. A callback prop is a function passed down so the child can report events up: the child calls it, the owner decides what to do. Name them with the `on` prefix (`onToggle`, `onAdd`) so the data-flow direction is legible in every signature; inside the child, the local handler reads `handleToggle`.

For the Badge: `className` replaces `class`, and the style becomes an object with camelCase keys:

```tsx
// src/components/Badge.tsx (fixed)
export function Badge({ text, tone }: { text: string; tone: string }) {
  return (
    <span className="badge" style={{ color: "red", fontWeight: "bold" }}>
      {text}
    </span>
  );
}
```

For the TaskRow: the checkbox reports the id upward and touches nothing it does not own:

```tsx
// src/components/TaskRow.tsx (fixed)
import type { Task } from "../types";

export function TaskRow({ task, onToggle }: { task: Task; onToggle: (id: string) => void }) {
  return (
    <li>
      <input
        type="checkbox"
        checked={task.done}
        onChange={() => onToggle(task.id)}
      />
      {task.title}
    </li>
  );
}
```

## Drill Set 2: The Render Model & State (Chapters 5–6)

**Short answer**

1. Name the three phases a click passes through before pixels change, and say what each phase does.
2. State the purity rule in one sentence, then name the three most common violations.
3. What does StrictMode's double-take do in development, and what is it for?
4. What is the `useState` contract?
5. Explain "the reference is the verdict" for objects and arrays in state.
6. When is a functional updater required, and what does its argument represent?

**Code-fix exercises**

Fix the component that stores a filtered copy of its data:

```tsx
// src/components/DoneTasks.tsx (broken)
import { useState } from "react";
import type { Task } from "../types";

export function DoneTasks({ tasks }: { tasks: Task[] }) {
  const [done, setDone] = useState<Task[]>([]);

  function refresh() {
    const matches = tasks.filter(t => t.done);
    setDone([...done, ...matches]);
  }

  return (
    <div>
      <button onClick={refresh}>Refresh</button>
      <ul>
        {done.map(t => (
          <li key={t.id}>{t.title}</li>
        ))}
      </ul>
    </div>
  );
}
```

Fix the handler that queues two drafts from a snapshot:

```tsx
// src/components/DraftQueue.tsx (broken)
import { useState } from "react";

export function DraftQueue() {
  const [titles, setTitles] = useState<string[]>([]);

  function queueDrafts() {
    setTitles([...titles, "Draft A"]);
    setTitles([...titles, "Draft B"]);
  }

  return (
    <div>
      <button onClick={queueDrafts}>Queue two drafts</button>
      <ul>
        {titles.map((t, i) => (
          <li key={i}>{t}</li>
        ))}
      </ul>
    </div>
  );
}
```

**Worked Answers**

1. Trigger: something schedules an update — a click handler, a mount, a queued updater. Render: React calls your components, which must be pure, to compute the new tree. Commit: React applies the diff between the old and new trees to the DOM. Painting is the browser's business afterward.
2. With the same state and props, render produces the same output and touches nothing outside itself. Common violations: mutating state or props during render, fetching or writing to the DOM mid-render, and reading or writing anything non-deterministic into the output.
3. In development, StrictMode renders components twice and runs effect setup-then-cleanup pairs twice. It is a detector: impure renders and missing cleanups leave visible damage when run twice, so the double-take surfaces them while they are cheap to fix.
4. One call returns one value and one setter; the setter schedules an update rather than mutating anything; the new value appears on the next render; and the initial value is consulted only on the first render — passing a new initial value later changes nothing.
5. React compares the reference it holds with the reference you return, using `Object.is`. Mutating an object or array keeps the reference, so the verdict is "no change" and the screen shows the old world. Updates must produce a new reference; contents alone never count. The reference is the verdict.
6. When the next value depends on the previous one, or when several updates queue inside one event handler. The argument is the latest queued value — the most recent state known to React — not the snapshot captured by the current render.
7. For the DoneTasks component, the fix is to delete the state entirely: a filtered list is derived data, and storing it produces a second, aging copy that duplicates and drifts from `tasks`.

```tsx
// src/components/DoneTasks.tsx (fixed)
import type { Task } from "../types";

export function DoneTasks({ tasks }: { tasks: Task[] }) {
  const done = tasks.filter(t => t.done);
  return (
    <ul>
      {done.map(t => (
        <li key={t.id}>{t.title}</li>
      ))}
    </ul>
  );
}
```

The Refresh button disappeared with the state: derived data refreshes itself, by definition. (The broken version also grew by duplication — every click appended the matches again — which is what second copies do.)

For the DraftQueue, both spreads read the same `titles` snapshot, so the second call wins and only "Draft B" appears. Functional updaters queue both:

```tsx
// src/components/DraftQueue.tsx (fixed, handler only)
function queueDrafts() {
  setTitles(t => [...t, "Draft A"]);
  setTitles(t => [...t, "Draft B"]);
}
```

The list keys (`key={i}`) survive here only because a draft list is append-only and never reorders; the moment drafts can be removed or sorted, those keys must become stable ids.

## Drill Set 3: Lists, Keys, Effects (Chapters 7–8)

**Short answer**

1. What does React's diff use to match old rows with new rows, and why is position alone not enough?
2. Why is the array index a crime as a key for a mutable list, and when is it actually tolerable?
3. `tasks.sort(byPriority)` on state is wrong twice over. Which two ways?
4. State the dependency-array contract in one sentence.
5. What pairs with every effect setup? Give the three most common pairs.
6. Why does a Status union beat `isLoading` and `isError` booleans?

**Code-fix exercises**

Fix the list that deletes rows into confusion:

```tsx
// src/components/TaskList.tsx (broken)
import type { Task } from "../types";

export function TaskList({ tasks, onToggle }: { tasks: Task[]; onToggle: (id: string) => void }) {
  return (
    <ul>
      {tasks.map((t, i) => (
        <li key={i}>
          <input type="checkbox" checked={t.done} onChange={() => onToggle(t.id)} />
          {t.title}
        </li>
      ))}
    </ul>
  );
}
```

Fix the sorting helper that mutates state's array:

```tsx
// src/components/PriorityOrder.tsx (broken)
import type { Task } from "../types";

export function priorityOrder(tasks: Task[]): Task[] {
  const sorted = tasks;
  sorted.sort(
    (a, b) => Number(b.priority === "high") - Number(a.priority === "high"),
  );
  return sorted;
}
```

**Worked Answers**

1. The diff matches rows by key. Position alone cannot express insertion, deletion or reordering: after a shift, the same position holds a different item, so React would patch the wrong rows and any per-row state would hop with them.
2. The index names a position, not an item; when rows are deleted, inserted or reordered, every following row is renamed in the diff, and React's reuse decisions — and row state — attach to the wrong data. It is tolerable only for lists that never reorder, never delete, and never insert in the middle; even then an id costs nothing.
3. First, `sort` mutates in place, so the state array's reference never changes and React's verdict is "nothing happened" — no re-render. Second, even if it did re-render, you have rearranged data you do not own: the original order in state is gone, and every other reader of `tasks` now sees your sort.
4. The dependency array must list every reactive value the effect reads; React re-runs the effect when any listed value changes, and an omitted value is a lie that freezes stale data inside a fresh-looking effect.
5. Cleanup. The common pairs: fetch and `abort()` via an `AbortController`; `addEventListener` and `removeEventListener` with the same function reference; `setInterval` or `setTimeout` and their `clear` counterparts.
6. Two booleans encode combinations that cannot be drawn (`isLoading && isError`) and have no room for "nothing asked yet". A Status union — `"idle" | "loading" | "success" | "error"` — makes exactly four legal states, forces the render switch to handle each one, and lets TypeScript catch a forgotten branch.

For the TaskList: keys come from the data, and the row needs no index at all:

```tsx
// src/components/TaskList.tsx (fixed)
import type { Task } from "../types";

export function TaskList({ tasks, onToggle }: { tasks: Task[]; onToggle: (id: string) => void }) {
  return (
    <ul>
      {tasks.map(t => (
        <li key={t.id}>
          <input type="checkbox" checked={t.done} onChange={() => onToggle(t.id)} />
          {t.title}
        </li>
      ))}
    </ul>
  );
}
```

For priorityOrder: build a new array instead of bending the old one:

```tsx
// src/components/PriorityOrder.tsx (fixed)
import type { Task } from "../types";

export function priorityOrder(tasks: Task[]): Task[] {
  return tasks.toSorted(
    (a, b) => Number(b.priority === "high") - Number(a.priority === "high"),
  );
}
```

`toSorted` (available in Node 22 and modern browsers) returns a fresh array and leaves `tasks` untouched. On older runtimes, `tasks.slice().sort(byPriority)` is the same idea spelled differently: the slice builds a new array, so the sort mutates only the copy.

## Drill Set 4: The Data Machine (Chapters 9–10)

**Short answer**

1. What problem does `AbortController` solve, and what does calling `abort()` actually do to a fetch?
2. Explain the latest-wins guard in your own words.
3. What makes a custom hook the right extraction for fetching, and what should it return?
4. State the two rules of hooks and the reason each exists.
5. Why must data from localStorage be validated on read, and what does "validate" mean here?
6. Once fetching moves into a custom hook, where does loading state live and in what shape?

**Code-fix exercises**

Give this effect the contract it is missing:

```tsx
// src/hooks/useStockCheck.ts (broken)
import { useEffect, useState } from "react";

export function useStockCheck(productId: string) {
  const [inStock, setInStock] = useState<boolean | null>(null);

  useEffect(() => {
    fetch(`/api/stock/${productId}`)
      .then(res => res.json())
      .then(data => setInStock(data.inStock));
  }, [productId]);

  return inStock;
}
```

Make this localStorage reader stop trusting the world:

```tsx
// src/hooks/useStoredTasks.ts (broken)
import type { Task } from "../types";

export function readStoredTasks(): Task[] {
  return JSON.parse(localStorage.getItem("tasks") ?? "[]");
}
```

**Worked Answers**

1. It solves the racing, rotting fetch: when an effect's interest ends (the query changed, the component unmounted), the request should stop instead of landing later. `abort()` cancels the underlying request, and the fetch promise rejects with an `AbortError` — which your catch must recognize as silence, not failure.
2. Before a response is allowed to touch state, check that the effect run that issued it is still the current one — through the aborted signal or a run-scoped flag. Anything stale is dropped, so the screen never answers yesterday's question, no matter how the network orders its deliveries.
3. Right extraction: two or more components share the same choreography — fetch, abort, status, maybe caching rules — and differ only in the URL. The hook hides the choreography and returns the result plus a Status union (`"idle" | "loading" | "success" | "error"`), so components render branches instead of running plumbing.
4. Call hooks only at the top level of a component or another hook, and only in React functions. Reason one: React registers hooks by call order, so a conditional or loop would reorder the register and scramble which value belongs to which hook. Reason two: hooks attach to a component's render; outside one, there is nothing to attach to.
5. localStorage is strings written by anyone — including last year's schema version of your own app. Validate means: parse inside `try`/`catch`, confirm the value is an array whose members carry the expected shape (`id`, `title`, `done`, `priority`), and fall back to a sane default when anything fails, treating bad data as "no data".
6. In the hook, beside the data, as a Status union. Components receive `{ status, results }` and render one branch per status; no component ever holds a boolean that claims to know how a fetch is going.

For useStockCheck: no cleanup, no abort, no latest-wins guard, and an error path that leaves the user hanging forever:

```tsx
// src/hooks/useStockCheck.ts (fixed)
import { useEffect, useState } from "react";

export function useStockCheck(productId: string) {
  const [inStock, setInStock] = useState<boolean | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setInStock(null);
    fetch(`/api/stock/${productId}`, { signal: controller.signal })
      .then(res => res.json())
      .then(data => {
        if (controller.signal.aborted) return;
        setInStock(data.inStock);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setInStock(null);
      });
    return () => controller.abort();
  }, [productId]);

  return inStock;
}
```

The `setInStock(null)` at the top of the effect is a small honesty upgrade too: while a new product's check runs, the old answer does not impersonate the new one.

For readStoredTasks: parse defensively, check the shape, fall back:

```tsx
// src/hooks/useStoredTasks.ts (fixed)
import type { Task } from "../types";

function isTask(value: unknown): value is Task {
  if (typeof value !== "object" || value === null) return false;
  const t = value as Record<string, unknown>;
  return (
    typeof t.id === "string" &&
    typeof t.title === "string" &&
    typeof t.done === "boolean" &&
    (t.priority === "high" || t.priority === "normal")
  );
}

export function readStoredTasks(): Task[] {
  try {
    const raw = JSON.parse(localStorage.getItem("tasks") ?? "[]");
    return Array.isArray(raw) && raw.every(isTask) ? raw : [];
  } catch {
    return [];
  }
}
```

The `isTask` guard does double duty: it rejects corrupt data at runtime and teaches TypeScript what the parsed value is, so no type assertion pretends the file is trustworthy.
