# Lab 7 · Hook Extraction Surgery

This lab puts **Chapter 10 · Custom Hooks: Logic You Can Import** and **Chapter 11 · useRef, Memoization & Performance** on the operating table. Your patient is a WordSeek search component that works but is getting fat: it owns persistence, debouncing, and filtering in one body. You will extract two hooks — `useLocalStorage<T>` and `useDebounced<T>` — with a fixed surgical procedure, prove with React DevTools Profiler that the refactor added no renders, and stage the classic hooks crash so you recognize it in the wild.

## The Target

When the lab is done, the WordSeek project contains two production-grade hooks and a slimmer component:

- `src/hooks/useLocalStorage.ts` — a typed, reusable state slice that reads once (lazily), writes on change, and survives corrupt storage without crashing.
- `src/hooks/useDebounced.ts` — a value that lags its source by a delay you choose, canceling every obsolete timer.
- `src/components/WordSearch.tsx` — identical visible behavior: type a query, the list filters after a pause, the query survives a refresh, the last five terms are remembered. It now *imports* two of those behaviors instead of *owning* them.
- Proof: Profiler recordings from before and after the surgery, with the same commit count for the same typing sequence.

Nothing the user can see changes. That is the point — a refactor that changes behavior is a rewrite wearing a disguise.

## The Concept

Four questions, straight from Chapters 10 and 11:

- **What** is a custom hook? A JavaScript function whose name starts with `use` and which calls other hooks. It renders nothing, returns whatever its contract says, and runs on every render of whoever calls it.
- **Why** extract? The mega-component smell from Chapter 10's cartoon: persistence and debouncing are *policies* ("how we remember", "how we wait"), not UI. Policies duplicated across components drift apart; a hook imported from one file cannot drift from itself.
- **When** to extract? When the logic is state plus effects with no JSX, and it is wanted by a second component or big enough to test alone. When *not*: logic only this component uses and that reads like a sentence of the UI. Extraction has a readability cost; pay it only when the code pays you back.
- **How** does the surgery stay safe? The hook contract: same hooks, same order, every render, top level only. Extraction moves code *between* function bodies; it must not move code *across* renders. The procedure: copy the state, copy the effects, copy the handlers, rename to the contract's names, move the file, wire the return.

![Cartoon: the hook contract — the same handshake, in the same order, every render](assets/c-hook-contract.png)

House rule: **measure before and after**. Chapter 11's method is measurement before optimization; extraction is an optimization of code, so the same rule applies. Everything verifiable.

## Time & Prerequisites

Honest estimate: **35–45 minutes** — about 15 for the surgery, 10 for measurement, 10 for the Break It round trip.

You need, already working:

- The WordSeek project from Chapter 9, with `src/data/words.ts` (seeds `w-1` CRANE, `w-2` PIXEL, `w-3` TOKEN) and a working fetch machine.
- Node.js 22 LTS, `npm run dev`, and a strict TypeScript setup (the standard Vite `react-ts` template).
- React Developer Tools installed, Profiler tab ready.
- Chapter 8's effect cleanup and Chapter 6's functional updater in working memory.

## The Work

### Step 1 · Meet the patient

Create `src/components/WordSearch.tsx` exactly as below and render it from `src/App.tsx`. This is the "before" — complete, working, and honestly crowded.

```tsx
// src/components/WordSearch.tsx — BEFORE: one component, three jobs
import { useEffect, useState } from "react";
import { words } from "../data/words";

export default function WordSearch() {
  // Job 1: persistence — the query survives a refresh
  const [query, setQuery] = useState<string>(() => {
    const stored = window.localStorage.getItem("wordseek:query");
    return stored === null ? "" : (JSON.parse(stored) as string);
  });

  // Job 2: debouncing — filtering waits for the typing to settle
  const [debouncedQuery, setDebouncedQuery] = useState(query);

  // Job 3: filtering — derive the visible list
  const visible = words.filter((w) =>
    w.word.toLowerCase().includes(debouncedQuery.trim().toLowerCase()),
  );

  // Job 1's effect: write the query back on every committed keystroke
  useEffect(() => {
    window.localStorage.setItem("wordseek:query", JSON.stringify(query));
  }, [query]);

  // Job 2's effect: restart the timer on every change, cancel the old one
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query), 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  return (
    <section className="search">
      <h2>Find a word</h2>
      <input
        type="search"
        aria-label="Search words"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <ul className="results">
        {visible.map((w) => (
          <li key={w.id}>
            <strong>{w.word}</strong>
            <span> — {w.hint}</span>
          </li>
        ))}
      </ul>
      <p>
        {visible.length} of {words.length} words match "{debouncedQuery.trim()}"
      </p>
    </section>
  );
}
```

Run it. Type "cr" — CRANE appears after the pause; refresh — your query is still in the box. This is the behavior contract for the whole lab: the surgery must preserve exactly this.

### Step 2 · Baseline measurement

Open React DevTools, Profiler tab, enable **Record why each component rendered**, press record, then type `crane` at a calm pace (five keystrokes, a beat between each), wait, stop. Write down two acceptance criteria:

- **Commits**: expect 7 — one mount, five keystroke commits, one when the debounce fires and `debouncedQuery` finally changes.
- **Why**: keystroke commits should say *"State changed: query"*; the last one *"State changed: debouncedQuery"*.

Your durations will differ by machine; the shape must match after surgery.

### Step 3 · The procedure, applied to persistence

The procedure is fixed and boring on purpose: **copy the state, copy the effects, copy the handlers, rename, move, wire**. Create `src/hooks/useLocalStorage.ts` with the persistence job transplanted:

```ts
// src/hooks/useLocalStorage.ts — one policy, imported anywhere
import { useEffect, useState } from "react";

export function useLocalStorage<T>(key: string, initialValue: T) {
  // Lazy initializer: read storage once, on the first render only.
  const [value, setValue] = useState<T>(() => {
    try {
      const stored = window.localStorage.getItem(key);
      return stored === null ? initialValue : (JSON.parse(stored) as T);
    } catch {
      // Corrupt entry or blocked storage: fall back, never crash the app.
      return initialValue;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Quota full or private mode: the habit fails, the app keeps working.
    }
  }, [key, value]);

  // as const: keeps the tuple [T, setter] instead of a muddled union type.
  return [value, setValue] as const;
}
```

Read the renames aloud: the component's `query` becomes the contract's `value`; `key` names the storage slot from outside; `<T>` lets the caller pick the type. The `try`/`catch` blocks harden what the component ignored — the hook refuses to crash on corrupt JSON. The lazy initializer means storage is read once, not on every render.

### Step 4 · The procedure, applied to debouncing

```ts
// src/hooks/useDebounced.ts — a value that lags its source
import { useEffect, useState } from "react";

export function useDebounced<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    // Cleanup cancels the PREVIOUS timer: only the last change in a burst lands.
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
```

The dependency array `[value, delayMs]` is Chapter 8's contract: the effect reads both, so it lists both. You will break exactly this line in Step 7.

### Step 5 · Wire the patient back together

Replace `src/components/WordSearch.tsx` with the post-surgery version — same behavior, plus a recent-terms memory that proves the generic hook is genuinely reusable with a different `T`:

```tsx
// src/components/WordSearch.tsx — AFTER: the hats are extracted
import { useEffect, useState } from "react";
import { useLocalStorage } from "../hooks/useLocalStorage";
import { useDebounced } from "../hooks/useDebounced";
import { words } from "../data/words";

export default function WordSearch() {
  const [query, setQuery] = useLocalStorage<string>("wordseek:query", "");
  const [history, setHistory] = useLocalStorage<string[]>("wordseek:history", []);
  const debouncedQuery = useDebounced(query, 300);

  const visible = words.filter((w) =>
    w.word.toLowerCase().includes(debouncedQuery.trim().toLowerCase()),
  );

  // Remember the last five settled terms — the generic hook, second customer.
  useEffect(() => {
    const term = debouncedQuery.trim();
    if (term.length === 0) return;
    setHistory((prev) => (prev[0] === term ? prev : [term, ...prev].slice(0, 5)));
  }, [debouncedQuery, setHistory]);

  return (
    <section className="search">
      <h2>Find a word</h2>
      <input
        type="search"
        aria-label="Search words"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <ul className="results">
        {visible.map((w) => (
          <li key={w.id}>
            <strong>{w.word}</strong>
            <span> — {w.hint}</span>
          </li>
        ))}
      </ul>
      <p>
        {visible.length} of {words.length} words match "{debouncedQuery.trim()}"
      </p>
      {history.length > 0 && (
        <p className="history">Recent: {history.join(", ")}</p>
      )}
    </section>
  );
}
```

Type `crane`, refresh, and confirm the query and the "Recent:" line both came back. Two `useLocalStorage` calls with two different types — `<string>` and `<string[]>` — zero duplicated state. That is Chapter 10's verify goal, met.

### Step 6 · The "after" measurement, and the verdict

Repeat Step 2's recording exactly. Compare like a surgeon, not a fan: **commits must match** (7 before, 7 after — a refactor that adds a commit per keystroke has smuggled in new work); **the whys must match** ("State changed: query", then "State changed: debouncedQuery" — the Profiler should not name any hook-internal state for the caller); **durations** should be within the same band as before, not dramatically different in either direction. Extraction is not a speed trick; a big difference means an accidental extra effect or state — hunt it before moving on. Say the verdict out loud in the review-voice: *measured before, measured after, no added renders*.

### Step 7 · Break It, Fix It: the lying dependency array

The debounce hook is one `useEffect` away from a silent lie. In `src/hooks/useDebounced.ts`, change the dependency array to `[delayMs]` — the tired colleague's reasoning: "the delay never changes, why list value?" Add one temporary log line above the `setTimeout` call: `console.log("debounce effect scheduled for:", value);`. Run and type `crane` slowly. Expected console — exactly one line, printed once at mount, never again no matter how much you type:

```text
debounce effect scheduled for: ""
```

The list filters on nothing; the match-count line stays frozen at your first keystroke. No error, no warning — nothing crashed, the effect simply never re-ran, holding the first render's `value` forever: the stale-closure bug from Chapter 8 wearing a hat. Fix it: restore `}, [value, delayMs]);` and remove the log line. Re-run and count the logs — one per keystroke plus the mount. House rule, restated: the dependency array is a confession, not a suggestion.

## Checklist

- [ ] `src/hooks/useLocalStorage.ts` is generic over `T`, reads lazily once, and guards both the read and the write with `try`/`catch`.
- [ ] `src/hooks/useDebounced.ts` lists `[value, delayMs]` and its cleanup cancels the previous timer.
- [ ] `WordSearch` behaves identically: type, pause, filter; refresh restores the query; "Recent:" shows the last five settled terms.
- [ ] One hook serves two consumers — `useLocalStorage<string>` and `useLocalStorage<string[]>` in the same file, no duplicated state.
- [ ] Profiler "before" and "after" recordings both show 7 commits for typing `crane`, with matching render reasons.
- [ ] You broke the deps array on purpose, saw exactly one effect log and a frozen filter, then fixed it and explained the lie out loud.
- [ ] `npx tsc --noEmit` passes with zero errors.

## Debugging Challenge

A teammate wants a compact header for mobile and refactors `WordSearch`. Their symptom report: the page loads fine in full mode; the moment the user flips the settings toggle to compact, the screen goes blank and the console erupts. Diagnose before reading the Answer Key.

```tsx
// src/components/WordSearch.tsx — the teammate's compact refactor
import { useLocalStorage } from "../hooks/useLocalStorage";
import { useDebounced } from "../hooks/useDebounced";
import { words } from "../data/words";

export default function WordSearch({ compact }: { compact: boolean }) {
  const [query, setQuery] = useLocalStorage<string>("wordseek:query", "");

  if (compact) {
    // Compact mode: just the headline, no search box at all.
    return <p className="compact-note">Search is collapsed in compact mode.</p>;
  }

  const debouncedQuery = useDebounced(query, 300);
  const visible = words.filter((w) =>
    w.word.toLowerCase().includes(debouncedQuery.trim().toLowerCase()),
  );

  return (
    <section className="search">
      <input
        type="search"
        aria-label="Search words"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <ul className="results">
        {visible.map((w) => (
          <li key={w.id}>
            <strong>{w.word}</strong>
            <span> — {w.hint}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
```

```text
Uncaught Error: Rendered fewer hooks than expected. This may be caused by an accidental early return statement.
    at updateWorkInProgressHook (react-dom-client.development.js)
    at renderWithHooks (react-dom-client.development.js)
    at beginWork (react-dom-client.development.js)
```

Answer before reading on: Why does the *first* render succeed and a *later* one fail? Which hook vanished between renders, and how many state slots did it carry? Why does the error say "fewer" rather than "changed"? What is the minimal, contract-respecting fix?

## Stretch Goals

1. **Guard the contract at build time.** Run `npx eslint src/hooks src/components` and confirm the `react-hooks/rules-of-hooks` rule flags a conditional hook call — then try to sneak one past it and watch it fail.
2. **Test the hooks alone.** With Testing Library's `renderHook`, `act`, and `vi.useFakeTimers()`, prove `useDebounced` coalesces a burst: set the value three times within the delay, assert the inner state changed exactly once.
3. **A third customer.** Extract a `useDocumentTitle(title: string)` hook and use it in two components. If you must change a caller to satisfy the hook, the contract was wrong — fix the contract, not the callers.

## Self-Assessment

| Score | What it looks like |
| --- | --- |
| 1 | I copied code out of the component, the app broke or behavior changed, and I could not say why. |
| 2 | The hooks work, but my "after" recording differs from "before" and I assume that is fine. |
| 3 | Surgery complete: same behavior, same commit count, both hooks reused with different `T`s. |
| 4 | I can state the hook contract from memory and caught the lying dependency array by its console signature before reading the key. |
| 5 | I can teach the procedure — copy state, copy effects, copy handlers, rename, move, wire — and name a case where extraction should NOT happen, with reasons. |

## Answer Key

### Debugging Challenge — diagnosis and fix

**Diagnosis.** The hook contract is: same hooks, same order, every render, top level only. On the first render `compact` is `false`, so React runs `useLocalStorage` (two `useState` slots and one `useEffect` inside it) *and* `useDebounced` (one `useState`, one `useEffect`). On the render where `compact` becomes `true`, the early `return` fires before `useDebounced` is called — two fewer `useState` calls and one fewer `useEffect` than the previous render. React's hook bookkeeping is positional: slot 4 belonged to `useDebounced`'s `useState`, and now nothing fills it — hence "Rendered fewer hooks than expected", and hence the pointer at "an accidental early return statement", the most common way hooks silently vanish. React refuses to guess and throws; the screen goes blank because nothing caught the error (Chapter 17's blast doors exist for exactly this).

**The fix** — hooks never move below a conditional return. The UI decision stays; only its position changes:

```tsx
// src/components/WordSearch.tsx — FIXED: hooks first, branch last
import { useLocalStorage } from "../hooks/useLocalStorage";
import { useDebounced } from "../hooks/useDebounced";
import { words } from "../data/words";

export default function WordSearch({ compact }: { compact: boolean }) {
  const [query, setQuery] = useLocalStorage<string>("wordseek:query", "");
  // Same call, every render — the handshake never skips a beat.
  const debouncedQuery = useDebounced(query, 300);

  if (compact) {
    return <p className="compact-note">Search is collapsed in compact mode.</p>;
  }

  const visible = words.filter((w) =>
    w.word.toLowerCase().includes(debouncedQuery.trim().toLowerCase()),
  );

  return (
    <section className="search">
      <input
        type="search"
        aria-label="Search words"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <ul className="results">
        {visible.map((w) => (
          <li key={w.id}>
            <strong>{w.word}</strong>
            <span> — {w.hint}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
```

Two honest notes. First, the fixed version debounces in compact mode too — a wasted timer per render, the accepted cost of the contract; if it ever matters, the *hook's effect body* can branch (effects may branch; hooks may not). Second, the lint rule `react-hooks/rules-of-hooks` flags the original at save time — production-grade from day one means linter on, warnings as errors. And there is no variant of "hooks sometimes" that works: a conditional *block* around a hook call is still a conditional hook call, because the handshake is positional, not logical.

### The Break It step, restated as the rule

The `[delayMs]` array broke behavior without breaking code — no exception, just a frozen filter. The dependency array is a confession: the effect body reads `value`, so it must list `value`. List less and React runs the effect with a stale capture; list more than you read and it re-runs too often — the two jaws of the dependency trap. Step 6's measurement would have caught it even without the log: the commit whys would show filtering lagging one keystroke behind the input.

### Step 6's numbers, explained

Why 7 commits for typing `crane`? One for the mount, five because each keystroke calls `setQuery`, and one for the debounce firing. React may batch rapid keystrokes on some machines, so 5–7 is the honest range; what must match is the before/after equality. The Profiler is the referee — the nurse's chart beats the surgeon's memory, which is the whole habit of measurement before optimization.
