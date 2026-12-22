# Lab 11 · TypeScript Migration: Unions Take Command

This lab performs **Chapter 16 · TypeScript: The Free Pair-Programmer** as surgery on a living file. The patient is a catalog list running on the boolean pile — `isLoading` plus `hasError` plus an `items` array: eight boolean combinations, five of them illegal. You will migrate it to a `Status<T>` union one step at a time, running `npx tsc --noEmit` after every step so the compiler narrates the migration, then generalize the fetch machine into a typed `useList<T>` hook. The Answer Key lists the exact compile errors each intermediate step must produce — if yours match, the migration is faithful; if not, the compiler has found a real divergence between what you think the code says and what it says.

## The Target

- `src/lib/status.ts` — the canonical `Status<T>` union: `idle`, `loading`, `success` (carrying the data), `error` (carrying a message). Illegal states are *unrepresentable* — there is no way to say "loading and errored at once".
- `src/components/ProductList.tsx` — same behavior as before, but the render path is an exhaustive `switch` guarded by a **never-check**, so a future variant cannot slip through unhandled.
- `src/hooks/useList.ts` — the Lab 6 fetch machine, now generic: `useList<Product>` returns `Status<Product[]>`; the same hook returns `Status<Country[]>` for Lab 8's data with zero changes.
- Support files (`products.ts`, `fakeCatalog.ts`, `format.ts`), and the proof: a clean `npx tsc --noEmit` at the end, plus the Break It step where one forgotten variant turns the compiler into the loudest reviewer on the team.

## The Concept

Four questions from Chapter 16:

- **What** is a discriminated union? One type with a literal tag field (`state`) whose value decides what *else* the object carries — `success` carries `data`, `error` carries `message`. Reading `status.data` without first checking the tag is a compile error, not a code-review comment.
- **Why** does the union beat booleans? Booleans multiply lies. Three flags promise eight combinations; the app's real states are four. The other four are unrepresentable in the union: the compiler refuses to say what the state machine cannot be.
- **When** to migrate? When a set of booleans describes *phases* of one thing (a request, a save, a connection) and at least one code path reacts differently per phase. When not: two truly independent flags (a checkbox and a modal) stay booleans.
- **How** does the migration stay safe? Incrementally, with `npx tsc --noEmit` after every step — the compiler is the checklist. Delete the old state, let the errors enumerate every place that misses it, fix in file order, and finish with an exhaustive `switch` whose `default` assigns to `never`: add a variant tomorrow and the build fails at compile time, pointing at the one function you forgot.

![Diagram: the status machine — four legal states, legal transitions only](assets/d-status-machine.png)

## Time & Prerequisites

Honest estimate: **35–45 minutes** — about half of it reading compiler output, which is the point.

You need:

- A Vite `react-ts` project (Labs 1–9 qualify) with TypeScript 5.x in strict mode — the standard template already is.
- Lab 6's fetch machine and Chapter 8's abort discipline — this lab re-homes them into `useList<T>`.
- Lab 9's `products.ts` is reprinted in Step 1, so this lab stands alone outside DevDeals too.

## The Work

### Step 1 · The patient, pre-op

Create the support files, then the component in its "before" form. Run `npx tsc --noEmit` — expect silence. That silence is the baseline the migration must return to.

```ts
// src/data/products.ts — canonical DevDeals schema and seed
export type Product = {
  id: string;
  name: string;
  priceCents: number;
  category: "audio" | "peripherals" | "displays" | "power";
  stock: number;
  rating: number;
  blurb: string;
};

export const products: Product[] = [
  { id: "d-101", name: "Aeronaut Wireless Mouse", priceCents: 4900, category: "peripherals", stock: 23, rating: 4.6, blurb: "Silent clicks, six buttons, and a glide that outlasts the workday." },
  { id: "d-102", name: "Pulsar Studio Headphones", priceCents: 18900, category: "audio", stock: 8, rating: 4.8, blurb: "Studio-grade drivers with a headband that forgets it is there." },
  { id: "d-103", name: "Lumen 27\" 4K Display", priceCents: 62900, category: "displays", stock: 3, rating: 4.5, blurb: "A 27-inch 4K panel calibrated for code and color both." },
  { id: "d-104", name: "Volt 100W GaN Charger", priceCents: 7900, category: "power", stock: 41, rating: 4.7, blurb: "One charger, two USB-C ports, a hundred watts of patience." },
  { id: "d-105", name: "Aeronaut Keyboard Pro", priceCents: 15900, category: "peripherals", stock: 12, rating: 4.4, blurb: "Mechanical keys with a sound you can mute and a feel you cannot." },
  { id: "d-106", name: "Pulsar Buds Mini", priceCents: 9900, category: "audio", stock: 30, rating: 4.2, blurb: "The little sibling of the Studio pair — small case, big battery." },
];
```

```ts
// src/lib/fakeCatalog.ts — a local stand-in for the real catalog API
import { products, type Product } from "../data/products";

export function fakeFetchProducts(signal: AbortSignal): Promise<Product[]> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve([...products]), 600);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    });
  });
}
```

```ts
// src/lib/format.ts — money formats at the edge, from integer cents
const sgd = new Intl.NumberFormat("en-SG", { style: "currency", currency: "SGD" });

export function formatPrice(cents: number): string {
  return sgd.format(cents / 100);
}
```

```tsx
// src/components/ProductList.tsx — BEFORE: the boolean pile
import { useEffect, useState } from "react";
import { fakeFetchProducts } from "../lib/fakeCatalog";
import { formatPrice } from "../lib/format";
import type { Product } from "../data/products";

export default function ProductList() {
  const [items, setItems] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setHasError(false);
    fakeFetchProducts(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setItems(data);
          setIsLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setHasError(true);
        setErrorMessage(err instanceof Error ? err.message : "Something went wrong.");
        setIsLoading(false);
      });
    return () => controller.abort();
  }, []);

  if (isLoading) {
    return <p className="hint">Loading the catalog.</p>;
  }
  if (hasError) {
    return <p className="error">Could not load the catalog: {errorMessage}</p>;
  }
  if (items.length === 0) {
    return <p className="hint">The catalog is empty.</p>;
  }
  return (
    <ul className="product-list">
      {items.map((p) => (
        <li key={p.id}>
          <span>{p.name}</span>
          <span>{formatPrice(p.priceCents)}</span>
        </li>
      ))}
    </ul>
  );
}
```

Render it from `App.tsx` and watch it work: a brief loading line, then six products. It works — it just lies about its shape: nothing stops a future edit from setting `isLoading` and `hasError` true together.

### Step 2 · Declare the union, then cut the old state

```ts
// src/lib/status.ts — the canonical status machine, generic over its payload
export type Status<T> =
  | { state: "idle" }
  | { state: "loading" }
  | { state: "success"; data: T }
  | { state: "error"; message: string };
```

Now the amputation: in `ProductList.tsx`, delete the four `useState` declarations and put one in their place, with the import:

```tsx
// src/components/ProductList.tsx — replace the four useState lines with:
import { useEffect, useState } from "react";
import type { Status } from "../lib/status";

const [status, setStatus] = useState<Status<Product[]>>({ state: "idle" });
```

Run `npx tsc --noEmit`. **Expect twelve errors** — one per deleted reference, the compiler doing your work order. Fix nothing yet; confirm your list matches the Answer Key's twelve.

### Step 3 · Rewire the effect — and meet TS2322 on purpose

First, the instinctive wrong turn — write it deliberately so the error is yours to keep:

```tsx
// BREAK IT — src/components/ProductList.tsx, first line of the effect:
setStatus("loading"); // the instinct: a string!
```

```text
src/components/ProductList.tsx: error TS2322: Type '"loading"' is not assignable to type 'Status<Product[]>'.

Found 1 error in src/components/ProductList.tsx
```

The union is not a set of strings — it is a set of *objects* with a literal tag. Fix the whole effect in the union's vocabulary:

```tsx
// src/components/ProductList.tsx — the effect, rewired (replace the whole useEffect)
useEffect(() => {
  const controller = new AbortController();
  setStatus({ state: "loading" });
  fakeFetchProducts(controller.signal)
    .then((data) => {
      if (controller.signal.aborted) return; // a cancelled fetch may still resolve
      setStatus({ state: "success", data });
    })
    .catch((err: unknown) => {
      if (controller.signal.aborted) return;
      setStatus({
        state: "error",
        message: err instanceof Error ? err.message : "Something went wrong.",
      });
    });
  return () => controller.abort();
}, []);
```

Notice what vanished: the reset dance, the two `setIsLoading(false)` calls, the three-flag bookkeeping. Each `setStatus` *replaces the whole state* — the machine moves from state to state; it never smears. `npx tsc --noEmit`: six errors remain, all in the JSX.

### Step 4 · Narrow or fail: the render path

One more deliberate error to keep. In the JSX, try to read the data directly:

```tsx
// BREAK IT — try this return at the bottom of the component first:
return <p>{status.data.length} products</p>;
```

```text
src/components/ProductList.tsx: error TS2339: Property 'data' does not exist on type 'Status<Product[]>'.
  Property 'data' does not exist on type '{ state: "idle"; }'.
```

The compiler refuses because `idle`, `loading`, and `error` have no `data`. The fix is *narrowing* — check the tag, and inside the check the type grows the payload. The clean shape is an exhaustive `switch` in a helper, closed by the never-check:

```tsx
// src/components/ProductList.tsx — add above the component (replacing the JSX ifs)
import type { Status } from "../lib/status";

function renderStatus(status: Status<Product[]>) {
  switch (status.state) {
    case "idle":
      return <p className="hint">The catalog opens on its own.</p>;
    case "loading":
      return <p className="hint">Loading the catalog.</p>;
    case "success":
      return (
        <ul className="product-list">
          {/* status is narrowed here: data exists, because state is "success" */}
          {status.data.map((p) => (
            <li key={p.id}>
              <span>{p.name}</span>
              <span>{formatPrice(p.priceCents)}</span>
            </li>
          ))}
        </ul>
      );
    case "error":
      return <p className="error">Could not load the catalog: {status.message}</p>;
    default: {
      // The never-check: if a variant is unhandled, this line does not compile.
      const exhausted: never = status;
      throw new Error(`Unhandled status: ${JSON.stringify(exhausted)}`);
    }
  }
}
```

The component body ends with:

```tsx
  return <section className="page">{renderStatus(status)}</section>;
```

`npx tsc --noEmit` — silence again, the halfway milestone. Run the app: same behavior as Step 1.

### Step 5 · Extract `useList<T>`, the generic fetch machine

The effect is now machine-shaped and product-flavored. Generalize it:

```ts
// src/hooks/useList.ts — the Lab 6 fetch machine, generic over what it fetches
import { useEffect, useState } from "react";
import type { Status } from "../lib/status";

export type ListFetcher<T> = (signal: AbortSignal) => Promise<T[]>;

export function useList<T>(fetchList: ListFetcher<T>): Status<T[]> {
  const [status, setStatus] = useState<Status<T[]>>({ state: "idle" });

  useEffect(() => {
    const controller = new AbortController();
    setStatus({ state: "loading" });
    fetchList(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setStatus({ state: "success", data });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setStatus({
          state: "error",
          message: err instanceof Error ? err.message : "Something went wrong.",
        });
      });
    return () => controller.abort();
    // The fetcher's identity must be stable — useCallback in the caller.
  }, [fetchList]);

  return status;
}
```

```tsx
// src/components/ProductList.tsx — the component shrinks to a caller
import { useCallback } from "react";
import { useList } from "../hooks/useList";
import { fakeFetchProducts } from "../lib/fakeCatalog";

export default function ProductList() {
  const loadProducts = useCallback(
    (signal: AbortSignal) => fakeFetchProducts(signal),
    [],
  );
  const status = useList(loadProducts);
  return <section className="page">{renderStatus(status)}</section>;
}
```

`useCallback` is not decoration: with the fetcher in the dependency array, a fresh function identity every render would re-run the effect every render — the dependency trap from Chapter 8. Stable identity, honest array. `npx tsc --noEmit`, then `npm run dev`: identical behavior, and tomorrow Country Explorer imports the same hook — `useList(loadCountries)` returns `Status<Country[]>` untouched. That is a generic you actually need.

### Step 6 · Break It: the never-check earns its salary

Pretend next quarter's feature: "silent refresh." Add the variant to `src/lib/status.ts`:

```ts
// BREAK IT — src/lib/status.ts, add a fifth variant:
export type Status<T> =
  | { state: "idle" }
  | { state: "loading" }
  | { state: "refreshing" } // the new variant — but who renders it?
  | { state: "success"; data: T }
  | { state: "error"; message: string };
```

Touch nothing else. `npx tsc --noEmit`:

```text
src/components/ProductList.tsx: error TS2322: Type '{ state: "refreshing"; }' is not assignable to type 'never'.

Found 1 error in src/components/ProductList.tsx
```

(Line numbers vary with your file; the message does not.) One error, pointing at the `default` branch of the one function that forgot. Without the never-check, `"refreshing"` would slip through `tsc` silently, the switch would fall through, and the page would go blank with no console error to explain why. Fix: add `case "refreshing": return <p className="hint">Refreshing.</p>;` above the `default` (or remove the variant), and confirm `tsc` is quiet again. The check turns "forgot to handle a state" from a blank screen into a compile error.

## Checklist

- [ ] `src/lib/status.ts` exports `Status<T>` with exactly four variants, payloads only where they belong.
- [ ] The migration ran `npx tsc --noEmit` after every step, and your Step 2 error list matched the Answer Key's twelve.
- [ ] You wrote `setStatus("loading")` and un-narrowed `status.data` on purpose, and can explain both errors from memory.
- [ ] `renderStatus` is an exhaustive switch with a never-check, and `tsc` is silent at the end.
- [ ] `useList<T>` is generic, aborts on unmount, refuses to speak after abort, and takes a `useCallback`-stable fetcher.
- [ ] You added a `"refreshing"` variant on purpose, received the `not assignable to type 'never'` error, and fixed it by handling or removing the variant.
- [ ] The app behaves exactly as before the migration — same loading line, same six products, same prices.

## Debugging Challenge

A teammate needs a "refresh" feature, hits the Step 6 blank screen *without* any compile error, and ships anyway. Their `renderStatus` — one change from yours:

```tsx
// BREAK IT — the teammate's renderStatus
function renderStatus(status: Status<Product[]>) {
  switch (status.state) {
    case "idle":
      return <p className="hint">The catalog opens on its own.</p>;
    case "loading":
      return <p className="hint">Loading the catalog.</p>;
    case "success":
      return (
        <ul className="product-list">
          {status.data.map((p) => (
            <li key={p.id}>
              <span>{p.name}</span>
              <span>{formatPrice(p.priceCents)}</span>
            </li>
          ))}
        </ul>
      );
    case "error":
      return <p className="error">Could not load the catalog: {status.message}</p>;
  }
}
```

They added `{ state: "refreshing" }` to the union and a "Refresh" button that dispatches `setStatus({ state: "refreshing" })`. Their report: `npx tsc --noEmit` passes clean; clicking Refresh blanks the product section; the console shows nothing; the products never come back, no matter how many times they click. Diagnose before reading the Answer Key: why does the compiler stay silent? What does the switch *return* for `"refreshing"`, and what does React render for that value? Why does clicking twice not restore the products — where is the state machine stuck? Write the fix and state the house rule the never-check encodes.

## Stretch Goals

1. **Illegal transitions.** Write `transition(prev: Status<T>, next: Status<T>): Status<T>` that forbids `idle → success` and `error → success` without an intermediate `loading`, throwing with a message naming both states. Wire it into `useList` and add a Vitest test per forbidden edge.
2. **The union goes international.** Point a second component at `useList<Country>` with Lab 8's countries file. If you copy-pasted logic instead of parameterizing, the generic was not generic enough — fix the hook, not the caller.
3. **Discriminate harder.** Add `startedAt: number` on `loading` and `endedAt: number` on `success`, and render "loaded in 612 ms" in dev mode. The tag field already narrows the shape — payloads ride along for free.

## Self-Assessment

| Score | What it looks like |
| --- | --- |
| 1 | The union compiles, but I fixed errors by deleting the lines that complained. |
| 2 | Migration works; I cannot say what `not assignable to type 'never'` protected me from. |
| 3 | Full migration with tsc quiet at each milestone, exhaustive switch, never-check intact, `useList<T>` generic. |
| 4 | I can list the twelve Step 2 errors by name from memory, and I caught the silent-blank bug as a missing never-check. |
| 5 | I can teach when a union beats booleans, demonstrate the compile error of an unhandled variant, and defend "illegal states unrepresentable" to a skeptic. |

## Answer Key

### The exact compile errors, step by step

All commands are `npx tsc --noEmit`. Line and column numbers depend on your file — the *messages, codes, and counts* are the contract.

**Step 2** (union declared, four `useState` lines replaced, nothing else touched) — **12 errors, all `TS2304`**, printed in file order:

```text
src/components/ProductList.tsx: error TS2304: Cannot find name 'setIsLoading'.    (effect, setIsLoading(true))
src/components/ProductList.tsx: error TS2304: Cannot find name 'setHasError'.     (effect, setHasError(false))
src/components/ProductList.tsx: error TS2304: Cannot find name 'setItems'.        (.then callback)
src/components/ProductList.tsx: error TS2304: Cannot find name 'setIsLoading'.    (.then callback, second use)
src/components/ProductList.tsx: error TS2304: Cannot find name 'setHasError'.     (.catch callback)
src/components/ProductList.tsx: error TS2304: Cannot find name 'setErrorMessage'. (.catch callback)
src/components/ProductList.tsx: error TS2304: Cannot find name 'setIsLoading'.    (.catch callback, second use)
src/components/ProductList.tsx: error TS2304: Cannot find name 'isLoading'.       (first JSX guard)
src/components/ProductList.tsx: error TS2304: Cannot find name 'hasError'.        (second JSX guard)
src/components/ProductList.tsx: error TS2304: Cannot find name 'errorMessage'.    (the error paragraph)
src/components/ProductList.tsx: error TS2304: Cannot find name 'items'.           (items.length === 0)
src/components/ProductList.tsx: error TS2304: Cannot find name 'items'.           (items.map)

Found 12 errors in src/components/ProductList.tsx
```

Each error also prints a code frame — the source line with a caret — which is how you tell the three `setIsLoading` hits apart. Twelve is the diagnostic: fewer means your "before" had fewer references; more means the old names leaked somewhere new.

**Step 3, first attempt** (`setStatus("loading")`): `error TS2322: Type '"loading"' is not assignable to type 'Status<Product[]>'.`

**Step 3, after rewiring the effect** — **6 errors, all `TS2304`**, all in the JSX: `isLoading`, `hasError`, `errorMessage`, `items` (twice — `items.length` and `items.map`). The effect's errors are gone because `setStatus({ state: ... })` compiles cleanly.

**Step 4, first attempt** (`status.data` without narrowing):

```text
src/components/ProductList.tsx: error TS2339: Property 'data' does not exist on type 'Status<Product[]>'.
  Property 'data' does not exist on type '{ state: "idle"; }'.
```

Read the second line carefully — TypeScript names the *first* member that lacks the property; it is not claiming `idle` is the whole union, it is showing the smallest proof that the access is unsafe. The switch's `case "success"` narrows, `status.data` compiles inside it, and `status.message` compiles inside `case "error"` for the same reason. **Steps 4 and 5 end with zero errors** — `Found 0 errors` is what a clean pass prints.

**Step 6** (the `"refreshing"` variant): `error TS2322: Type '{ state: "refreshing"; }' is not assignable to type 'never'.` Why this fires: inside `default`, every declared variant is already handled, so control-flow analysis has narrowed `status` down to the *leftovers*. Assigning a real value to `never` is always an error, by definition — `never` is the type of "this cannot happen", and you just proved it can.

### The final typed files, complete

`src/lib/status.ts` is exactly the four-variant union from Step 2. `src/hooks/useList.ts` and `src/components/ProductList.tsx` are exactly Steps 5 and 4's listings — the generic hook with the `useCallback`-stable fetcher in its honest dependency array, and the exhaustive switch with the never-check. If your files disagree with those listings, the listings win: `npx tsc --noEmit` printing `Found 0 errors` plus the app showing the same six products is the acceptance test.

### Debugging Challenge — diagnosis and exact fix

**Diagnosis, in three beats.** First, why is the compiler silent? The teammate deleted the `default` branch — the never-check. A switch *without* a never-check is not exhaustive to TypeScript: a switch is a series of optional ifs, and an unhandled variant matches no `case`. Nothing references `never`, so nothing can fail to compile — exhaustiveness is not a property a switch has; it is a property you must make *fail loudly when violated*.

Second, what does the switch return for `"refreshing"`? No case matches, so it evaluates to `undefined`. React renders `undefined` as *nothing*: the surrounding section stays, its content vanishes — the blank product area, with no console error, because rendering nothing is not an error; it is an honest answer to an unhandled question.

Third, why do repeated clicks never restore the products? Nothing ever *leaves* `"refreshing"`: the button sets it, but `useList`'s effect runs only on mount or when `fetchList` changes, and no code path maps `"refreshing"` back to a fetch. The state machine is stuck in a state with no exit.

**The exact fix, two parts.** Part 1 — make the compiler loud again and handle the variant (or remove it if the feature is postponed):

```tsx
// src/components/ProductList.tsx — fix 1: restore the never-check, handle the variant
    case "refreshing":
      return <p className="hint">Refreshing.</p>;
    default: {
      const exhausted: never = status;
      throw new Error(`Unhandled status: ${JSON.stringify(exhausted)}`);
    }
```

Part 2 — the *real* refresh feature needs a transition, not a terminal state. "Refresh" is not a state; it is a trip back through `loading`. Add a counter the effect honestly depends on:

```ts
// src/hooks/useList.ts — the corrected exit: a refresh counter in the deps
export function useList<T>(
  fetchList: ListFetcher<T>,
): { status: Status<T[]>; refresh: () => void } {
  const [status, setStatus] = useState<Status<T[]>>({ state: "idle" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setStatus({ state: "loading" });
    fetchList(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setStatus({ state: "success", data });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setStatus({
          state: "error",
          message: err instanceof Error ? err.message : "Something went wrong.",
        });
      });
    return () => controller.abort();
  }, [fetchList, attempt]); // attempt is a dependency the effect honestly reads

  const refresh = () => setAttempt((a) => a + 1); // re-runs the effect: loading → success
  return { status, refresh };
}
```

The caller becomes `const { status, refresh } = useList(loadProducts);` and the Refresh button calls `refresh()`. (Keeping a `"refreshing"` variant is defensible — for showing a stale list while reloading — but the union still needs an exit path and the never-check still must be in place.) **The house rule:** every state the type system can express, the UI must be able to render — and the compiler, not the QA pass, is the enforcement mechanism. Delete the check and you have traded a compile error for a blank screen that ships.

### Why the wrong-turn errors are worth keeping

`TS2322` on `setStatus("loading")` and `TS2339` on `status.data` are the two errors you will meet most in union code, and both are the type system reading your mind correctly. The first says: this union is objects, not strings — build one. The second says: you are reading a payload you have not earned by narrowing. The production fix is never a cast (`as`) — it is the tag check you skipped. Every cast you don't write is a lie you don't tell the compiler.
