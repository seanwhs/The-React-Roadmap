# Self-Assessment Rubrics

> [!NOTE]
> This section gives you a mirror, not a grade. Four rubrics — Explain it, Build it, Debug it, Ship it — describe what levels 1, 3 and 5 of each skill sound like and what evidence earns each score. Use them before a lab to place yourself and after a lab to check growth. A ten-question placement quiz with a full answer key locates you, and the routing table at the end sends each specific weakness to its repair station. The rubrics accompany all chapters (3 through 24) and Labs 1 through 12.

## How to score yourself

Score only 1, 3 or 5. A 2 means "better than 1, but read the 3 row again"; a 4 means "almost 5, read what 5 does that you skipped". Score with evidence, the way the gates work: a score you cannot back with an artifact — an explanation you gave out loud, a test run, a fixed bug — is a compliment, not an assessment. Be most suspicious of the row that sounds exactly like you. Read its evidence column and check that you actually hold the evidence.

## Explain it

| Score | What it sounds like | Evidence that earns it |
| --- | --- | --- |
| 1 | "UI is a function of state — it's the hook thing, right? You call setState and the page updates." | Cannot say what the equation forbids; uses "re-render" and "hook" as decoration; cannot walk through what happens after a click without hand-waving. |
| 3 | "The screen is a snapshot computed from state. A click queues an update, React re-runs my components, and applies the differences. I replace state, I never mutate it." | Explains UI = f(state) in their own words; walks a click through trigger, render and commit; can say why a mutated array failed to change the screen. |
| 5 | "Let me show you the bug this rule prevents, then the rule." Teaches each concept through the failure it stops. | Predicts what a given mutation, stale snapshot or missing key will break before running the code; connects purity, StrictMode's double-take and the reference-is-the-verdict into one coherent story. |

## Build it

| Score | What it sounds like | Evidence that earns it |
| --- | --- | --- |
| 1 | "I followed the lab and it works. Please don't ask me to change it." | The result matches the lab line for line; any modification breaks it; the gates were never run. |
| 3 | "I built the feature with the chapter's tools and ran the gates." | TaskTracker adds, toggles, filters and deletes with stable keys; the Effect Gate finds no violations; the test suite passes. |
| 5 | "I built past the brief, and I can defend every choice." | Adds undo or bulk actions through the reducer without breaking an invariant; derived data is computed, never duplicated; a reviewer holding the gates finds nothing. |

## Debug it

| Score | What it sounds like | Evidence that earns it |
| --- | --- | --- |
| 1 | "I changed things until the error went away. Mostly." | No reproduction step; the fix is a random permutation of edits; the same bug class returns in the next lab. |
| 3 | "I reproduced it, isolated the suspect, and made the smallest fix." | Can state one cause, one effect for the bug; the fix is minimal and the failing case now passes. |
| 5 | "I formed a hypothesis before touching the code, then proved it." | Writes the failing test first; confirms a mutation with the reference-is-the-verdict check; sweeps the rest of the codebase for the same bug class and reports what was found. |

## Ship it

| Score | What it sounds like | Evidence that earns it |
| --- | --- | --- |
| 1 | "It works on my machine." | Only the dev server was ever used; the console carries warnings; a production build has never been opened. |
| 3 | "I ran the Ship Checklist with the book open." | Build verified with the real `VITE_BASE`, `dist/404.html` present, deep-link test passed at least once. |
| 5 | "I run the gates unprompted; they have caught real problems." | Caught a subpath or secret issue before deploying; console screenshot clean on load; the stranger's-URL test is routine, not a rescue. |

## The placement quiz

Answer all ten questions from memory, in writing, before opening the answer key. Score one point per question. Eight or more: go straight to the capstone labs. Five to seven: run the drill sets your wrong answers point to. Fewer than five: re-read Chapters 5 through 8 before touching a lab — the render model is the foundation everything else stands on.

1. What does UI = f(state) forbid?
2. Why is "the reference is the verdict" the rule for every state update of an object or array?
3. When must you use a functional updater instead of `setCount(count + 1)`?
4. What do keys in a list actually do?
5. What does an effect's cleanup do, and what breaks without it?
6. What does a Status union (`"idle" | "loading" | "success" | "error"`) buy you over two booleans?
7. Your app works at `localhost` and renders a blank page at `https://you.github.io/repo/`. What broke?
8. When does `memo` actually pay?
9. What does a reducer defend that scattered setters do not?
10. What must a ship gate require before anything is deployed?

## Answer key

1. It forbids the UI from owning truth. The view is a pure function of state and props: no side effects during render, no network calls, no DOM writes, and no derived data stored as a second copy. If the screen shows something state does not know, the equation has been broken somewhere upstream.
2. React decides whether anything changed by comparing references with `Object.is`. Mutating an array in place keeps the reference, so the verdict is "nothing changed" and the screen keeps showing the old world. Updates must hand React a new reference; contents alone never count. The reference is the verdict.
3. When the next value depends on the previous one, especially when several updates queue inside one event handler. `count` inside the handler is a snapshot from the render that handled the event, so two calls compute from the same number. The updater form queues an instruction against the latest value instead.
4. Keys are how the diff identifies rows between renders. React matches old and new elements by key to decide what to reuse, move or discard. A stable id keeps DOM state — focus, selection, animation — attached to the right data; an index key renames identities when the array shifts, so state hops rows.
5. Cleanup undoes the setup: aborts the fetch, disconnects the listener, clears the timer. React runs it before every re-run of the effect and again at unmount. Without it, setups stack: duplicate subscriptions fire events repeatedly, timers multiply, and a stale response can overwrite a fresh one.
6. Two booleans can encode combinations that cannot be drawn (`loading` and `error` together) and miss the "nothing asked yet" case entirely. A Status union makes every state legal and visible: the four values cover the whole world, TypeScript forces every branch to be handled, and no impossible mixture can compile.
7. The app was built and routed as if it lived at the domain root, but it lives under `/repo/`. Asset URLs point at root `/assets/` and 404; the router was never given a `basename`, so it cannot match the repo prefix; and static hosting needs `dist/404.html` to serve deep links. All three are one-line fixes.
8. When measurement says so: a component re-renders often, renders expensively, and receives identical props. `memo` trades comparison cost for skipped renders and adds caching traps, so it pays only when the arithmetic favors it. Measured before memoized — never as a first resort.
9. A single door. Every cart change passes through the reducer, so the invariants (qty within 1..stock, no duplicate lines, never negative) are enforced in exactly one place no caller can bypass. Scattered setters let each call site invent its own rules, and one forgetful caller breaks the world.
10. Evidence, not intention: `tsc -b` clean, tests green, a production build opened with the real `VITE_BASE`, `dist/404.html` present, `basename` wired, no secrets in client code, console clean on load, and a stranger's-URL test through a deep link.

## Choose your next lab

Find the symptom that keeps coming back; the right column is your repair station. Repeat the remedy until you can explain the fix without looking. Labs follow the chapters in order: Lab 1 components, Lab 2 state, Lab 3 lists, Lab 4 effects, Lab 5 data, Lab 6 custom hooks, Lab 7 refs and memo, Lab 8 routing, Lab 9 shared state and forms, Lab 10 TypeScript, Lab 11 error boundaries, Lab 12 the capstone.

| What keeps going wrong | Where to repeat |
| --- | --- |
| Handlers read yesterday's state; counters and drafts lag one step | Crime Scene 1, Drill Set 2, Lab 2 |
| You changed the data; the screen did not move | Crime Scene 2, Drill Set 2 code-fixes, Chapter 6 |
| Effects double-fire, fetch races, or never stop | Crime Scene 3, Drill Set 4, Labs 4 and 5 |
| Rows trade state after a delete or reorder | Crime Scene 4, Drill Set 3, Lab 3 |
| You can only explain your code by reading it aloud verbatim | The Explain-it rubric, Drill Sets 1 and 2 short answers |
| Forms freeze, shout on every keystroke, or lose focus | The Forms Gate, Drill Set 6, Lab 9 |
| Cart invariants break: negative qty, duplicate lines | The Cart Action Design Worksheet, Drill Set 6, Lab 9 |
| Type errors fight you instead of helping | Drill Set 7, Chapters 16 and 17, Lab 10 |
| Blank page or 404 after deploying | Crime Scene 5, the Ship Checklist, Drill Set 8, Lab 8 |
| Slow lists and wasteful re-renders | Drill Set 5, Lab 7, Chapter 12 |
