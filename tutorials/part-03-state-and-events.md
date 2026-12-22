Status: Completed [Parts 0-2] | Active: [Part 3] | Next: [Part 4]

# Part 3 · State and Events: Making TaskTracker Interactive

Series nav: [Part 0](part-00-introduction.md) · [Part 1](part-01-workbench-setup.md) · [Part 2](part-02-first-component.md) · [Part 3](part-03-state-and-events.md) · [Part 4](part-04-lists-keys-and-effects.md) · [Part 5](part-05-custom-hooks.md)

> [!NOTE]
> **Where we are:** Part 2 gave TaskTracker a body: typed data, pure components, four rows on screen. What it cannot do is remember — add a task, flip a checkbox, hide what is done. This part installs the memory with `useState` and the reflexes that drive it with event handlers, then stages the most famous beginner bug in React on purpose: the stale-state trap. By the end, TaskTracker v1 is real, and every click is provable.

## The Target

A fully interactive TaskTracker: a form that adds tasks (rejecting blank or over-long titles), checkboxes that toggle tasks, filter buttons (`all` / `open` / `done`) that slice the list, and a live counter — `2 of 5 done`. New files: `src/components/AddTaskForm.tsx` and a scratch `src/components/StreakButton.tsx` used only for the Break It, Fix It exercise; rewritten `src/components/TaskItem.tsx`, `src/components/TaskList.tsx`, and `src/App.tsx`.

## The Concept

**State** is the set of values a component owns that can change over time — and that React re-renders the screen to reflect. Why does it exist? Part 2's components were functions called once; local variables die between calls. State is the value that *survives* between calls, held by React so every render computes from the latest truth. The analogy, reused every time state appears in this series: **state is the ledger** — React holds the official book of record, and the screen is only a printout of it. You never scribble on the printout; you ask the clerk (a state setter) to update the ledger, and the next printout is fresh.

The hook that holds the ledger is `useState`. Its shape is a pair returned from one call:

```tsx
const [tasks, setTasks] = useState<Task[]>(initialTasks);
```

Call it once per piece of state, at the top level of the component. The value survives re-renders; the setter is the only legitimate way to change it; calling the setter *schedules* a re-render. When the new value depends on the old one, pass a **functional updater** — `setTasks((current) => nextValue)` — which receives the freshest state at execution time. That last sentence is the antidote to this part's staged bug; hold the thought.

**Events** are JSX attributes whose values are functions. Three house rules: pass a *reference* (`onClick={handleClick}`), never a call (`onClick={handleClick()}` would fire during render); wrap arguments in an arrow (`onClick={() => onToggle(task.id)}`); and let the DOM event parameter be typed for you (`FormEvent`, `ChangeEvent`). Rule one explains the classic "my button fired on page load" mystery — the autopsy is always a call instead of a reference.

**Controlled inputs** complete the contract for forms. A text input has its own memory (the DOM's); React's answer is to *own* that memory explicitly: the input's `value` comes from state, and every keystroke reports back through `onChange`. Keystroke, setter, re-render, display — the loop runs dozens of times per word, and the input's displayed value and the state are always the same thing.

## The Implementation

### File 1: The form with a controlled input

```tsx
// src/components/AddTaskForm.tsx — a controlled input: state is the one truth
import { useState } from "react";
import type { FormEvent } from "react";
import { logger } from "../lib/log";

export interface AddTaskFormProps {
  onAdd: (title: string) => void;
}

const MAX_TITLE_LENGTH = 120;

export default function AddTaskForm({ onAdd }: AddTaskFormProps) {
  const [draft, setDraft] = useState("");

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); // stop the browser's full-page form submission
    const title = draft.trim();
    if (!title) {
      logger.warn("Rejected blank task title");
      return;
    }
    if (title.length > MAX_TITLE_LENGTH) {
      logger.warn("Rejected over-long title", { length: title.length, max: MAX_TITLE_LENGTH });
      return;
    }
    onAdd(title); // report up — the owner decides how to store it
    setDraft(""); // clear the local draft; the input empties via re-render
  };

  return (
    <form className="add-form" onSubmit={handleSubmit}>
      <input
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        aria-label="New task title"
        maxLength={140}
      />
      <button type="submit">Add task</button>
    </form>
  );
}
```

Validation runs twice by design: `maxLength` stops absurd typing *at the keyboard*, while the trim-and-refuse check catches whitespace-only input at submit — defense in depth, and the warning lands in the log either way.

### File 2: TaskItem and TaskList, now reporting upward

```tsx
// src/components/TaskItem.tsx — same row as Part 2, plus one change: the checkbox reports up
import type { Task } from "../data/tasks";

export interface TaskItemProps {
  task: Task;
  onToggle: (id: string) => void;
}

export default function TaskItem({ task, onToggle }: TaskItemProps) {
  return (
    <li className={task.done ? "task task-done" : "task"}>
      <label>
        <input
          type="checkbox"
          checked={task.done}
          onChange={() => onToggle(task.id)} // report the ID up; the owner decides
        />
        <span className="task-title">{task.title}</span>
      </label>
      <span className={`task-priority priority-${task.priority}`}>{task.priority}</span>
    </li>
  );
}
```

```tsx
// src/components/TaskList.tsx — unchanged shape; now forwards the onToggle callback down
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

### File 3: App, the owner with a ledger

```tsx
// src/App.tsx — state lives here, decisions are made here, children only report
import { useState } from "react";
import { initialTasks, type Task } from "./data/tasks";
import { logger } from "./lib/log";
import AddTaskForm from "./components/AddTaskForm";
import TaskList from "./components/TaskList";

type Filter = "all" | "open" | "done";

export default function App() {
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [filter, setFilter] = useState<Filter>("all");

  const addTask = (title: string) => {
    const task: Task = {
      id: `t-${crypto.randomUUID().slice(0, 8)}`, // unique, stable identity
      title,
      done: false,
      priority: "normal",
    };
    logger.info("Task added", { id: task.id, title });
    setTasks((current) => [...current, task]); // NEW array — never a push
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

Add one CSS rule to `src/index.css` for the new controls: `.filters { display: flex; gap: 0.5rem; margin: 0.75rem 0; }` and `.add-form { display: flex; gap: 0.5rem; }`.

The rule that makes this all work is **immutability**: `addTask` builds a new array with spread syntax; `toggleTask` maps to a new array with a new object for the changed row. Neither touches the old data. Why? Because React compares state between renders *by reference* — **the reference is the verdict**. Mutate in place and the reference is unchanged, so the diff sees "nothing changed" and the screen lies. New array, new object, new reference: the verdict changes and the printout is fresh.

## The Verification

```bash
npm run dev
```

Click through this script and confirm each observation:

1. Type `Buy milk`, press Enter — a new row appears, open, `normal`; the counter holds at `3 of 5 done`.
2. Click the new task's checkbox — the row strikes through; the counter becomes `4 of 6 done`.
3. Press Enter with an empty input — nothing is added; the console shows `[warn] Rejected blank task title`.
4. Click the `done` filter — only finished tasks remain; `aria-pressed` is true on the active button.
5. Type `Buy milk` again and add it — both tasks exist, because their IDs differ.

Console during the session:

```text
[09:41:02.114] [info] App rendered { taskCount: 4 }
[09:55:40.201] [info] Task added { id: 't-3f9a2b1c', title: 'Buy milk' }
[09:55:52.884] [debug] Toggle requested { id: 't-3f9a2b1c' }
[09:56:15.730] [warn] Rejected blank task title
```

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Button fires while the page loads | Handler called instead of referenced | `onClick={handleClick}` not `onClick={handleClick()}` |
| Nothing appears when adding | Mutation instead of new array | `setTasks((c) => [...c, task])`, never `c.push(task)` |
| Checkbox does not strike through | Missing `onChange` wiring | Confirm `onToggle(task.id)` in TaskItem |
| Form reloads the whole page | `preventDefault` missing | First line of `handleSubmit` |
| Type error on `FormEvent` | Wrong import | `import type { FormEvent } from "react"` |

## Break It, Fix It: The Stale State Trap

Create this scratch component and mount it inside `App`'s `<main>`:

```tsx
// src/components/StreakButton.tsx — scratch file for the Break It, Fix It; delete it after
import { useState } from "react";
import { logger } from "../lib/log";

export default function StreakButton() {
  const [clicks, setClicks] = useState(0);

  const handleClick = () => {
    setClicks(clicks + 1); // reads the value from THIS render
    setClicks(clicks + 1); // same value again — reads the same stale snapshot
    logger.info("Handler finished", { clicksInThisRender: clicks });
  };

  return (
    <button type="button" onClick={handleClick}>
      Streak: {clicks}
    </button>
  );
}
```

Click it once. Expected: the streak shows **1**, not 2, and the console reports:

```text
[10:02:11.502] [info] Handler finished { clicksInThisRender: 0 }
```

The diagnosis: setters do not mutate a variable; they *schedule* re-renders. Both calls read the same `clicks` from the same render — the second argument was computed before any re-render happened. The value is stale, a photograph of the past. The fix is the functional updater:

```tsx
const handleClick = () => {
  setClicks((c) => c + 1); // each call receives the freshest value
  setClicks((c) => c + 1); // chains correctly: 0 -> 1 -> 2
};
```

Now one click shows **2**. House rule, effective for the rest of the series: **whenever the new state depends on the old state, use the functional updater** — it is never wrong. Delete `StreakButton.tsx` and its usage afterward.

## Deep Dive and Reference

The core trade-off is where state lives. You could have moved `draft` into `App` and passed it down — fewer mental models, but every keystroke re-renders the whole tree. The series standard: state lives in the **closest common ancestor** of everything that reads it. The draft is read only by the form, so the form owns it; the task list is read by form, filters, and counter, so `App` owns it. The second trade-off is derived data: `visible` and `doneCount` are *computed* during render rather than stored. Storing a second copy of "done count" would create two truths that drift apart; compute from the ledger instead, every render — it is cheap at this scale and always correct.

| Tool | Use for | Do not use for | Recurs in |
| --- | --- | --- | --- |
| `useState` | Values that change and must re-render | Values aiding a calculation only (that is `useRef`, later) | Parts 4, 5 |
| Functional updater | New state computed from old state | Independent values (plain setter is fine) | Parts 4, 5 |
| Controlled input | Text fields bound to app logic | File pickers (uncontrolled is legitimate there, later) | Part 7 |
| Derived values | Counts, filtered lists | Data that needs its own identity or effect | Parts 4, 9 |

> [!KEYCONCEPT]
> **Part 3 · Key Concepts**
>
> - State survives between renders; the setter schedules a re-render; nothing else in the component does.
> - Events take function references; wrap arguments in arrows.
> - Controlled inputs bind value and state in both directions — one truth, no DOM memory.
> - State is immutable: new arrays, new objects — the reference is the verdict.
> - New state depends on old state means functional updater: `(c) => c + 1`, always.
> - Derive counts and filtered lists during render; never store a second truth.

## What's Next

The list works, but a browser refresh erases every task — and keys still hold secrets worth learning properly. Part 4 adds stable keys, `localStorage` persistence with validated reads, and the `useEffect` dependency-array contract, [Part 4](part-04-lists-keys-and-effects.md).
