# Lab 5 · Watch the Pipeline (Render, Diff, Commit)

Companion to Chapter 5 — *Under the Hood: Render, Diff, Commit*. Every update walks the same pipeline — trigger → render → diff → commit, effects after commit — and this lab makes it visible with print statements. You will count renders, watch StrictMode's deliberate double-take, catch a child rendering for a prop it never reads, stage the impure-render crime, and close with the book's recurring exercise: given a scenario, *name the phase*.

## The Target

When the lab is done, you can demonstrate all of this:

- `RenderProbe` prints one line per render — doubled in development — and you can explain the second line.
- `RenderFamily` re-renders *both* children on a parent state change, including the one whose prop never changed.
- `ImpureCounter` (staged) shows `visits = 4` after one click; the fixed version shows honest counts.
- A completed phase table: six scenarios with trigger, render, diff, and commit named for each.
- You can predict a probe's console output *before* clicking.

## The Concept

**What** is the pipeline? Four phases. **Trigger:** something signals state is stale — a setter call or new props. **Render:** React calls your component functions top-down; each returns its element tree, a plain-object description. **Diff:** new description vs old — same type patches, different type tears down and rebuilds, list children match by key. **Commit:** the minimal edit list hits the real DOM; the browser paints; effects run afterward.

**Why** must render be pure? Because it is a *calculation, not a command* — nothing has touched the screen yet, and React may call your function whenever it needs to, in any order, possibly twice. Same props and state must yield the same description; anything that acts on the outside world belongs in an event or an effect (Chapter 8), never the component body.

**When** do you see it? StrictMode shows the pipeline to you in development: it double-invokes render on purpose, so impure bodies visibly misbehave now instead of corrupting silently in production. Never disable the detector; fix the impurity it finds. **How** do you watch it? A component is a function called repeatedly — log at the top of the body and every call announces itself.

## Time & Prerequisites

**Time:** 30–40 minutes, including five unhurried minutes on the phase table.

**Prerequisites:** Lab 3 complete (TaskTracker v1 runs, `src/components/` active). Chapter 5 read — this lab operationalizes its `RenderProbe` and its Break It, Fix It.

## The Work

1. **Explain — one log line, whole pipeline.** A single `console.log` at the top of a component body makes every render observable. Build three probes; each time, predict, then run.

2. **Build — the render probe.** Create `src/components/RenderProbe.tsx`, complete, and mount it in `App.tsx` under the `<h1>`:

   ```tsx
   // src/components/RenderProbe.tsx — one console line per render.
   // The setter schedules a re-render; the body runs again from the top.
   import { useState } from "react";

   export default function RenderProbe() {
     const [count, setCount] = useState(0);

     console.log("RENDER: RenderProbe with count =", count);

     return (
       <section>
         <p>count = {count}</p>
         <button onClick={() => setCount((c) => c + 1)}>+1</button>
       </section>
     );
   }
   ```

3. **See — the double-take.** On page load, expect *two* lines, not one:

   ```text
   RENDER: RenderProbe with count = 0
   RENDER: RenderProbe with count = 0
   ```

   Predict before clicking `+1` — how many lines, what values? Then click:

   ```text
   RENDER: RenderProbe with count = 1
   RENDER: RenderProbe with count = 1
   ```

   Every click produces a pair in development: StrictMode double-invokes the render, and *nothing* committed twice. **Question (answer in the key):** the body ran twice, but the counter moved once per click — where in the pipeline does the doubling happen?

4. **Build — the family experiment.** Create `src/components/RenderFamily.tsx`, complete — a parent whose state changes, one child that reads the state, one that reads a constant:

   ```tsx
   // src/components/RenderFamily.tsx — who renders when the parent's state changes?
   import { useState } from "react";

   function ChildA({ label }: { label: string }) {
     console.log("RENDER: ChildA, label =", label);
     return <p>ChildA: {label}</p>;
   }

   function ChildB({ label }: { label: string }) {
     console.log("RENDER: ChildB, label =", label);
     return <p>ChildB: {label}</p>;
   }

   export default function RenderFamily() {
     const [mood, setMood] = useState("calm");
     console.log("RENDER: RenderFamily, mood =", mood);

     return (
       <section>
         <p>mood = {mood}</p>
         <button onClick={() => setMood(mood === "calm" ? "busy" : "calm")}>
           flip mood
         </button>
         <ChildA label={mood} />
         <ChildB label="unchanged" />
       </section>
     );
   }
   ```

   Mount `<RenderFamily />` below `RenderProbe`. Predict the full output for one `flip mood` click — *all* lines, including ChildB's — then click and compare. Expected, doubled by StrictMode:

   ```text
   RENDER: RenderFamily, mood = busy
   RENDER: RenderFamily, mood = busy
   RENDER: ChildA, label = busy
   RENDER: ChildA, label = busy
   RENDER: ChildB, label = unchanged
   RENDER: ChildB, label = unchanged
   ```

   **Question (answer in the key):** ChildB's prop never changes — why does it render anyway, and what tool (a later chapter) would stop it?

5. **Break — the impure render, staged.** Create `src/components/ImpureCounter.tsx`, complete, and mount it. It counts visits in a module variable — *outside* React's knowledge — and mutates it during render:

   ```tsx
   // src/components/ImpureCounter.tsx — EDUCATION ONLY: a side effect inside render.
   let visits = 0; // module-level: shared by every render of every instance

   export default function ImpureCounter() {
     const [bump, setBump] = useState(0); // exists only to make the component re-render
     visits += 1; // the crime: render mutates the outside world
     console.log("visits:", visits);

     return (
       <section>
         <p>visits = {visits}</p>
         <p>re-rendered {bump} times</p>
         <button onClick={() => setBump((b) => b + 1)}>re-render me</button>
       </section>
     );
   }
   ```

   Expected console — mount, then one click of `re-render me`:

   ```text
   visits: 1
   visits: 2
   visits: 3
   visits: 4
   ```

   The screen shows `visits = 4` after *one* click (and `2` after merely loading). The double-take ran the impure body twice per render and the module variable kept the wreckage. In production the doubling stops but render order and count become undefined behavior: same crime, quieter symptoms.

6. **Fix — move the memory into React.** The count is a value React must remember and change — that makes it *state*; the increment reacts to an event — that makes it *handler work*. The complete fixed component:

   ```tsx
   // src/components/ImpureCounter.tsx — fixed: state owns the count, the
   // event owns the increment, render only calculates.
   import { useState } from "react";

   export default function ImpureCounter() {
     const [visits, setVisits] = useState(0);

     console.log("RENDER: ImpureCounter with visits =", visits);

     return (
       <section>
         <p>visits = {visits}</p>
         <button onClick={() => setVisits((v) => v + 1)}>visit</button>
       </section>
     );
   }
   ```

   Reload, click once: two identical honest log lines per click, screen correct, no wreckage.

7. **Build — name the phase.** Fill every `?` cell — on paper first — then check the key, which fills the whole table:

   | Scenario | Trigger | Render | Diff | Commit |
   | --- | --- | --- | --- | --- |
   | 1. Click `+1` on RenderProbe (0 → 1) | ? | ? | ? | ? |
   | 2. Type `a` into the controlled new-task input | ? | ? | ? | ? |
   | 3. Click the `done` filter; the list shrinks, `aria-pressed` flips | ? | ? | ? | ? |
   | 4. A `<div>` error panel replaces a `<p>` at the same slot | ? | ? | ? | ? |
   | 5. A middle task is removed from a list with stable ID keys | ? | ? | ? | ? |
   | 6. StrictMode double-invokes the component after a state change | ? | ? | ? | ? |

   **Question (answer in the key):** scenarios 4 and 5 both change the set of DOM nodes on screen — why does one destroy and rebuild while the other performs a single removal?

8. **Teach — the purity contract, aloud.** Say what belongs in render (computing from props and state, mapping data to elements, conditional JSX) and what never does (fetch, timers, direct DOM writes, mutating module variables, mutating props) — with the staged `ImpureCounter` as the exhibit.

## Checklist

- [ ] `RenderProbe` prints one line per render — doubled by StrictMode — and you predicted a three-click sequence correctly.
- [ ] You can explain StrictMode's double render in two sentences: what it tests for, and the right response when it exposes a problem.
- [ ] The family experiment re-rendered ChildB despite its prop never changing, and you can say why.
- [ ] The staged ImpureCounter showed `visits = 4` after one click; the fixed version shows honest counts.
- [ ] You filled every `?` cell of the phase table *before* checking the key.
- [ ] You can name all four phases, in order, and say where effects run.

## Debugging Challenge

A teammate built an edit/preview toggle, and the report is: "every time I switch to Preview and back, whatever I typed is gone." Here is the complete component:

```tsx
// src/components/ViewSwap.tsx — reported: the draft resets on every flip
import { useState } from "react";

function Editor({ onPublish }: { onPublish: (text: string) => void }) {
  const [draft, setDraft] = useState("");
  return (
    <section>
      <textarea
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        aria-label="Draft editor"
      />
      <button onClick={() => onPublish(draft)}>Publish</button>
    </section>
  );
}

function Preview({ text }: { text: string }) {
  return <p className="empty">{text ? text : "Nothing published yet."}</p>;
}

export default function ViewSwap() {
  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const [published, setPublished] = useState("");

  return (
    <section>
      {mode === "edit" ? (
        <Editor onPublish={setPublished} />
      ) : (
        <Preview text={published} />
      )}
      <button onClick={() => setMode(mode === "edit" ? "preview" : "edit")}>
        {mode === "edit" ? "switch to preview" : "switch to editor"}
      </button>
    </section>
  );
}
```

Type into the textarea, switch to preview, switch back: the textarea is empty. No console warning anywhere. Diagnose before reading the key: **which diff rule fires, at which position in the tree, and why does the draft die? Give the fix — there are two defensible ones; give both and say which you would ship.**

## Stretch Goals

- **The sibling probe:** add a `ChildC` that receives `mood` but renders a constant string; confirm it re-renders on every flip, then write the rule a colleague needs before reaching for memoization (Chapter 11: measure first).
- **The batched trigger:** add a second button whose handler calls `setCount((c) => c + 1)` twice; predict the lines and final count before clicking.
- **The commit watcher:** log `count` from a one-line effect and confirm effects run *after* commit — the log lands after the screen has already changed.

## Self-Assessment

Core skill of this lab: **pipeline literacy — naming the phases, predicting render behavior, keeping render pure.**

| Score | What it sounds like |
| --- | --- |
| 1 | I saw the logs but could not say why the lines double or why ChildB renders. |
| 2 | I can name trigger, render, diff, commit in order and say where effects run. |
| 3 | I predicted probe output correctly with the book open, and can explain StrictMode's purpose. |
| 4 | I filled the phase table unaided and diagnosed the impure render from the evidence. |
| 5 | I can teach the pipeline end to end, with the different-type teardown rule and the ViewSwap challenge as my worked example. |

## Answer Key

### The Debugging Challenge, diagnosed

**Which rule fires.** The ternary renders `Editor` in the edit branch and `Preview` in the preview branch — *different component types at the same position in the tree*. Chapter 5's second diff rule applies: **different type → tear down and rebuild.** React does not compare an `Editor` description with a `Preview` description for common ground; the whole subtree is destroyed and a new one created. `draft` is `useState` *inside* that subtree, and state does not survive teardown — the fresh `Editor` mounts with `draft = ""`. No warning appears because nothing is mechanically wrong; the component obeys the diff rules exactly. The bug is a design fact in a component costume: **state dies when its element type changes at its position.**

**Fix one — lift the draft (the one I would ship).** The draft must live where the flip cannot reach it: the closest common ancestor of the two branches. The flip can then rebuild the editor subtree all it likes; the truth survives above it:

```tsx
// src/components/ViewSwap.tsx — fixed: the draft is lifted out of the swap
import { useState } from "react";

function Editor({
  draft,
  onDraftChange,
  onPublish,
}: {
  draft: string;
  onDraftChange: (t: string) => void;
  onPublish: (t: string) => void;
}) {
  return (
    <section>
      <textarea
        value={draft}
        onChange={(e) => onDraftChange(e.target.value)}
        aria-label="Draft editor"
      />
      <button onClick={() => onPublish(draft)}>Publish</button>
    </section>
  );
}

function Preview({ text }: { text: string }) {
  return <p className="empty">{text ? text : "Nothing published yet."}</p>;
}

export default function ViewSwap() {
  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const [published, setPublished] = useState("");
  const [draft, setDraft] = useState("");

  return (
    <section>
      {mode === "edit" ? (
        <Editor draft={draft} onDraftChange={setDraft} onPublish={setPublished} />
      ) : (
        <Preview text={published} />
      )}
      <button onClick={() => setMode(mode === "edit" ? "preview" : "edit")}>
        {mode === "edit" ? "switch to preview" : "switch to editor"}
      </button>
    </section>
  );
}
```

**Fix two — render both, hide one.** Keep the draft inside `Editor`, but mount *both* branches and toggle each wrapper's CSS `display` — neither type ever leaves the tree, so the diff never tears anything down. The cost: both subtrees are always live, rendering on every update with effects that run unseen. For a two-state toggle, lifting is simpler, which is why I would ship fix one; both demonstrate the same diagnosis, and the diagnosis is what the challenge trains.

### The phase table, filled

| Scenario | Trigger | Render | Diff | Commit |
| --- | --- | --- | --- | --- |
| 1. Click `+1` (0 → 1) | `setCount(1)` marks `RenderProbe` as needing render. | The body re-runs with `count = 1`; a new description with text `1` is returned. | Same types at the same positions; only the text child differs (`"0"` vs `"1"`). | One text node patched to `1`; the button untouched. |
| 2. Type `a` into the controlled input | `onChange` calls `setDraft("a")`; React marks `AddTaskForm` and its parent chain. | The body re-runs with `draft = "a"`; the input's description now says `value="a"`. | Same `input`; the `value` prop changed. | React syncs the input's DOM value to `"a"` — confirming the DOM matches what the user typed. |
| 3. Click the `done` filter | `setFilter("done")` marks `App` as needing render. | `visible` is recomputed (only done tasks); new descriptions for buttons and list. | Buttons match by type — patch `aria-pressed`. List children match **by key**: vanished keys marked for removal; survivors unchanged. | The attribute is patched; exactly the vanished rows' subtrees are removed; surviving row nodes are untouched. |
| 4. `<p>` becomes an error `<div>` | The state change that switched the UI to its error branch marks the component. | The new description has a `div` (with children) where the old had a `p`. | **Different type at the same position** — tear-down-and-rebuild fires; contents are not compared. | The old `<p>` subtree is destroyed; a new `<div>` subtree is created. Any state inside dies — the fact behind most "my input reset itself" bugs. |
| 5. Middle task removed (stable IDs) | The updater maps out one task; React marks `App`. | `map` produces N-1 `TaskItem` descriptions; the key set loses one ID. | Children match **by key**: the removed key is absent; every other key matches itself, despite position shifts. | One removal — exactly the departed row's node. Neighbors are not patched or rebuilt; their state (focus, drafts) survives. |
| 6. StrictMode double-invokes | Unchanged — the same single setter call. | The body runs **twice, back-to-back**, before any diff; the second run must produce the same description (purity check). | Runs once, on the final description — the extra pass is render-phase only. | Runs once. The screen never flickers; the doubled lines are two calculations, one commit. |

### Step Questions, answered

**Step 3 — the body ran twice, the counter moved once.** The doubling is a *render-phase* rehearsal: StrictMode calls the component function twice to prove the second call returns the same description (purity). It does not run your event handler twice, queue the setter twice, or commit twice — one trigger, two calculations, one diff, one commit. That is also why the staged `ImpureCounter` *did* double-count: `visits += 1` was a side effect living in the doubled phase, and the wreckage proved the impurity — the detector working as designed.

**Step 4 — why does ChildB render, and what would stop it?** The default rule is blunt: when a component renders, its children render — all of them, recursively, regardless of props. React computes every child's description because comparing costs less than guessing; ChildB's new description is identical to its old one, so its diff is a no-op and nothing commits. The tool that skips the calculation is `memo` (Chapter 11): React skips a wrapped component's render when props are shallowly equal — ChildB's prop never changes, so it would skip. But the chapter's rule stands: measure first, memoize second — a no-op render is not a problem until measurement says it is.

**Step 7 — why does scenario 4 rebuild while scenario 5 removes one node?** The diff is a *type-and-identity* matcher, not a content matcher. In scenario 4 the element type at the slot changed, and different types mean different nodes by definition — React cannot assume a `div` is "the same row" as a `p`, so it rebuilds, destroying the subtree's state. In scenario 5 the types at the surviving positions are identical and the keys say the same rows persist; only one key vanished, so exactly that row's node is removed. The rebuild buys correctness when identity is unknowable; the single removal buys minimal edits when identity is known — which is why stable keys are cheap insurance.
