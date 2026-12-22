# Lab 6 · Run the Data Machine

Companion to Chapters 8–10 — *useEffect: Living in Sync with the World*, *WordSeek: Talking to the Wild*, and *Custom Hooks: Logic You Can Import*. Your components can compute, remember, and react; what they cannot do yet is touch the outside world. This lab builds the WordSeek data machine in full: a mock word service with travel time and jitter, fetch wrapped in an effect with an `AbortController` in the cleanup, loading/error/success as a *status union*, and — the payoff — the whole machine extracted into a reusable hook, `usePuzzle`. You will also stage the race condition and watch a slow answer from the past overwrite today's question.

## The Target

A WordSeek screen that runs the machine verifiably:

- On load, the app fetches `w-1` and shows the word and hint; a status line prints `status: loading` then `status: success`.
- `Next puzzle` cycles w-1 → w-2 → w-3; every switch aborts the old trip — the console proves it.
- The staged `WORD_SERVICE_FAIL` flag shows the error branch: a red message, `status: error`, no crash.
- The broken version, clicked rapidly, occasionally shows the *wrong* word — a stale answer overwriting the current one. Restoring the cleanup makes the lie impossible.
- The whole machine lives in `src/lib/usePuzzle.ts`; `App.tsx` duplicates none of it.

## The Concept

**What** is an effect? A function that runs *after commit* — after the screen is real — to synchronize your component with something outside React, plus a **cleanup** that undoes the synchronization when its inputs change or the component leaves the screen. **Why** after commit? Chapter 5's purity rule: render is a calculation; effects are the sanctioned place for the world. **When** do you write one? When the work is about the world: fetching, subscriptions, timers. When do you *not*? For derived data (compute during render) or event reactions (handlers).

**Why** abort? Because a network trip outlives the question that started it. Rapid clicks launch several trips; responses race back in whatever order the jitter allows; without a guard, the *last responder* wins the screen — not the last *question*. The cleanup's `controller.abort()` cancels in-flight trips so the past cannot answer a question nobody is asking anymore. One cause, one effect: each puzzle ID gets exactly one live request.

**How** is async state shaped? As a **status union** — `"idle" | "loading" | "success" | "error"` — instead of booleans like `isLoading` and `hasError`, which can disagree and leave the screen free to show anything at all. Four states that cannot overlap is the type system earning its keep early: the compiler rejects a branch that reads `puzzle` in the `error` state.

![Diagram: the status machine — idle, loading, success, error as one union](assets/d-status-machine.png)

## Time & Prerequisites

**Time:** 40–45 minutes, including the staged race and the hook extraction.

**Prerequisites:** Lab 3 complete (TaskTracker v1 runs; you will *add* the WordSeek screen to the same project). Chapter 8 read fully; Chapters 9–10 give the narrative. The `src/lib/` folder from Lab 1 is where the service and the hook live.

## The Work

1. **Explain — three files, one machine.** The data (`words.ts`) is typed sample content; the service (`wordService.ts`) pretends to be a slow network; the component (then the hook) runs the machine. Read each comment as a contract, because each one is.

2. **Build — the puzzle catalog.** Create `src/data/words.ts`, complete — the canonical WordSeek schema, three seeded puzzles:

   ```ts
   // src/data/words.ts — the WordSeek puzzle catalog: a fictional service,
   // mocked locally. Words are 5 letters, uppercase.
   export type WordPuzzle = { id: string; word: string; hint: string };

   export const puzzles: WordPuzzle[] = [
     { id: "w-1", word: "CRANE", hint: "A bird that builds; also a machine that lifts" },
     { id: "w-2", word: "PIXEL", hint: "The smallest picture element" },
     { id: "w-3", word: "TOKEN", hint: "A unit of access (or of language)" },
   ];
   ```

3. **Build — the mock service.** Create `src/lib/wordService.ts`, complete. It rehearses three production disciplines: a **failure flag** for the error branch, **jitter** so responses race, and **abort support** so callers can cancel:

   ```ts
   // src/lib/wordService.ts — the WordSeek mock: a real async contract,
   // fake travel time. Swap the body for real fetch() later; the contract holds.
   import { puzzles, type WordPuzzle } from "../data/words";

   // Flip to true to rehearse the error branch on demand.
   export const WORD_SERVICE_FAIL = false;

   // Jitter simulates a real network: responses do not arrive in order.
   const MIN_DELAY_MS = 300;
   const MAX_DELAY_MS = 1300;

   export function fetchPuzzle(id: string, signal?: AbortSignal): Promise<WordPuzzle> {
     const startedAt = performance.now();

     // An already-aborted signal means nobody is waiting; refuse immediately.
     if (signal?.aborted) {
       return Promise.reject(signal.reason);
     }

     return new Promise((resolve, reject) => {
       const delay = MIN_DELAY_MS + Math.random() * (MAX_DELAY_MS - MIN_DELAY_MS);

       const timer = setTimeout(() => {
         if (WORD_SERVICE_FAIL) {
           reject(new Error("WordSeek service is down (simulated failure)"));
           return;
         }
         const found = puzzles.find((p) => p.id === id);
         if (!found) {
           reject(new Error(`No puzzle with id ${id}`));
           return;
         }
         console.log(`wordService: resolved ${id} after ${Math.round(performance.now() - startedAt)}ms`);
         resolve({ ...found }); // a fresh object per call: data is not shared state
       }, delay);

       // Honor the abort signal: the caller can cancel this trip at any time.
       signal?.addEventListener("abort", () => {
         clearTimeout(timer);
         console.log(`wordService: aborted ${id} after ${Math.round(performance.now() - startedAt)}ms`);
         reject(signal.reason);
       }, { once: true });
     });
   }
   ```

   **Question (answer in the key):** why does the service resolve with `{ ...found }` — a copy — instead of the catalog object itself?

4. **Build — the fetch machine, inline.** Replace `src/App.tsx` with this complete file (TaskTracker's components can stay mounted below, or be commented out — your choice). Status is a union, the effect has one dependency, and the cleanup aborts:

   ```tsx
   // src/App.tsx — the data machine, inline: status as a union, aborts in cleanup.
   import { useEffect, useState } from "react";
   import { fetchPuzzle } from "./lib/wordService";
   import type { WordPuzzle } from "./data/words";

   type Status = "idle" | "loading" | "success" | "error";

   export default function App() {
     const [puzzleId, setPuzzleId] = useState("w-1");
     const [status, setStatus] = useState<Status>("idle");
     const [puzzle, setPuzzle] = useState<WordPuzzle | null>(null);
     const [error, setError] = useState<string | null>(null);

     useEffect(() => {
       const controller = new AbortController();
       setStatus("loading");
       setError(null);

       fetchPuzzle(puzzleId, controller.signal)
         .then((p) => {
           setStatus("success");
           setPuzzle(p);
         })
         .catch((err: unknown) => {
           if (controller.signal.aborted) return; // a stale trip: nobody is waiting
           setStatus("error");
           setError(err instanceof Error ? err.message : "Something went wrong");
         });

       // Cleanup is the promise: cancel the in-flight trip when the id
       // changes or when the component leaves the screen.
       return () => controller.abort();
     }, [puzzleId]);

     const nextPuzzle = () => {
       const ids = ["w-1", "w-2", "w-3"];
       const i = ids.indexOf(puzzleId);
       setPuzzleId(ids[(i + 1) % ids.length]);
     };

     return (
       <main className="app">
         <h1>WordSeek</h1>
         <button onClick={nextPuzzle}>Next puzzle</button>
         {status === "loading" && <p>Loading the puzzle</p>}
         {status === "error" && <p className="error">Could not load: {error}</p>}
         {status === "success" && puzzle !== null && (
           <section>
             <h2>{puzzle.word}</h2>
             <p>{puzzle.hint}</p>
           </section>
         )}
         <p>status: {status}</p>
       </main>
     );
   }
   ```

5. **See — the machine on load.** Run `npm run dev`, open the console. With StrictMode active, mount itself is a rehearsal: effect runs, cleanup aborts, effect runs again. Expected:

   ```text
   wordService: aborted w-1 after 4ms
   wordService: resolved w-1 after 861ms
   ```

   The screen shows `Loading the puzzle` briefly, then CRANE and its hint, then `status: success`. Click `Next puzzle` once: `status: loading`, then PIXEL. **Question (answer in the key):** the rehearsal aborted the first trip after 4 ms — what is that double-mount proving about your effect, and why is the proof only possible because the cleanup exists?

6. **See — the error branch, rehearsed on demand.** Flip the flag in `src/lib/wordService.ts` to `export const WORD_SERVICE_FAIL = true;`, save, reload. Expected: `Could not load: WordSeek service is down (simulated failure)` with `status: error` — and the app keeps running. Flip back; CRANE returns. In the error state `puzzle` is `null` by construction, and no branch of the screen even tries to render it.

7. **Break — the race, staged.** Delete the cleanup line, so the effect ends without it (its last statement is now the `.catch(...)` call — nothing returned):

   ```tsx
   useEffect(() => {
     const controller = new AbortController();
     setStatus("loading");
     setError(null);

     fetchPuzzle(puzzleId, controller.signal)
       .then((p) => {
         setStatus("success");
         setPuzzle(p);
       })
       .catch((err: unknown) => {
         if (controller.signal.aborted) return; // never fires: nothing ever aborts
         setStatus("error");
         setError(err instanceof Error ? err.message : "Something went wrong");
       });
   }, [puzzleId]);
   ```

   Click `Next puzzle` *rapidly* — three or four clicks within a second — and repeat the burst a few times. Because delays jitter between 300 and 1300 ms, an *older* trip sometimes resolves *after* the last one. When it does, the console convicts itself:

   ```text
   wordService: resolved w-2 after 421ms
   wordService: resolved w-3 after 1088ms
   wordService: resolved w-2 after 1244ms
   ```

   — and the screen shows PIXEL, while the last click's question was w-3. A slow answer from the past overwrote today's question. That is the bug Chapter 9 exists to prevent, and you have now watched it happen.

8. **Fix — cleanup as a promise.** Restore the cleanup as the effect's final statement:

   ```tsx
   return () => controller.abort();
   ```

   Repeat the rapid burst five times. Every earlier trip is aborted the moment its question expires, and the console proves the discipline:

   ```text
   wordService: resolved w-3 after 702ms
   wordService: aborted w-1 after 168ms
   wordService: resolved w-1 after 1044ms
   ```

   The screen ends on the word the *last* click asked for — every time. The stale trip's `.catch` ran, saw `controller.signal.aborted` was true, and quietly returned: nobody is waiting, so nobody is told.

9. **Build — extract the machine into `usePuzzle`.** The machine is logic, not UI — Chapter 10's criterion for a custom hook. Create `src/lib/usePuzzle.ts`, complete (the Answer Key repeats it with commentary):

   ```ts
   // src/lib/usePuzzle.ts — the fetch machine as a hook: logic you can import.
   // Same contract as the inline version: deps are honest, cleanup aborts.
   import { useEffect, useState } from "react";
   import { fetchPuzzle } from "./wordService";
   import type { WordPuzzle } from "../data/words";

   export type PuzzleStatus = "idle" | "loading" | "success" | "error";

   export type UsePuzzleResult = {
     puzzleId: string;
     status: PuzzleStatus;
     puzzle: WordPuzzle | null;
     error: string | null;
     setPuzzleId: (id: string) => void;
   };

   export function usePuzzle(initialId: string): UsePuzzleResult {
     const [puzzleId, setPuzzleId] = useState(initialId);
     const [status, setStatus] = useState<PuzzleStatus>("idle");
     const [puzzle, setPuzzle] = useState<WordPuzzle | null>(null);
     const [error, setError] = useState<string | null>(null);

     useEffect(() => {
       const controller = new AbortController();
       setStatus("loading");
       setError(null);

       fetchPuzzle(puzzleId, controller.signal)
         .then((p) => {
           setStatus("success");
           setPuzzle(p);
         })
         .catch((err: unknown) => {
           if (controller.signal.aborted) return; // a stale trip: nobody is waiting
           setStatus("error");
           setError(err instanceof Error ? err.message : "Something went wrong");
         });

       return () => controller.abort();
     }, [puzzleId]);

     return { puzzleId, status, puzzle, error, setPuzzleId };
   }
   ```

   Then slim `src/App.tsx` — the screen reads the hook's verdicts and owns nothing about the machine:

   ```tsx
   // src/App.tsx — after the extraction: the screen reads the hook's verdicts.
   import { usePuzzle } from "./lib/usePuzzle";

   const ids = ["w-1", "w-2", "w-3"];

   export default function App() {
     const { puzzleId, status, puzzle, error, setPuzzleId } = usePuzzle("w-1");

     const nextPuzzle = () => {
       const i = ids.indexOf(puzzleId);
       setPuzzleId(ids[(i + 1) % ids.length]);
     };

     return (
       <main className="app">
         <h1>WordSeek</h1>
         <button onClick={nextPuzzle}>Next puzzle</button>
         {status === "loading" && <p>Loading the puzzle</p>}
         {status === "error" && <p className="error">Could not load: {error}</p>}
         {status === "success" && puzzle !== null && (
           <section>
             <h2>{puzzle.word}</h2>
             <p>{puzzle.hint}</p>
           </section>
         )}
         <p>status: {status}</p>
       </main>
     );
   }
   ```

   Re-run every verification from steps 5–8 against the extracted version — identical behavior, zero duplicated state.

10. **Teach — the effect gate, aloud.** Two halves, one sentence each: dependencies are a contract ("if any of these change, teardown-then-setup runs again"), and cleanup is a promise ("every connect gets its disconnect"). Then say what the abort guard buys: *a slow network cannot make the UI tell a lie*.

## Checklist

- [ ] On load, the console shows the StrictMode rehearsal (aborted, then resolved) and the screen lands on CRANE with `status: success`.
- [ ] `Next puzzle` cycles through all three puzzles with a loading state and the right word each time.
- [ ] The `WORD_SERVICE_FAIL` flag showed the error branch without a crash, then was flipped back.
- [ ] The broken version reproduced the race: the screen displayed a word from an older click at least once.
- [ ] The fixed version survived five rapid bursts; every stale trip was aborted, and the screen always answered the last question.
- [ ] `usePuzzle` owns the id, status, puzzle, error, and abort discipline; `App.tsx` duplicates none of it.
- [ ] You can state the deps contract and the cleanup promise in one sentence each, from memory.

## Debugging Challenge

A teammate extracted their own fetch panel, and the report is: "clicking `load w-2` does nothing — the screen keeps showing CRANE, and no new lines appear in the console." Here is the complete component:

```tsx
// src/components/StaleFetch.tsx — reported: clicking "load w-2" changes nothing
import { useEffect, useState } from "react";
import { fetchPuzzle } from "../lib/wordService";
import type { WordPuzzle } from "../data/words";

export default function StaleFetch() {
  const [puzzleId, setPuzzleId] = useState("w-1");
  const [puzzle, setPuzzle] = useState<WordPuzzle | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchPuzzle(puzzleId, controller.signal)
      .then((p) => setPuzzle(p))
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        console.log("load failed:", err instanceof Error ? err.message : err);
      });
    return () => controller.abort();
  }, []); // ← diagnose this line before reading the key

  return (
    <section>
      <p>{puzzle?.word ?? "no puzzle yet"}</p>
      <button onClick={() => setPuzzleId("w-2")}>load w-2</button>
    </section>
  );
}
```

The cleanup is present and correct. Diagnose before reading the key: **what contract does the dependency array state here, what value does `puzzleId` hold inside the effect after the click, and why is the click's re-render not enough? Give the exact fix and name the lint rule that catches precisely this lie.**

## Stretch Goals

- **The retry lever:** add a `retry` counter to `usePuzzle` — a returned `retry()` function that does `setRetry((r) => r + 1)`, with `retry` in the effect's dependency array. Verify: flag on, error shows, retry, error again; flag off, retry succeeds.
- **The random draw:** add a `fetchRandom()` function to the hook's result that picks a random catalog id and sets it. Rapid-fire it ten times — the screen must always answer the last draw.
- **The persistence habit:** persist the last puzzle id to `localStorage` in an effect with `[puzzleId]` deps, and initialize the hook's id from it. Refresh: the machine resumes where you left it.

## Self-Assessment

Core skill of this lab: **effects, aborts, and async state — syncing with the world without lying on screen.**

| Score | What it sounds like |
| --- | --- |
| 1 | The screen works, but I could not say what the cleanup does or why the status is a union. |
| 2 | I can explain setup/cleanup timing and name the four status states. |
| 3 | I can narrate the abort flow — who aborts, when, and which code runs afterward — with the book open. |
| 4 | I reproduced the race, predicted which trip would win it, and the fixed version survived every rapid burst. |
| 5 | I could extract the machine into a hook from scratch, cold, and teach the effect gate with the race as my worked example. |

## Answer Key

### The Debugging Challenge, diagnosed

**The contract the array states.** An empty dependency array `[]` is the mount-once contract: "this effect reads nothing that changes — run setup once on mount, run cleanup once on unmount." This effect *does* read something that changes: `puzzleId`. That is **lying by omission** — the first jaw of the dependency-array trap from Chapter 8.

**What happens on the click.** `setPuzzleId("w-2")` schedules a re-render; the component re-renders with `puzzleId = "w-2"`; React consults the effect's contract — `[]` — concludes nothing changed, and no teardown-then-setup runs. The effect *body never executes again*. And even if it did, it would run with a **stale closure**: the function captured the variables from the render it was born in, where `puzzleId` was `"w-1"` — forever. Two mechanisms (no re-run, stale scope) produce the same symptom, and both trace to the same line. That is why the console stays silent: no second fetch is ever attempted.

**The exact fix** — tell the truth in the dependency array:

```tsx
// src/components/StaleFetch.tsx — fixed: the deps tell the truth
import { useEffect, useState } from "react";
import { fetchPuzzle } from "../lib/wordService";
import type { WordPuzzle } from "../data/words";

export default function StaleFetch() {
  const [puzzleId, setPuzzleId] = useState("w-1");
  const [puzzle, setPuzzle] = useState<WordPuzzle | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchPuzzle(puzzleId, controller.signal)
      .then((p) => setPuzzle(p))
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        console.log("load failed:", err instanceof Error ? err.message : err);
      });
    return () => controller.abort();
  }, [puzzleId]); // the effect reads puzzleId; the contract says so

  return (
    <section>
      <p>{puzzle?.word ?? "no puzzle yet"}</p>
      <button onClick={() => setPuzzleId("w-2")}>load w-2</button>
    </section>
  );
}
```

Now the click changes `puzzleId`, the contract fires teardown-then-setup: the old trip is aborted (cleanup), a fresh trip fetches `w-2` with the *new* value in scope, and the screen updates. The lint rule that catches this lie automatically is **`react-hooks/exhaustive-deps`** — it flags effects that read reactive values missing from their dependency arrays. Never fight it with suppressions; satisfy it by listing exactly what the effect reads — no more (the second jaw, lying by inflation), no fewer.

### Step Questions, answered

**Step 3 — why resolve a copy (`{ ...found }`)?** The catalog is module-level and shared by every call, every component, every future feature. Handing out the object itself would alias two puzzles to one mutable truth — the mutation ghost's favorite haunted house, one refactor away from a component "fixing" a word and every consumer seeing it. A copy makes each response an independent value; the mock then behaves like a real network, which delivers fresh payloads, not shared references. One cause, one effect extends to data: one object, one owner.

**Step 5 — what does the 4 ms abort prove?** The StrictMode rehearsal mounts the component, runs the effect, *unmounts* it (running the cleanup), and mounts it again — deliberately, to prove the mount-unmount-remount cycle is survivable. Your effect survived it: the first trip was aborted cleanly (the log proves the cleanup ran and the service honored the signal), the second resolved normally, and the screen landed on the truth. Without a cleanup, the rehearsal would have left two live trips for one component — the leak shape from Chapter 8. The rehearsal is only a proof *because* the cleanup exists; that is the entire reason StrictMode does it.

**Steps 7–8 — why does the last *responder* win, and why does abort fix it?** Nothing in the broken effect links a response to its question's freshness: every `.then` unconditionally sets success and puzzle, so the final screen reflects whichever response the network delivered last — an ordering the jitter randomizes. The fix re-establishes causality in two moves: the cleanup aborts the trip whose question just expired (the service rejects it and clears its timer), and the `.catch` checks `controller.signal.aborted` before reporting, so an expired trip's rejection is swallowed instead of flipping the screen to error. Together they guarantee the UI's invariant: **the screen shows the answer to the question most recently asked — or is honestly loading it.**

### The full `usePuzzle.ts`, with commentary

The complete hook, as built in step 9, with the design notes a reviewer would ask for:

```ts
// src/lib/usePuzzle.ts — the fetch machine as a hook: logic you can import.
// Contract: deps are honest, cleanup aborts, status is a union, error is data.
import { useEffect, useState } from "react";
import { fetchPuzzle } from "./wordService";
import type { WordPuzzle } from "../data/words";

export type PuzzleStatus = "idle" | "loading" | "success" | "error";

export type UsePuzzleResult = {
  puzzleId: string;
  status: PuzzleStatus;
  puzzle: WordPuzzle | null;
  error: string | null;
  setPuzzleId: (id: string) => void;
};

export function usePuzzle(initialId: string): UsePuzzleResult {
  const [puzzleId, setPuzzleId] = useState(initialId);
  const [status, setStatus] = useState<PuzzleStatus>("idle");
  const [puzzle, setPuzzle] = useState<WordPuzzle | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setStatus("loading");
    setError(null);

    fetchPuzzle(puzzleId, controller.signal)
      .then((p) => {
        setStatus("success");
        setPuzzle(p);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return; // a stale trip: nobody is waiting
        setStatus("error");
        setError(err instanceof Error ? err.message : "Something went wrong");
      });

    return () => controller.abort();
  }, [puzzleId]);

  return { puzzleId, status, puzzle, error, setPuzzleId };
}
```

Why it is shaped this way: **one id owns the machine** — `puzzleId` is the single cause, every other piece of state is its effect, and the dependency array names exactly the one value the setup reads. **The union is returned, not booleans** — a consumer cannot construct the impossible `loading: false, error: false, puzzle: null`, because the type never offers the pieces separately. **`puzzle` is `WordPuzzle | null`** — null in idle, loading, and error; the screen must still guard with `puzzle !== null` before rendering, which TypeScript enforces inside the `success` branch. **The hook is pure plumbing** — no JSX, no component names, no assumptions about the screen; two components could call it with different initial ids and share zero state, which is Chapter 10's verify-it test for a custom hook.
