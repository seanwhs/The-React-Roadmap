# Lab 3 · TaskTracker v1, For Real This Time

Companion to Chapters 4–6 — *Components & Props*, *Under the Hood: Render, Diff, Commit*, and *State & Events*. Those chapters built TaskTracker piece by piece; this lab builds the whole thing in one sitting, from typed sample data to a working app: `TaskItem`, `TaskList`, `AddTaskForm`, and the owner `App` with state, filters, and a counter. You will also stage the classic stale-state bug — two setter calls, one increment — watch it lie, and fix it with the functional updater. Nothing elided, every click provable.

## The Target

A running TaskTracker at `http://localhost:5173` that does all of this:

- Renders the four seeded tasks as rows: checkbox, title, a `high` badge on t-2 and t-3, strike-through on done rows.
- Typing a title and submitting adds a row and clears the input; submitting only spaces adds nothing.
- Clicking a checkbox toggles that task; the `X of 4 done` counter updates on every toggle.
- The `all` / `open` / `done` filter buttons show the right subset, the active button is visibly pressed, and an empty filter result explains itself.
- The staged audit button shows `1` per click when broken, exactly `2` per click after the functional-updater fix.

## The Concept

**What** changes in this lab? Three roles get separated. **Components** (TaskItem, TaskList, AddTaskForm) are functions from props to JSX — appearance plus reporting. **State** lives in the owner (`App`): values that survive between renders and change the UI. **Events** carry intent upward through callback props: the child reports, the owner decides. Why does state live in `App` and not in the rows? Because two siblings need the same truth (the filter shapes the list; the counter needs all tasks), and one cause must have one effect — duplicated state is two truths fighting to be born. The truth moves to the closest common ancestor: *lifting*.

**Why** treat state as immutable — new arrays via spread, new objects via `{ ...t, done: !t.done }`? Because **the reference is the verdict**: React compares state between renders with `Object.is`. Mutate in place and the reference is unchanged, so the diff sees "nothing changed" and the screen lies. New array, new object, new reference: the verdict changes.

**When** is a new value computed from an old one — and what is the rule? Then the setter must take the **functional updater** (`setClicks((c) => c + 1)`), because setter calls read the render's snapshot, and two calls in one handler would both read the same stale photograph. The input is controlled: its displayed value *is* the state, and every keystroke reports back through `onChange` — one whole contract, in both directions.

## Time & Prerequisites

**Time:** 40–45 minutes, including the staged bug and its fix.

**Prerequisites:** Lab 1 (the `tasktracker` project runs) and Lab 2 (braces feel native). Chapters 4–6 read; this lab reproduces and extends their code, so keeping the chapters open is fair play.

## The Work

1. **Explain — three jobs, three files, one owner.** The next steps build the data, two presentational components, one form, and the owner. Read each file's opening comment as you type it: the comments say *why*, and the why is what you will be asked to teach.

2. **Build — the typed sample data.** Create `src/data/tasks.ts`, complete:

   ```ts
   // src/data/tasks.ts — sample data for the TaskTracker project.
   // Typed, seeded, stable IDs: the list's identity comes from data, not position.
   export type Task = {
     id: string;
     title: string;
     done: boolean;
     priority: "high" | "normal";
   };

   export const initialTasks: Task[] = [
     { id: "t-1", title: "Read Chapter 1", done: true, priority: "normal" },
     { id: "t-2", title: "Set up the workbench", done: true, priority: "high" },
     { id: "t-3", title: "Build TaskItem and TaskList", done: false, priority: "high" },
     { id: "t-4", title: "Explain props to a rubber duck", done: false, priority: "normal" },
   ];
   ```

   **Question (answer in the key):** the union `"high" | "normal"` rejects `priority: "urgent"` at build time — why is that worth the ceremony on a four-item demo list?

3. **Build — the row.** Create `src/components/TaskItem.tsx`, complete. The checkbox is *controlled*: `checked` comes from the task, changes report upward:

   ```tsx
   // src/components/TaskItem.tsx — appearance + reporting only.
   // The row never decides; it shows task and reports toggle requests.
   import type { Task } from "../data/tasks";

   export default function TaskItem({
     task,
     onToggle,
   }: {
     task: Task;
     onToggle: (id: string) => void;
   }) {
     return (
       <li className={task.done ? "task done" : "task"}>
         <input
           type="checkbox"
           checked={task.done}
           onChange={() => onToggle(task.id)}
         />
         <span className="title">{task.title}</span>
         {task.priority === "high" && <strong className="badge">high</strong>}
       </li>
     );
   }
   ```

4. **Build — the list.** Create `src/components/TaskList.tsx`, complete, with an empty state that answers the user's question:

   ```tsx
   // src/components/TaskList.tsx — maps data to rows; the key is the diff's
   // name tag, taken from stable data IDs (never the array index).
   import type { Task } from "../data/tasks";
   import TaskItem from "./TaskItem";

   export default function TaskList({
     tasks,
     onToggle,
   }: {
     tasks: Task[];
     onToggle: (id: string) => void;
   }) {
     if (tasks.length === 0) {
       return <p className="empty">Nothing here yet — add your first task.</p>;
     }
     return (
       <ul>
         {tasks.map((task) => (
           <TaskItem key={task.id} task={task} onToggle={onToggle} />
         ))}
       </ul>
     );
   }
   ```

5. **Build — the controlled form.** Create `src/components/AddTaskForm.tsx`, complete. One loop, two directions: keystroke → `setDraft` → re-render → input displays the new state:

   ```tsx
   // src/components/AddTaskForm.tsx — a controlled input: one truth, both ways.
   import { useState } from "react";

   export default function AddTaskForm({ onAdd }: { onAdd: (title: string) => void }) {
     const [draft, setDraft] = useState("");

     const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
       e.preventDefault();               // stop the browser's full-page reload
       const title = draft.trim();
       if (!title) return;               // refuse empty and whitespace-only titles
       onAdd(title);                     // report up — the owner decides
       setDraft("");                     // clear the local draft
     };

     return (
       <form onSubmit={handleSubmit}>
         <label htmlFor="new-task">New task</label>
         <input
           id="new-task"
           value={draft}                                  // the screen shows the state
           onChange={(e) => setDraft(e.target.value)}      // state follows the keystrokes
         />
         <button type="submit">Add task</button>
       </form>
     );
   }
   ```

   **Question (answer in the key):** why does the submit handler call `e.preventDefault()` first — and what would the page do without it?

6. **Build — the owner.** Replace `src/App.tsx` with this complete file. It reproduces Chapter 6's assembly faithfully — note the two update handlers build *new* arrays from the current snapshot:

   ```tsx
   // src/App.tsx — the owner: state lives here, decisions are made here.
   import { useState } from "react";
   import { initialTasks, type Task } from "./data/tasks";
   import TaskList from "./components/TaskList";
   import AddTaskForm from "./components/AddTaskForm";

   function App() {
     const [tasks, setTasks] = useState<Task[]>(initialTasks);
     const [filter, setFilter] = useState<"all" | "open" | "done">("all");

     const addTask = (title: string) => {
       const task: Task = {
         id: `t-${crypto.randomUUID().slice(0, 8)}`,   // stable, unique ID
         title,
         done: false,
         priority: "normal",
       };
       setTasks([...tasks, task]);                     // NEW array, not a push
     };

     const toggleTask = (id: string) => {
       setTasks(tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
     };

     // Derived data: computed during render from one source of truth.
     const visible =
       filter === "all" ? tasks
       : filter === "open" ? tasks.filter((t) => !t.done)
       : tasks.filter((t) => t.done);
     const doneCount = tasks.filter((t) => t.done).length;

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
         <p>{doneCount} of {tasks.length} done</p>
       </main>
     );
   }

   export default App;
   ```

7. **Build — small honest styles.** Replace `src/index.css` with this complete file (plain CSS — Tailwind arrives in Chapter 15):

   ```css
   /* src/index.css — TaskTracker v1: small, honest, framework-free */
   :root {
     font-family: system-ui, sans-serif;
     color: #1f2933;
   }

   body {
     margin: 0;
     background: #f4f5f7;
   }

   .app {
     max-width: 32rem;
     margin: 0 auto;
     padding: 2rem 1rem;
   }

   .filters {
     display: flex;
     gap: 0.5rem;
     margin: 1rem 0;
   }

   .filters button[aria-pressed="true"] {
     background: #1f2933;
     color: #f4f5f7;
   }

   .task {
     display: flex;
     gap: 0.5rem;
     align-items: baseline;
     padding: 0.25rem 0;
   }

   .task.done .title {
     text-decoration: line-through;
     color: #6b7280;
   }

   .badge {
     font-size: 0.7rem;
     background: #fee2e2;
     color: #b91c1c;
     border-radius: 9999px;
     padding: 0.1rem 0.5rem;
   }

   .empty {
     color: #6b7280;
     font-style: italic;
   }

   .error {
     color: #b91c1c;
   }
   ```

8. **See — prove every behavior.** With `npm run dev` running: toggle t-2 (strike-through appears, counter says `1 of 4 done`); add `Walk the dog` (a fifth row appears, the input clears); click `done` (only the two done tasks remain, the button looks pressed); submit `   ` (three spaces) — nothing is added, because `trim` refused it. Complete every task once to see the `done` filter's empty message.

9. **Break — the stale state bug, staged.** Create `src/components/AuditButton.tsx`, complete, and mount it just above the closing `</main>` in `App.tsx` (with the matching import at the top). It counts toggles *this session* and must add two per click:

   ```tsx
   // src/components/AuditButton.tsx — EDUCATION ONLY: the stale state bug.
   import { useState } from "react";

   export default function AuditButton() {
     const [clicks, setClicks] = useState(0);

     const handleClick = () => {
       setClicks(clicks + 1);   // reads the value from THIS render
       setClicks(clicks + 1);   // reads the SAME value — the snapshot is stale
       console.log("clicked: handler saw", clicks);
     };

     return (
       <section>
         <button onClick={handleClick}>toggle audit</button>
         <p>Toggles this session: {clicks}</p>
       </section>
     );
   }
   ```

   Click once. Expected evidence — screen and console:

   ```text
   Toggles this session: 1

   clicked: handler saw 0
   ```

   Two setter calls, one increment. Click again: the screen shows `2`, never `4`. **Why:** setters do not mutate a variable; they *schedule* a re-render with a new value. Both calls read the same `clicks` from the same render — the second call's argument was computed before any re-render happened. The value is a photograph of the past.

10. **Fix — the functional updater, everywhere the rule applies.** The fix passes a function that receives the *latest* state at execution time:

    ```tsx
    const handleClick = () => {
      setClicks((c) => c + 1);   // each call gets the freshest value
      setClicks((c) => c + 1);   // chains correctly: 0 → 1 → 2
    };
    ```

    Click once: the screen shows `2`. Now apply the same house rule to the owner — the new tasks array is always computed from the previous one:

    ```tsx
    const addTask = (title: string) => {
      const task: Task = {
        id: `t-${crypto.randomUUID().slice(0, 8)}`,
        title,
        done: false,
        priority: "normal",
      };
      // Computed from the LATEST tasks, even if several updates land in one event.
      setTasks((prev) => [...prev, task]);
    };

    const toggleTask = (id: string) => {
      setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
    };
    ```

    Re-verify every behavior from step 8 — nothing changes visually, and that is the point: the functional updater is never wrong. **House rule, stated out loud:** whenever the new state depends on the old state, use the functional updater.

11. **Teach — two laws, two sentences each.** To the duck: (1) the immutability law — why `tasks.push(task)` would leave the screen unchanged while the data is silently wrong; (2) the controlled-input contract — why `value` without `onChange` freezes the field. The second is the debugging challenge; attempt it cold before the key.

## Checklist

- [ ] The four seeded tasks render with badges on t-2 and t-3, and done rows strike through.
- [ ] Adding `Walk the dog` appends a row, clears the input, and bumps the counter; submitting only spaces adds nothing.
- [ ] Toggling updates the counter on every click; the filters show correct subsets with the pressed state visible.
- [ ] The `done` view explains an empty result instead of showing a blank area.
- [ ] The staged AuditButton showed `1` per click broken and `2` per click after the fix.
- [ ] `addTask` and `toggleTask` use functional updaters, and you can say the house rule from memory.
- [ ] Every row's key is the task's stable ID, and no state array is ever mutated in place.

## Debugging Challenge

A teammate's new form is *frozen*: you can focus the input, but no character you type appears, and the console shows this warning on every keystroke:

```text
Warning: You provided a `value` prop to a form field without an `onChange`
handler. This will render a read-only field. If the field should be mutable
use `defaultValue`. Otherwise, set either `onChange` or `readOnly`.
```

Here is the complete component:

```tsx
// src/components/FrozenForm.tsx — reported: typing does nothing
import { useState } from "react";

export default function FrozenForm() {
  const [title, setTitle] = useState("");

  return (
    <form onSubmit={(e) => e.preventDefault()}>
      <input value={title} />
      <button type="submit">Add</button>
    </form>
  );
}
```

Diagnose before reading the key: **which half of the controlled-input contract is missing, what does React actually do with each keystroke here, and what are the two possible fixes — which one is right for a form whose value must feed the submit handler, and why?**

## Stretch Goals

- **The priority toggle:** add an `onDemote(id)` callback and a small button on high-priority rows; the owner demotes the task to `"normal"`, and the badge disappears on the next render. The child reports, the owner decides.
- **The completion time capsule:** store `completedAt: number | null` on each task, set inside `toggleTask`'s updater when a task flips to done (cleared when flipped back), shown as a `localeTimeString` next to done rows.
- **The reorder reflex:** add a `sort A–Z` button using `[...tasks].sort((a, b) => a.title.localeCompare(b.title))` — and say in one sentence why the spread copy is mandatory before the sort (Chapter 7 dissects it fully).

## Self-Assessment

Core skill of this lab: **state, events, and the controlled contract — owning one truth and updating it honestly.**

| Score | What it sounds like |
| --- | --- |
| 1 | The app works, but I pattern-copied the handlers and could not say why the arrays are new. |
| 2 | I can explain props down / intent up, and why `value` needs `onChange` on a controlled input. |
| 3 | I can narrate the reference-is-the-verdict rule and the immutable-update shapes with the book open. |
| 4 | I predicted the stale-state symptom before clicking, diagnosed it from evidence, and applied the functional-updater rule unaided. |
| 5 | I could rebuild the whole app from an empty folder, cold, and teach both laws with the push and frozen-input crimes as examples. |

## Answer Key

### The Debugging Challenge, diagnosed

**Which half is missing.** The controlled-input contract has two halves: the screen shows the state (`value={title}`) and state follows the keystrokes (`onChange`). This component has only the first half. React treats the field as read-only *by contract*: on every keystroke the DOM's own value changes, React re-renders, and the re-render sets the input back to the state — which is still `""`. The keystroke is erased before you can see it. The warning names the crime and offers two legitimate exits.

**Fix one — controlled (the right fix for this form).** The submit handler needs the current title, and the title is state, so complete the contract in both directions:

```tsx
// src/components/FrozenForm.tsx — fixed: the contract completed
import { useState } from "react";

export default function FrozenForm() {
  const [title, setTitle] = useState("");

  return (
    <form onSubmit={(e) => e.preventDefault()}>
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <button type="submit">Add</button>
    </form>
  );
}
```

Keystroke → `setTitle` → re-render → the input displays the new state — the loop AddTaskForm runs in step 5.

**Fix two — uncontrolled (legitimate, but wrong here).** `<input defaultValue="" />` hands the memory to the DOM and React stops enforcing it. That is a real tool (Chapter 14 uses it for file inputs), but this form must *read* the value on submit; uncontrolled would require a ref — more machinery, less guarantee. When the value feeds state or logic, keep it controlled.

### Step Questions, answered

**Step 2 — why type the priority union on a four-item demo list?** Because a typo's cost is paid at different times. With the union, `priority: "urgent"` fails at build time with a message pointing at the line. Without it, the string flows through, the badge conditional silently never matches, and the bug surfaces days later as a missing badge on someone else's machine. The ceremony is small; the error class it deletes (silently wrong data) is the worst kind. Production-grade from day one means exactly this trade.

**Step 5 — why `preventDefault()` first?** A submitted `<form>` triggers the browser's native behavior: serialize and navigate — a full-page reload that destroys the JavaScript app in the process. `e.preventDefault()` cancels the navigation so the handler's own logic (validate, report upward, clear the draft) runs instead. Without it: the page flashes, reloads, and your state is gone — the classic "my form resets itself" report.

**Step 9 — why exactly one increment?** Each `setClicks(clicks + 1)` computes its argument *now*, from the `clicks` bound in *this* render (`0`). The first call schedules a re-render with `1`; the second schedules another with `1` — the same computed number, because no re-render happened between the two lines. React applies both queued updates, but they agree: the state lands at `1`. The console line (`handler saw 0`) is the deeper evidence: the handler's scope is the render it was born in, and that scope never updated mid-handler.

**Step 10 — why is the functional updater "never wrong"?** It makes no freshness assumption: `setClicks((c) => c + 1)` asks React for the latest value at execution time — one update per handler, several batched in one event, or inside a retry React performs. The snapshot form is correct only while the new value is genuinely independent of the old — an assumption that silently breaks the moment someone adds a second setter call or an async callback. The functional form costs nothing and deletes the bug class.

### The full corrected App.tsx

The reference version with the house rule applied everywhere the new state depends on the old:

```tsx
// src/App.tsx — TaskTracker v1, corrected: functional updaters throughout.
import { useState } from "react";
import { initialTasks, type Task } from "./data/tasks";
import TaskList from "./components/TaskList";
import AddTaskForm from "./components/AddTaskForm";

function App() {
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [filter, setFilter] = useState<"all" | "open" | "done">("all");

  const addTask = (title: string) => {
    const task: Task = {
      id: `t-${crypto.randomUUID().slice(0, 8)}`,
      title,
      done: false,
      priority: "normal",
    };
    // New state depends on old state → functional updater, per the house rule.
    setTasks((prev) => [...prev, task]);
  };

  const toggleTask = (id: string) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  };

  // Derived data: computed during render, never stored as state.
  const visible =
    filter === "all" ? tasks
    : filter === "open" ? tasks.filter((t) => !t.done)
    : tasks.filter((t) => t.done);
  const doneCount = tasks.filter((t) => t.done).length;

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
      <p>{doneCount} of {tasks.length} done</p>
    </main>
  );
}

export default App;
```

With `AuditButton` fixed as in step 10, and `TaskItem`, `TaskList`, `AddTaskForm`, and `src/index.css` exactly as built in the Work. Every click is now provable — and the proof is the habit this book is teaching.
