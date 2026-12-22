# Lab 4 · The Index-Key Crime Scene

Companion to Chapter 7 — *Lists, Keys & Conditional Rendering*. You are about to commit the crime the chapter warns against: render a list with `key={i}`, type state into a row, delete its neighbor, and watch that state hop to the wrong row while the console says nothing. Then you will work the case like a forensic examiner — reproduce, isolate the diff's conclusion, fix with stable identities — and re-run until the hop is gone. Committing a crime in a controlled lab means you recognize the scene instantly when you meet it in someone else's code.

## The Target

A `NaughtyList` section on the TaskTracker screen that demonstrates, verifiably:

- Three rows (`alpha`, `beta`, `gamma`), each with a read-only text input and an editable note input.
- **The crime:** type a note in each row, click `delete first row`, and the notes stay with their *positions* — alpha's note now sits beside beta's label, beta's note beside gamma. The data moved; the typed text did not.
- **The fix:** change one prop (`key={i}` → `key={row.id}`), repeat the experiment, and the note follows its row — exactly one row leaves the DOM, nothing else is touched.
- **The warning:** a list rendered with no key at all, and the console warning it earns.
- A diff narration — before/after keys and the diff's conclusion, row by row — that you wrote yourself before the answer key.

## The Concept

**What** is a key? A stable identity the diff assigns to each element in a list — a name tag, not a prop you can read in the child and not a label for the user. **Why** does the diff need it? Because when a list changes, the diff must decide what each *position* now contains, and Chapter 5's third rule answers how: children are matched **by key, not by position**. Same key on both sides means "same row, patch what changed"; a key present before and absent after means "this row left — remove its node".

**Why** is `key={i}` a crime instead of a shortcut? Because an index is a property of the *position*, not of the *data*. While the list is append-only and rows never reorder, index keys match stable keys perfectly — and the crime stays dormant. The first reorder, filter, or middle-delete wakes it: the diff matches `key=0` to `key=0` and concludes "the row changed its text", when the truth is "the row left and another took its place". Any state living in the *nodes* (uncontrolled inputs, focus, CSS transitions) stays with the nodes, not the data.

**When** does the injury appear? The moment a mutation is not append-only — and uncontrolled DOM state is the most visible victim, which is why this lab's note inputs use `defaultValue`. **How** is the case worked? Forensics, three moves: **reproduce** the symptom on demand; **isolate** the diff's conclusion by writing the before/after key tables; **fix** by giving each row an identity from the data and re-running until the symptom is gone.

![Diagram: deleting an item with index keys vs stable IDs — two different diffs](assets/d-key-diff.png)

## Time & Prerequisites

**Time:** 25–35 minutes, including the write-it-out forensic narration.

**Prerequisites:** Lab 3 complete (TaskTracker v1 runs, and `src/components/` is your working directory). Chapter 7 read — this lab reproduces its `NaughtyList` exercise with the evidence spelled out.

## The Work

1. **Explain — identity versus position.** The whole lab turns on one question: when the list changes, does a given DOM node *belong* to the same row as before? Keys answer it. Indexes answer a different question — "which slot am I standing in" — and slot answers are worthless after a delete.

2. **See — the warning first.** React warns when a list has no keys at all. Create `src/components/NoKeys.tsx`, complete, and mount it in `App.tsx` above the `<h1>` with the usual import:

   ```tsx
   // src/components/NoKeys.tsx — EDUCATION ONLY: a list with no keys at all.
   const rows = ["alpha", "beta", "gamma"];

   export default function NoKeys() {
     return (
       <ul>
         {rows.map((row) => (
           <li>{row}</li>
         ))}
       </ul>
     );
   }
   ```

   Save and open the console. Expected warning:

   ```text
   Warning: Each child in a list should have a unique "key" prop.
   Check the render method of `NoKeys`.
       at li
       at NoKeys
       at App
   ```

   **Fix** by deleting the component from `App` — it is done teaching. The warning protects you from this lab's entire crime class; do not silence it by reflex.

3. **Build — commit the crime.** Create `src/components/NaughtyList.tsx`, complete, exactly as staged (note `key={i}`, and note that the note input uses `defaultValue` — DOM-held state is the lab's victim):

   ```tsx
   // src/components/NaughtyList.tsx — EDUCATION ONLY: commit the crime on purpose.
   import { useState } from "react";

   type Row = { id: string; text: string; note: string };

   const initialRows: Row[] = [
     { id: "r-1", text: "alpha", note: "" },
     { id: "r-2", text: "beta", note: "" },
     { id: "r-3", text: "gamma", note: "" },
   ];

   export default function NaughtyList() {
     const [rows, setRows] = useState<Row[]>(initialRows);

     const removeFirst = () => setRows((prev) => prev.slice(1)); // delete the first row

     return (
       <section>
         <ul>
           {rows.map((row, i) => (
             <li key={i}>
               <input value={row.text} readOnly />
               <input defaultValue={row.note} aria-label={`note for ${row.text}`} />
             </li>
           ))}
         </ul>
         <button onClick={removeFirst}>delete first row</button>
       </section>
     );
   }
   ```

   Mount it in `App.tsx` under the `<h1>`.

4. **See — reproduce the symptom.** Do this exactly, and record what you see:

   - Type `alpha note A` into the first row's note field, `beta note B` into the second's. Notes sit beside their own rows.
   - Click `delete first row` once. The data now holds `[beta, gamma]`.
   - **Observe the lie:** the row labeled beta shows the note `alpha note A`, and the row labeled gamma shows `beta note B`. The notes stayed with their *positions*; the texts moved. Reload, repeat, confirm the pattern.

   No console error appears at any point. That silence is the crime's signature: index keys silence the key warning while manufacturing a deeper lie.

5. **Break — isolate the diff, in writing.** Before fixing anything, work the case on paper. Write the before and after tables — children as the diff sees them:

   ```text
   BEFORE (3 children)          AFTER (2 children)
   position 0: key=0, "alpha"   position 0: key=0, "beta"
   position 1: key=1, "beta"    position 1: key=1, "gamma"
   position 2: key=2, "gamma"
   ```

   Narrate, position by position, what the diff must conclude — then compare with the key's full narration. **Question (answer in the key):** the diff sees "same key, same element type" at positions 0 and 1 — why does the note input's typed text *survive* at its old node even though `row.text` patched to a different value?

6. **Fix — stable identities.** Change exactly one prop in `NaughtyList` — and since the `i` becomes unread, drop it from the parameter list too:

   ```tsx
   {rows.map((row) => (
     <li key={row.id}>
       <input value={row.text} readOnly />
       <input defaultValue={row.note} aria-label={`note for ${row.text}`} />
     </li>
   ))}
   ```

   Reload, re-type the two notes, click `delete first row`: **the note follows its row** — beta's row shows `beta note B`, gamma's shows nothing yet, and alpha's row is simply gone.

7. **Teach — the reorder reflex.** Say the rule as one sentence: every row's `key` is a stable, unique identity from the *data* — the database ID, the generated UUID, the immutable code — never the array index, and never `Math.random()`, which re-rolls on every render and destroys the diff's ability to match anything. Then run the reflex on `NaughtyList`: type in a row, mutate a neighbor, check that state stayed with its row.

## Checklist

- [ ] The no-key list produced the exact console warning, and you removed the demo.
- [ ] The index-key crime reproduced: after deleting the first row, the notes sat beside the wrong labels.
- [ ] You wrote the before/after key tables and narrated the diff's conclusion *before* comparing with the key.
- [ ] The one-prop fix eliminated the hop, verified by re-typing notes and deleting again.
- [ ] After the fix, exactly one row's node left the DOM — the neighbors were patched, not rebuilt.
- [ ] You can state the reorder reflex from memory and apply it to any list you see.

## Debugging Challenge

A different symptom of the same family. A teammate's list has a `sort A–Z` button, and the report is: "sorting scrambles everyone's notes, every time." Here is the complete component:

```tsx
// src/components/SortCrime.tsx — reported: sorting scrambles the notes
import { useState } from "react";

type Row = { id: string; text: string; note: string };

const initialRows: Row[] = [
  { id: "r-1", text: "delta", note: "" },
  { id: "r-2", text: "alpha", note: "" },
  { id: "r-3", text: "charlie", note: "" },
];

export default function SortCrime() {
  const [rows, setRows] = useState<Row[]>(initialRows);

  const sortAlpha = () =>
    setRows((prev) => [...prev].sort((a, b) => a.text.localeCompare(b.text)));

  return (
    <section>
      <ul>
        {rows.map((row, i) => (
          <li key={i}>
            <input value={row.text} readOnly />
            <input defaultValue={row.note} aria-label={`note for ${row.text}`} />
          </li>
        ))}
      </ul>
      <button onClick={sortAlpha}>sort A to Z</button>
    </section>
  );
}
```

Type `note delta` into the first row's note field, click `sort A to Z`, and the note stays in the top row while delta's text drops to the bottom. Diagnose before reading the key: **write the before/after key tables for this reorder exactly as in step 5, state what the diff concludes at each position, give the fix, and name the one other detail in this component that is already correct (and easy to get wrong).**

## Stretch Goals

- **The phantom focus:** rebuild `NaughtyList` with the note inputs *controlled* (`value={row.note}` plus an `onChange` that updates that row in state, functional updater and all). Confirm the hop still happens with index keys — the injury is to the data-to-node mapping, not to any particular kind of state.
- **The random-key disaster:** change the fixed key to `key={crypto.randomUUID()}` and reload. Every render re-rolls every key, so the diff tears down and rebuilds every row on every update. Watch the note fields lose their text after any state change, then write the one-sentence rule this proves.
- **The honest list:** promote `NaughtyList` into TaskTracker proper — rows carry notes, an `onNoteChange` callback updates by ID, and a `sort A–Z` button works with stable keys. Verify with the reorder reflex.

## Self-Assessment

Core skill of this lab: **list identity — reasoning about what the diff matches, and fixing identity crimes forensically.**

| Score | What it sounds like |
| --- | --- |
| 1 | I fixed the key because the lab said so; I could not narrate what the diff concluded. |
| 2 | I can say why index keys fail on reorder or middle-delete, with the book open. |
| 3 | I wrote the before/after tables unaided and they matched the key's narration. |
| 4 | I predicted the debugging challenge's symptom from the code alone, including the `[...prev]` copy detail, before running it. |
| 5 | I can reproduce the crime from memory, narrate the diff position by position, and teach the stable-identity rule with both the delete and sort variants as evidence. |

## Answer Key

### The Debugging Challenge, diagnosed

**The before/after tables** — sorting `[delta, alpha, charlie]` A–Z produces `[alpha, charlie, delta]`:

```text
BEFORE (3 children)             AFTER (3 children)
position 0: key=0, "delta"      position 0: key=0, "alpha"
position 1: key=1, "alpha"      position 1: key=1, "charlie"
position 2: key=2, "charlie"    position 2: key=2, "delta"
```

**The diff's conclusion, position by position.** Every key exists on both sides, so the diff matches by key — and every key equals its position. Position 0: same element types, changed text child — "this row changed its text: delta → alpha"; a patch. Position 1: "alpha → charlie"; a patch. Position 2: "charlie → delta"; a patch. Three patches, zero removals, zero moves — *the diff's conclusion is that nothing left the list; every row changed its text in place*. The nodes were matched by position, so the note inputs (whose typed text lives in the nodes, courtesy of `defaultValue`) never moved — `note delta` stays in the top node while delta's text departs. Same crime as the delete, reorder flavor: the key must come from the data.

**The fix** — one prop, the same as the lab's:

```tsx
<li key={row.id}>
```

With stable keys the tables change shape: key r-1 sits at position 0 before and position 2 after, so the diff matches r-1 to r-1 *across the reorder* and moves the node — typed note and all — instead of patching three strangers. Position never enters the reasoning.

**The detail that is already correct:** the updater sorts a **copy** — `[...prev].sort(...)`. `Array.sort` mutates the array it is called on; sorting `prev` directly would mutate state in place, and the reference-is-the-verdict rule means React would see an unchanged reference and skip the update entirely (the mutation ghost). The spread copy is the detail that is easy to get wrong and is already right here.

### The crime, narrated — step 5's question answered

**Position 0.** Key 0 on both sides; same `li`, same input types. The diff concludes *same row, patched*: the text child changes `"alpha"` → `"beta"` (React updates the read-only input's value), and the note input is **left alone**. Why does the typed `alpha note A` survive? Because the note input is uncontrolled: `defaultValue` sets the node's value *once, at creation*, and React never re-applies it afterward — the node's current value lives in the DOM, outside React's ledger. "Patch what changed" has nothing to patch there, so the old node's typed text simply persists — now displayed beside beta's label.

**Position 1.** Same story: text patches `"beta"` → `"gamma"`, and the node keeps its typed `beta note B` — now beside gamma.

**Position 2.** Key 2 existed before and is absent after. The diff concludes *this row left*: React removes that node — which is why gamma's original node (and anything typed into it) vanishes.

**The verdict.** The diff's conclusion — "row 0 and row 1 changed their texts; row 2 died" — was *correct given the keys it was handed*. Index keys told the diff that identity means position, so it honestly believed no row left and two rows changed their text. The lie was in the evidence you gave it. With `key={row.id}`, the before side holds r-1, r-2, r-3 and the after side holds r-2, r-3: r-2 and r-3 match themselves (untouched — notes and all), r-1 is absent, and the conclusion is one removal — exactly the truth, at the cost of one prop.

### Step Questions, answered

**Step 2 — what is the warning protecting?** A keyless list makes the diff fall back to position matching with no identity at all — the index-key crime with the index never even consulted. The warning is a bug-class detector, not a style nag; the fix is always a stable identity, and if none exists in the data, generate one when the row is *created* (`crypto.randomUUID()` stored in the data — never computed during render).

**Step 6 — why drop the `i` from the parameter list?** With `key={row.id}`, the `i` goes unread, and the scaffold's strict TypeScript flags unused parameters. Removing it (`rows.map((row) => ...)`) is the honest cleanup: the parameter existed only to feed the crime.
