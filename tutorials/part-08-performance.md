Status: Completed [Parts 0-7] | Active: [Part 8] | Next: [Part 9]

[← Part 7: Testing](part-07-testing.md) · [Part 9: Styling & Accessibility →](part-09-styling-and-a11y.md)

# Part 8 · Performance: Measure First, Then Cut

> [!NOTE]
> **Where we are:** Part 7's suite proves TaskTracker *behaves*. Nothing yet proves what it *costs*. React re-renders generously — every state change re-renders the component that owns it and, by default, every child beneath it. For four seed rows that generosity is invisible; for a ledger of a thousand rows it becomes the user's laggy keystrokes. This part builds a stage big enough to see the cost, then spends exactly three optimizations — each one paid for by a measurement, and none by a guess.

## The Contract for This Part

You will build a 1,000-row stress component, read the React DevTools Profiler's flame chart, apply the derived-data-over-echo-state rule, and apply `React.memo`, `useCallback`, and `useMemo` only where the profiler shows commits. The house rules hold here with a twist: **everything verifiable** means before/after commit counts, and **production-grade from day one** means the discipline, not just the APIs — the discipline of *not* optimizing until a profile asks. The numbers you will see were taken on a mid-range laptop; your absolute milliseconds will differ. The ratios will not.

## Step 1 · Build the 1,000-Row Stage

### The Target

A temporary stress component, `src/components/PerfLab.tsx`: one search box, one thousand list rows, and a line of temporary instrumentation that makes re-renders visible in the console. TaskTracker's real list stays untouched; the stage exists to be loud.

### The Concept

**Why** build a fake 1,000-row list when the real app has four tasks? Because at four rows every render is faster than the eye can perceive, and a problem you cannot perceive you cannot measure — you would be optimizing by mood. Cost needs a stage big enough to show up on instruments. **When** do you keep such a stage? While measuring, then take it down; it is a laboratory, not a feature.

The analogy that will recur: a kitchen timer cannot time a photograph's flash — you need a stopwatch. Four rows are the photograph; a thousand rows put the stopwatch in range. The `console.log` is the cheap stopwatch; the Profiler in Step 2 is the precise one.

### The Implementation

```tsx
// src/components/PerfLab.tsx
// The stress stage: 1,000 rows, one search box, and temporary
// instrumentation. The console.log goes away once Step 4 is measured.
import { useState } from "react";
import type { Task } from "../data/tasks";
import { toggleTask } from "../lib/taskLogic";

const ROW_COUNT = 1000;

function makeTasks(count: number): Task[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `perf-${index}`,
    title: `Task number ${index + 1}`,
    done: index % 2 === 0,
    priority: index % 50 === 0 ? "high" : "normal",
  }));
}

function TaskRow({ task, onToggle }: { task: Task; onToggle: (id: string) => void }) {
  console.log(`render row: ${task.id}`); // temporary instrumentation
  return (
    <li>
      <label>
        <input
          type="checkbox"
          checked={task.done}
          onChange={() => onToggle(task.id)}
        />
        <span>{task.title}</span>
      </label>
    </li>
  );
}

export default function PerfLab() {
  const [tasks, setTasks] = useState<Task[]>(makeTasks);
  const [query, setQuery] = useState("");

  // Derived during render, never copied into state — Step 3 explains why.
  const visible = tasks.filter((task) => task.title.includes(query.trim()));

  function handleToggle(id: string) {
    setTasks((current) => toggleTask(current, id));
  }

  return (
    <section>
      <h1>PerfLab</h1>
      <p>
        {visible.length} of {tasks.length} shown
      </p>
      <input
        aria-label="Search tasks"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <ul>
        {visible.map((task) => (
          <TaskRow key={task.id} task={task} onToggle={handleToggle} />
        ))}
      </ul>
    </section>
  );
}
```

```tsx
// src/App.tsx — temporary: the performance stage replaces TaskTracker
// for this part. Restore the Part 7 version when the measurements are done.
import PerfLab from "./components/PerfLab";

export default function App() {
  return <PerfLab />;
}
```

### The Verification

```bash
npm run dev
```

```text
  VITE v7.1.9  ready in 312 ms

  ➜  Local:   http://localhost:5173/
  ➜  Network: use --host to expose
  ➜  press h + enter to show help
```

Open `http://localhost:5173/`, click into the search box, open the browser console, and type slowly — one keystroke at a time. Every title contains the prefix `Task number `, so nothing filters away until the final characters land. Expected console output:

```text
render row: perf-0
render row: perf-1
render row: perf-2
render row: perf-3
render row: perf-4
render row: perf-5
```

That wall repeats to `perf-999`: **one thousand lines per keystroke**. Twelve characters of `Task number ` cost twelve thousand renders. The DevTools console collapses identical repeats with a counter, so you will see a few lines each wearing a badge that says 1,000. Type the rest — `Task number 1000` narrows to 111 rows, then 12, then 2, then 1 — and the per-keystroke count shrinks with the list. The rows never changed; only the parent did. That is the default generosity of React, now with a number on it. Troubleshooting:

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Console stays silent | Old bundle still served | Hard-reload the tab; confirm `App.tsx` renders `PerfLab` |
| Fewer than 1,000 rows | The query box already holds text | Clear the input; count via the `1000 of 1000 shown` line |
| Page freezes for seconds | The 1,000 rows mounted into a cold tab | Wait for the first paint, then start typing |

## Step 2 · Read the Profiler Like a Map

### The Target

A recorded profile of typing in PerfLab, and the ability to name what you are looking at: commits, the flame chart, bar width, bar color, and "did not render."

### The Concept

**What** is the React DevTools Profiler? An instrument that records *commits* — one commit is React taking one snapshot of changed components and updating the DOM. **Why** it beats `console.log`: it answers *how long* and *which components*, per commit, with a chart. **How** to read it: the flame chart draws each rendered component as a bar; width is render duration, color runs from cool blues (fast) to yellows (slow), and gray means the component did not render in that commit at all. The left sidebar lists every commit; click one to see which components it touched.

The analogy: the flame chart is a **seismograph**. Every keystroke is a tremor; the chart tells you which fault line moved, how hard, and — after Step 4 — how much of the mountain did not move at all.

### The Implementation

No code in this step — an operating procedure. Install the **React Developer Tools** browser extension, open PerfLab in the browser, then:

1. Open DevTools and switch to the **Profiler** tab.
2. In the Profiler's settings gear, tick **Record why each component rendered** — the reasons will be printed on the bars.
3. Click the record button (the circle), type five characters into the search box, then toggle one checkbox.
4. Stop recording (the square).

### The Verification

What a good recording shows:

```text
Commits: 6 (one per keystroke, plus one for the toggle)
```

Click the first typing commit. Expected reading:

```text
Flame chart, commit 1:
  App        rendered  ~9.4 ms   (wide bar, yellow near the root)
   PerfLab   rendered  ~9.1 ms
    TaskRow  rendered  ~0.01 ms  × 1000 (a forest of thin slivers)
```

The sidebar's commit summary reports `1002 of 1003 components rendered` — everything except one row that never existed yet. The toggle commit reads the same: 1,002 components for one checkbox flip, because the parent's re-render sweeps all children regardless of whether their own data changed. That sweep is the target. Troubleshooting:

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Profiler tab missing | Extension not installed, or DevTools open on the wrong page | Install React Developer Tools; open it on the app tab |
| Bars say "Did not render" everywhere | You profiled a production build | Profile the dev server (`npm run dev`) |
| Flame chart empty | Recording started after the interaction | Record first, then type |

## Step 3 · Derive, Don't Echo

### The Target

The filtered list computed during render — which PerfLab already does — and the discipline to *keep* it that way, demonstrated by staging the popular wrong version and watching it double the commit count.

### The Concept

The rule: **derived data is computed during render, never copied into state.** The filtered list is arithmetic on the ledger — and the house rule for the ledger's arithmetic is that it is re-added whenever the page is read, never written in as a new entry. A "filtered list" stored in state is a second ledger that must be manually kept in sync; the moment the original changes and the copy does not, they disagree, and your UI reports fiction. The `useEffect` version below also costs a second commit: one for the state that changed, one for the state the effect copied.

The staging: put the echo version in, watch the profiler, then keep the derived line.

### The Implementation

The wrong version — a state that echoes other state:

```tsx
// src/components/PerfLab.tsx — the echo variant, staged for Step 3 only
// visible becomes state, and an effect copies the filter into it.
const [visible, setVisible] = useState<Task[]>(tasks);
useEffect(() => {
  setVisible(tasks.filter((task) => task.title.includes(query.trim())));
}, [tasks, query]);
```

The right version — the two lines PerfLab already ships (and which this step returns to the file):

```tsx
// src/components/PerfLab.tsx — the keeper
// Arithmetic on the ledger, re-added at read time. One line, no sync, no echo.
const visible = tasks.filter((task) => task.title.includes(query.trim()));
```

### The Verification

With the echo version in place, record one keystroke in the Profiler:

```text
Commits: 2 per keystroke
  commit 1: 1002 components  (query state changed)
  commit 2: 1002 components  (visible state changed — the echo)
```

Fourteen characters of search now cost twenty-eight commits. With the derived line restored, back to one. Note what the fix does *not* do: it does not shrink the 1,002 rendered components — that is Step 4's job; it removes the duplicate work. Troubleshooting:

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Still two commits per keystroke | The effect survived the revert | Delete `setVisible` and its `useEffect`; keep the derived line |
| List shows stale rows with the echo version | Effect dependency array missing `query` | This is the rule's point: copies go stale. Derive instead |
| Double renders in `npm run dev` only | StrictMode's deliberate double-render check | Expected in development; production mounts once |

## Step 4 · Memoize Only What the Profiler Flagged

### The Target

The 1,000-row forest stops re-rendering on unrelated keystrokes: one typing commit touches two components instead of 1,002, achieved with `React.memo`, `useCallback`, and `useMemo` — applied in the order the measurements demanded.

### The Concept

`React.memo` wraps a component and turns it into a **doorman**: before re-rendering, it checks each prop's badge against the previous render; if every badge is identical, nobody comes in. The name tags from Part 4 — stable keys — are what make per-row skipping meaningful: React knows *which* row is which, so unchanged rows can be skipped while changed ones update.

But badges must genuinely match, and here the first attempt fails instructively. Add `memo` alone and nothing improves: `handleToggle` is a fresh function identity on every render of PerfLab, so the doorman sees a reprinted badge and waves all 1,000 rows through. `useCallback` prints the handler once for the whole session; `useMemo` stops the filtered array from being recomputed when neither `tasks` nor `query` changed. Each exists because a profile asked — the order is the lesson.

### The Implementation

```tsx
// src/components/PerfLab.tsx — final version
// Three fixes, each paid for by a profile: memo on rows (Step 4's doorman),
// useCallback so the handler's badge never changes, useMemo so the filter
// only reruns when its inputs change. The console.log is gone: the
// instrument did its job.
import { memo, useCallback, useMemo, useState } from "react";
import type { Task } from "../data/tasks";
import { toggleTask } from "../lib/taskLogic";

const ROW_COUNT = 1000;

function makeTasks(count: number): Task[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `perf-${index}`,
    title: `Task number ${index + 1}`,
    done: index % 2 === 0,
    priority: index % 50 === 0 ? "high" : "normal",
  }));
}

const TaskRow = memo(function TaskRow({
  task,
  onToggle,
}: {
  task: Task;
  onToggle: (id: string) => void;
}) {
  return (
    <li>
      <label>
        <input
          type="checkbox"
          checked={task.done}
          onChange={() => onToggle(task.id)}
        />
        <span>{task.title}</span>
      </label>
    </li>
  );
});

export default function PerfLab() {
  const [tasks, setTasks] = useState<Task[]>(makeTasks);
  const [query, setQuery] = useState("");

  const visible = useMemo(
    () => tasks.filter((task) => task.title.includes(query.trim())),
    [tasks, query],
  );

  const handleToggle = useCallback((id: string) => {
    setTasks((current) => toggleTask(current, id));
  }, []);

  return (
    <section>
      <h1>PerfLab</h1>
      <p>
        {visible.length} of {tasks.length} shown
      </p>
      <input
        aria-label="Search tasks"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <ul>
        {visible.map((task) => (
          <TaskRow key={task.id} task={task} onToggle={handleToggle} />
        ))}
      </ul>
    </section>
  );
}
```

Staging note: apply `memo` alone first, record a keystroke, and watch the profiler report the same 1,002 components — that is the reprinted badge, caught on film. Then add `useCallback` (and `useMemo`), record again, and the forest is gone.

### The Verification

Record typing and toggling in the final version, and compare against Step 1:

```text
Flame chart, typing commit (final):
  App        rendered  ~0.7 ms
   PerfLab   rendered  ~0.6 ms
    TaskRow  did not render × 1000
```

| Interaction | Before (Step 1) | After (Step 4) |
| --- | --- | --- |
| One keystroke, full list | 1 commit, 1,002 components, ~9.4 ms | 1 commit, 2 components, ~0.7 ms |
| One keystroke with the echo bug | 2 commits, 2,004 components | not shipped — Step 3 removed it |
| One toggle | 1 commit, 1,002 components | 1 commit, 3 components (App, PerfLab, the flipped row) |
| First mount | 1 commit, 1,003 components | 1 commit, 1,003 components — memo does not change the bill for real changes |

The console check: type the same twelve characters as Step 1 — the console stays silent. In the flame chart, one row lights up per toggle: the one whose `task` object `toggleTask` rebuilt. Its 999 siblings kept their badges. Troubleshooting:

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `memo` has no effect | A prop is recreated each render — typically the handler | Wrap `handleToggle` in `useCallback` with an empty dependency array |
| Rows skip updates they should show | Prop identity lies: tasks rebuilt in place each render | Let `toggleTask`'s `map` preserve untouched task objects |
| Filtered list goes stale | `useMemo` dependency array missing `tasks` or `query` | List every input the computation reads |
| Everything memoized, still slow | The cost is not renders — look at layout, paint, or other scripts | Use the browser Performance tab, not more memoization |

## When Not to Optimize

The default is to do nothing, and the burden of proof sits with the optimization. Memoization is not free: it spends memory keeping the previous render around, spends attention keeping prop identities honest, and buys stale-render bugs when the discipline slips. A twelve-row list does not need a doorman; adding one optimizes the developer's anxiety, not the user's experience. Before reaching for `memo`, `useMemo`, or `useCallback`, find your symptom in this table — and note how often the fix is *not* memoization:

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| A small list feels fine, but you are tempted to "add memo everywhere" | Premature optimization | Do nothing; the profiler has not flagged anything |
| Typing lags in a large list | Parent re-render sweeps unchanged children | Profile, then `memo` + stable props as in Step 4 |
| Two commits per interaction | State echoing derived data | Delete the copy; compute during render (Step 3) |
| Memoized child shows stale content | A prop's identity is wrong, or memo lies | Fix the prop identity or remove `memo`; never blame the render |
| Profiler shows no expensive commits | There is no render problem | Stop optimizing; measure elsewhere or declare victory |

> [!IMPORTANT]
> **Part 8 · Key Concepts**
>
> - Measure first: no `memo`, `useMemo`, or `useCallback` without a profile that names the commit it will shrink.
> - The Profiler records commits; the flame chart's width is duration, color is speed, gray is "did not render."
> - Derived data is computed during render, never echoed into state — one commit, zero sync bugs.
> - `memo` is a doorman checking prop badges; `useCallback` and `useMemo` keep the badges and the inputs from being reprinted.
> - Stable keys from Part 4 are what make per-row skipping possible.
> - First mount always renders everything; memoization only changes the bill for *subsequent* work.

## Deep Dive & Reference

Trade-offs worth arguing about. Memoizing everything versus profiling first: blanket memoization trades a small, permanent tax (memory, dependency discipline, review noise) for speed you probably did not need; profile-guided memoization spends all three only where a number moved. The `useMemo` on `visible` is the honest borderline case: the profile shows filtering 1,000 strings is cheap, and it earns its keep only because the array's identity feeds the rows' props — know which argument you are making. React Compiler, React's opt-in auto-memoization, changes the mechanics but not the doctrine: a compiler can only memoize what is safe to memoize, so prop hygiene and derived data remain yours. And when a list grows past what memoization can help — tens of thousands of rows — the next tool is virtualization (rendering only the visible window, via a library such as react-window), which changes the render count from "all rows" to "on-screen rows."

| Tool | What it does | Reach for it when |
| --- | --- | --- |
| React DevTools Profiler | Records commits, durations, and render reasons | Before any render optimization |
| `console.log` instrumentation | Cheap, per-component render counter | Quick sanity check; remove it after |
| `React.memo` | Skips a child's re-render when props are identical | A profile shows unchanged children swept by a parent |
| `useCallback` | Stabilizes a function's identity across renders | That function is a child's prop under `memo` |
| `useMemo` | Caches a computation until its inputs change | The computation feeds prop identities or is measurably expensive |
| Browser Performance tab | Timeline of scripting, layout, and paint | The Profiler shows nothing wrong, yet the app lags |

## What's Next

TaskTracker now behaves and performs. Part 9 gives it a face and a door: [styling and accessibility](part-09-styling-and-a11y.md) — Tailwind CSS v4's design tokens, a utilities-first restyle, dark mode, and the sweep that makes the app work for hands and readers that never touch a mouse.
