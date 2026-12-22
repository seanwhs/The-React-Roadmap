# Lab 9 · Design the Cart Before Building It (Worksheet Lab)

This lab is **Chapter 13 · Shared State: Context & useReducer** done in the right order: paper first, code second. The DevDeals cart is the most invariant-heavy state in the book — quantities that must never go negative, stock ceilings that hold no matter how fast the plus button is clicked, one truth in one place. You will fill an action-design worksheet that pins every action's payload, permissions, and invariants *before* any reducer exists, then implement `cartReducer` with discriminated unions and prove every invariant with table-driven Vitest tests. The chapter's verify goal — "No path reaches an illegal cart state. Show the tests." — is this lab's whole report card.

## The Target

- `src/data/products.ts` — the canonical DevDeals catalog (six seeds, integer-cents prices) plus the canonical `CartItem` type.
- `src/lib/cartReducer.ts` — a pure reducer over `CartState = CartItem[]`, four actions (`cart/add`, `cart/remove`, `cart/setQty`, `cart/clear`), typed as a discriminated union, defending three named invariants.
- `src/lib/cartReducer.test.ts` — a Vitest suite, including a table-driven clamp test and an immutability test, all green under `npm test`.
- The worksheet below, filled in by you, then compared against the completed version in the Answer Key.
- A small `CartBadge` component wired with `useReducer` so the machine is reachable from a real screen.

## The Concept

Four questions, tuned for reducers:

- **What** is an action-design worksheet? A table where each row *declares* an action before it exists: payload, the one state change it may make, the effects it is forbidden to touch, the invariant it defends. A contract the reducer then implements line by line.
- **Why** design on paper first? A reducer is a state machine, and state machines are cheapest to correct as sentences and most expensive to correct as bugs. The worksheet also settles scope: the reducer changes quantities — nothing else. Totals are computed at render from the catalog; money never flows through state arithmetic. One cause, one effect.
- **When** a reducer over a pile of setters? When the next state depends on the previous state *and* on rules — clamping, ceilings, removal. `useState` suits independent flags; a cart is rules all the way down.
- **How** does TypeScript enforce the design? Each union variant carries a literal `type` field — a **discriminated union** — so inside `case "cart/add"` the compiler narrows the payload to exactly what the worksheet row promised. The `default` branch holds a **never-check**: a fifth action invented later and forgotten here cannot compile.

Name the three invariants now; the worksheet and tests both refer to them by number:

- **I1 — bounded quantities.** Every `qty` is an integer in `1..stock`. Zero means "not in the cart" — a row with `qty: 0` is an illegal state, not a sad row.
- **I2 — no duplicates.** At most one row per `productId`; incrementing an existing row is how "add twice" is expressed.
- **I3 — honest no-ops.** When nothing should change, the reducer returns the *same array reference* — because the reference is the verdict, and a fake new reference makes the diff lie to itself.

![Diagram: the reducer cycle — action in, new state out, render follows](assets/d-reducer-cycle.png)

## Time & Prerequisites

Honest estimate: **40–45 minutes** — 10 worksheet, 15 reducer, 15 tests, 5 for the Break It round trip.

You need:

- A Vite `react-ts` project with Vitest configured (`npm install -D vitest`, `"test": "vitest"` in `package.json`).
- Chapter 6's functional-updater habit and the immutability rule (new arrays, new objects).
- No UI built yet — deliberately. The reducer and its tests come first; the screens inherit a machine that is already defended.

## The Work

### Step 1 · Fill the worksheet (paper before pixels)

The first row is worked as an example. Fill the remaining three rows in your own words — a sentence per cell, no code — and keep the file open while you write the reducer.

| Action | Payload | Allowed state change | Forbidden side effects | Invariant defended |
| --- | --- | --- | --- | --- |
| `cart/add` | `product: Product` (the whole record, so the reducer can read `stock` without trusting the caller) | Append `{ productId, qty: 1 }` if absent; otherwise increment the existing row by 1, clamped to `stock` | Must not touch totals, other rows, storage, or the network; must not mutate the input array | I1 (never past stock), I2 (increment, never a second row) |
| `cart/remove` | ? | ? | ? | ? |
| `cart/setQty` | ? | ? | ? | ? |
| `cart/clear` | ? | ? | ? | ? |

### Step 2 · The canonical data file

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

export type CartItem = { productId: string; qty: number };

export const products: Product[] = [
  {
    id: "d-101",
    name: "Aeronaut Wireless Mouse",
    priceCents: 4900,
    category: "peripherals",
    stock: 23,
    rating: 4.6,
    blurb: "Silent clicks, six buttons, and a glide that outlasts the workday.",
  },
  {
    id: "d-102",
    name: "Pulsar Studio Headphones",
    priceCents: 18900,
    category: "audio",
    stock: 8,
    rating: 4.8,
    blurb: "Studio-grade drivers with a headband that forgets it is there.",
  },
  {
    id: "d-103",
    name: "Lumen 27\" 4K Display",
    priceCents: 62900,
    category: "displays",
    stock: 3,
    rating: 4.5,
    blurb: "A 27-inch 4K panel calibrated for code and color both.",
  },
  {
    id: "d-104",
    name: "Volt 100W GaN Charger",
    priceCents: 7900,
    category: "power",
    stock: 41,
    rating: 4.7,
    blurb: "One charger, two USB-C ports, a hundred watts of patience.",
  },
  {
    id: "d-105",
    name: "Aeronaut Keyboard Pro",
    priceCents: 15900,
    category: "peripherals",
    stock: 12,
    rating: 4.4,
    blurb: "Mechanical keys with a sound you can mute and a feel you cannot.",
  },
  {
    id: "d-106",
    name: "Pulsar Buds Mini",
    priceCents: 9900,
    category: "audio",
    stock: 30,
    rating: 4.2,
    blurb: "The little sibling of the Studio pair — small case, big battery.",
  },
];
```

### Step 3 · The action union, then the reducer

The union first — it *is* the worksheet, typed:

```ts
// src/lib/cartReducer.ts — the worksheet, typed
import type { Product } from "../data/products";
import type { CartItem } from "../data/products";

export type CartState = CartItem[];

export type CartAction =
  | { type: "cart/add"; product: Product }
  | { type: "cart/remove"; productId: string }
  // stock rides with the action: the reducer may only trust its arguments.
  | { type: "cart/setQty"; productId: string; qty: number; stock: number }
  | { type: "cart/clear" };
```

Then the reducer, one case per worksheet row, added exactly in this order:

```ts
// src/lib/cartReducer.ts — the machine the worksheet described
export function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case "cart/add": {
      if (action.product.stock <= 0) {
        return state; // an empty shelf contributes nothing to a cart
      }
      const existing = state.find((i) => i.productId === action.product.id);
      if (!existing) {
        return [...state, { productId: action.product.id, qty: 1 }];
      }
      // Increment, clamped: the 4th Lumen (stock 3) is refused at the door.
      const nextQty = Math.min(existing.qty + 1, action.product.stock);
      if (nextQty === existing.qty) {
        return state; // already at stock: honest no-op (I3)
      }
      return state.map((i) =>
        i.productId === action.product.id ? { ...i, qty: nextQty } : i,
      );
    }
    case "cart/remove": {
      const removed = state.filter((i) => i.productId !== action.productId);
      // Absent id: same reference, no fake change (I3).
      return removed.length === state.length ? state : removed;
    }
    case "cart/setQty": {
      const existing = state.find((i) => i.productId === action.productId);
      if (!existing) {
        return state; // unknown id: no-op, not a crash (I3)
      }
      if (action.qty <= 0) {
        // Zero means "not in the cart" — one cause, one effect.
        return state.filter((i) => i.productId !== action.productId);
      }
      // Floor first (quantities are integers), then clamp into 1..stock (I1).
      const clamped = Math.max(1, Math.min(action.stock, Math.floor(action.qty)));
      if (clamped === existing.qty) {
        return state;
      }
      return state.map((i) =>
        i.productId === action.productId ? { ...i, qty: clamped } : i,
      );
    }
    case "cart/clear": {
      return state.length === 0 ? state : [];
    }
    default: {
      // The never-check: a forgotten action cannot compile past this line.
      const never: never = action;
      throw new Error(`Unknown cart action: ${JSON.stringify(never)}`);
    }
  }
}
```

> [!IMPORTANT]
> The reducer is **pure**: no `fetch`, no `localStorage`, no `console`. Side effects belong to components and effects, not to state machines. If a worksheet row's "forbidden side effects" column can be summarized as "everything", that row is done right.

### Step 4 · Break It: the mutation ghost

Commit the oldest reducer crime on purpose, so the immutability test has a scalp. Replace the `cart/add` body with this "efficient" version:

```ts
// BREAK IT — the cart/add case becomes:
case "cart/add": {
  state.push({ productId: action.product.id, qty: 1 }); // mutation!
  return state;
}
```

Write the first witness test — create `src/lib/cartReducer.test.ts` with just this suite for now (add the type import alongside `cartReducer`):

```ts
// src/lib/cartReducer.test.ts — first witness only
import { describe, it, expect } from "vitest";
import { cartReducer, type CartState } from "./cartReducer";
import { products } from "../data/products";

const headphones = products.find((p) => p.id === "d-102")!;

describe("cartReducer", () => {
  it("never mutates the state it receives", () => {
    const start: CartState = [];
    cartReducer(start, { type: "cart/add", product: headphones });
    expect(start).toEqual([]); // the input must come back untouched
  });
});
```

Run `npm test` and read the verdict:

```text
FAIL  src/lib/cartReducer.test.ts > cartReducer > never mutates the state it receives
AssertionError: expected [ { productId: 'd-102', qty: 1 } ] to deeply equal []

- Expected
+ Received

  Array [
+   {
+     "productId": "d-102",
+     "qty": 1,
+   }
  ]

 ❯ src/lib/cartReducer.test.ts:13:12
```

The test caught the ghost before any UI did. In a running app this crime looks like nothing at all: the button is clicked, the reducer runs, the badge never changes, the console stays silent — the returned reference is unchanged, so the diff honestly reports "nothing happened" (the reference is the verdict). Fix the case back to Step 3's version and watch the suite go green. Production-grade from day one means the discipline is *tested*, not remembered.

### Step 5 · The full table-driven suite

Replace the test file with the complete suite — the clamp table is the centerpiece: one table, every edge of I1:

```ts
// src/lib/cartReducer.test.ts — the full invariants proof
import { describe, it, expect } from "vitest";
import { cartReducer, type CartState } from "./cartReducer";
import { products } from "../data/products";

const headphones = products.find((p) => p.id === "d-102")!; // stock 8
const display = products.find((p) => p.id === "d-103")!; // stock 3
const charger = products.find((p) => p.id === "d-104")!; // stock 41

describe("cartReducer", () => {
  it("cart/add puts a new product in with qty 1", () => {
    expect(cartReducer([], { type: "cart/add", product: headphones })).toEqual([
      { productId: "d-102", qty: 1 },
    ]);
  });

  it("cart/add on an existing product increments the row (I2)", () => {
    const start: CartState = [{ productId: "d-102", qty: 1 }];
    expect(cartReducer(start, { type: "cart/add", product: headphones })).toEqual([
      { productId: "d-102", qty: 2 },
    ]);
  });

  it("cart/add refuses the 4th Lumen: stock is 3 (I1)", () => {
    const start: CartState = [{ productId: "d-103", qty: 3 }];
    const next = cartReducer(start, { type: "cart/add", product: display });
    expect(next).toEqual([{ productId: "d-103", qty: 3 }]);
    expect(next).toBe(start); // honest no-op: same reference (I3)
  });

  it("cart/add of an out-of-stock product adds nothing", () => {
    const outOfStock = { ...charger, stock: 0 }; // a NEW object, never a mutation
    expect(cartReducer([], { type: "cart/add", product: outOfStock })).toEqual([]);
  });

  it("cart/remove takes the row out; an absent id is an honest no-op", () => {
    const start: CartState = [{ productId: "d-102", qty: 2 }];
    expect(cartReducer(start, { type: "cart/remove", productId: "d-102" })).toEqual([]);
    expect(cartReducer(start, { type: "cart/remove", productId: "d-999" })).toBe(start);
  });

  it("cart/setQty: qty 0 removes the item", () => {
    const start: CartState = [{ productId: "d-102", qty: 2 }];
    expect(
      cartReducer(start, {
        type: "cart/setQty",
        productId: "d-102",
        qty: 0,
        stock: headphones.stock,
      }),
    ).toEqual([]);
  });

  it.each([
    { qty: 5, expected: 5 }, // a plain middle value passes through
    { qty: 99, expected: 8 }, // clamped UP to the stock ceiling (stock of d-102)
    { qty: 1, expected: 1 }, // the floor holds
    { qty: -3, expected: "removed" }, // negative is removal, never a negative row
  ] as const)(
    "cart/setQty($qty) honors 1..stock — got $expected",
    ({ qty, expected }) => {
      const start: CartState = [{ productId: "d-102", qty: 5 }];
      const next = cartReducer(start, {
        type: "cart/setQty",
        productId: "d-102",
        qty,
        stock: headphones.stock,
      });
      if (expected === "removed") {
        expect(next).toEqual([]);
      } else {
        expect(next).toEqual([{ productId: "d-102", qty: expected }]);
      }
    },
  );

  it("cart/clear empties everything, and is an honest no-op when already empty", () => {
    const start: CartState = [
      { productId: "d-102", qty: 2 },
      { productId: "d-104", qty: 1 },
    ];
    expect(cartReducer(start, { type: "cart/clear" })).toEqual([]);
    expect(cartReducer([], { type: "cart/clear" })).toEqual([]);
  });

  it("never mutates the state it receives (the reference is the verdict)", () => {
    const start: CartState = [{ productId: "d-102", qty: 1 }];
    const before = structuredClone(start);
    cartReducer(start, { type: "cart/add", product: headphones });
    cartReducer(start, { type: "cart/clear" });
    cartReducer(start, {
      type: "cart/setQty",
      productId: "d-102",
      qty: 0,
      stock: headphones.stock,
    });
    expect(start).toEqual(before);
  });
});
```

`npm test` — expect every line green:

```text
 ✓ src/lib/cartReducer.test.ts (10 tests) 14ms

 Test Files  1 passed (1)
      Tests  10 passed (10)
```

### Step 6 · A real screen pulls the lever

```tsx
// src/components/CartBadge.tsx — the smallest honest consumer
import { useReducer } from "react";
import { cartReducer, type CartState } from "../lib/cartReducer";
import { products } from "../data/products";

const headphones = products.find((p) => p.id === "d-102")!;
const display = products.find((p) => p.id === "d-103")!;

export default function CartBadge() {
  const [cart, dispatch] = useReducer(cartReducer, [] as CartState);
  const count = cart.reduce((sum, item) => sum + item.qty, 0);

  return (
    <div className="cart-badge">
      <p aria-live="polite">{count} item(s) in cart</p>
      <button onClick={() => dispatch({ type: "cart/add", product: headphones })}>
        Add headphones
      </button>
      <button onClick={() => dispatch({ type: "cart/add", product: display })}>
        Add display (stock 3)
      </button>
      <button
        onClick={() =>
          dispatch({ type: "cart/setQty", productId: "d-102", qty: 0, stock: headphones.stock })
        }
      >
        Zero the headphones
      </button>
      <button onClick={() => dispatch({ type: "cart/clear" })}>Clear</button>
    </div>
  );
}
```

Render it from `App`, then click "Add display" five times fast: the badge climbs to **3** and stays — I1 held under the fastest finger in the house. "Zero the headphones" removes the row outright. The machine and the screen agree because the screen has no opinions; it dispatches.

## Checklist

- [ ] The worksheet is filled for all four actions before reducer code was written, and each case matches its row.
- [ ] `src/data/products.ts` matches the canonical schema and six seeds exactly.
- [ ] `CartAction` is a discriminated union with a payload per worksheet row, and the `default` branch holds the never-check.
- [ ] `npm test` shows all 10 tests green, including the `it.each` clamp table and the immutability witness.
- [ ] You staged the mutation bug, saw the Vitest failure naming the pushed row, fixed it, and can recite why the app itself would have shown no error.
- [ ] `CartBadge` proves the machine from a real screen: clamped at stock 3, zero removes, clear empties.
- [ ] `npx tsc --noEmit` passes.

## Debugging Challenge

A teammate reimplements `cart/setQty` and half the suite goes red. Their case:

```ts
// BREAK IT — the teammate's cart/setQty case
case "cart/setQty": {
  // "Clamp to stock" — what could be simpler?
  const clamped = Math.min(action.stock, Math.floor(action.qty));
  return state.map((i) =>
    i.productId === action.productId ? { ...i, qty: clamped } : i,
  );
}
```

```text
FAIL  src/lib/cartReducer.test.ts > cartReducer > cart/setQty: qty 0 removes the item
AssertionError: expected [ { productId: 'd-102', qty: 0 } ] to deeply equal []

 ❯ src/lib/cartReducer.test.ts:38:11

FAIL  src/lib/cartReducer.test.ts > cartReducer > cart/setQty(-3) honors 1..stock — got removed
AssertionError: expected [ { productId: 'd-102', qty: -3 } ] to deeply equal []

 ❯ src/lib/cartReducer.test.ts:52:15
```

In the running app the symptom is weirder than the crash: the minus button "stops working" — the row never disappears, the badge shows 0, and the row hangs around like a ghost at its own funeral. Diagnose before reading the Answer Key: name the invariant that died, explain what `Math.min` does with `qty: 0`, say why the UI symptom and the test symptom describe one bug, and write the exact fix.

## Stretch Goals

1. **A `cart/setQtyMany` action.** Design it on a fresh worksheet row first, then implement in one pass through the state and extend the immutability test to cover it.
2. **Property-based clamping.** Fire 200 random `(qty, stock)` pairs at `cart/setQty` and assert I1 after every dispatch. Tables prove the edges; a randomized sweep hunts the middle.
3. **Persistence without breaking purity.** Persist to `localStorage` in a component-level effect and seed `useReducer`'s third argument with a lazy initializer that reads it. The reducer stays pure — the storage habit lives in the component.

## Self-Assessment

| Score | What it looks like |
| --- | --- |
| 1 | I wrote the reducer first and filled the worksheet after, and at least one invariant exists only in my head. |
| 2 | Reducer and tests pass, but my clamp logic is trial-and-error `Math.min`/`Math.max` stacking I cannot explain. |
| 3 | Worksheet first, discriminated union, 10 green tests — including the mutation witness and the clamp table. |
| 4 | I can state I1, I2, I3 from memory, and I caught the qty-0 bug from its test output alone. |
| 5 | I can teach why the reducer must be pure, why totals live at render time, and why an honest no-op returns the same reference. |

## Answer Key

### The completed worksheet

| Action | Payload | Allowed state change | Forbidden side effects | Invariant defended |
| --- | --- | --- | --- | --- |
| `cart/add` | `product: Product` (the whole record, so the reducer can read `stock` without trusting the caller) | Append `{ productId, qty: 1 }` if absent; otherwise increment the existing row by 1, clamped to `stock` | Must not touch totals, other rows, storage, or the network; must not mutate the input array | I1 (never past stock), I2 (increment, never a second row) |
| `cart/remove` | `productId: string` | Remove that row, if present. If absent, change nothing at all | Must not throw on unknown ids; must not reorder, mutate, or touch other rows; no storage or network | I3 (absent id is an honest no-op, same reference), I2 (removing cannot create duplicates) |
| `cart/setQty` | `productId: string`, `qty: number`, `stock: number` (stock rides with the action — the reducer may only trust its arguments) | If the row is absent: no-op. If `qty <= 0`: remove the row. Otherwise replace the row's `qty` with `floor(qty)` clamped into `1..stock` | Must not invent a row for an unknown id; must not leave a `qty: 0` row behind; must not mutate; no money arithmetic | I1 (integers in `1..stock`; zero means gone), I3 (no-op keeps the reference) |
| `cart/clear` | none | Replace the whole state with `[]` if it is not already empty | Must not "clear" anything but the cart — no catalog, no UI flags; must not return a new `[]` when already empty (that would be a fake change) | I1 and I2 trivially (an empty cart vacuously satisfies both), I3 (already-empty keeps the reference) |

Two design decisions worth stating, because the worksheet is where they were earned. First, `stock` travels with `cart/setQty` instead of the reducer "knowing" the catalog: a pure reducer that imports `products` would silently couple the state machine to one data file and become untestable in isolation — the reducer may only trust its arguments. Second, `cart/setQty` with `qty <= 0` *removes* rather than clamping to 1: "zero means not in the cart" is one rule with one effect, whereas "zero clamps to one" produces the ghost row the Debugging Challenge exhibits.

### Debugging Challenge — diagnosis and exact fix

**Diagnosis.** The teammate's clamp is half a clamp: `Math.min(action.stock, Math.floor(action.qty))` guards the ceiling but has **no floor**. Walk the failing inputs. With `qty: 0`: `Math.floor(0)` is `0`, `Math.min(8, 0)` is `0` — the row is rewritten as `{ productId: "d-102", qty: 0 }`, violating **I1** twice: the value is out of bounds *and* the row should not exist. With `qty: -3`: `Math.min(8, -3)` is `-3` — a **negative-quantity row**, the exact state the suite exists to make unreachable. Why the UI symptom and the test failure are one bug: the badge count is `sum of qty`, so a `qty: 0` row reads as "0 items" while `.map` still renders the row; the minus button *did* work — it produced an illegal row that the UI dutifully displays. The tests see the truth earlier because they compare whole states, not derived sums.

**The exact fix** is Step 3's case, restated for this challenge — zero-removes, both jaws of the clamp, honest no-ops:

```ts
// src/lib/cartReducer.ts — the corrected cart/setQty case
case "cart/setQty": {
  const existing = state.find((i) => i.productId === action.productId);
  if (!existing) {
    return state; // unknown id: honest no-op (I3)
  }
  if (action.qty <= 0) {
    // Zero means "not in the cart": remove the row outright (I1).
    return state.filter((i) => i.productId !== action.productId);
  }
  // Floor to an integer, then clamp into 1..stock — both jaws of I1.
  const clamped = Math.max(1, Math.min(action.stock, Math.floor(action.qty)));
  if (clamped === existing.qty) {
    return state; // already right: honest no-op (I3)
  }
  return state.map((i) =>
    i.productId === action.productId ? { ...i, qty: clamped } : i,
  );
}
```

`npm test` after the fix: all 10 green. Note what the failure output taught that the app could not: Vitest printed the *illegal state itself* — `expected [ { productId: 'd-102', qty: 0 } ] to deeply equal []` — the whole diagnosis in one line. That is why the suite is written before the bug hunt: tests do not just verify, they **report states**.

### The complete reducer, assembled

The complete final file is exactly Step 3's union plus reducer, unchanged: the four cases in worksheet order, `stock` riding with the action, zero-removes, the double-jawed clamp, honest no-ops returning the same reference, and the `default` branch holding the never-check. If your assembled file disagrees with Step 3's listing, the listing wins — `npm test` is the judge: `Test Files 1 passed (1), Tests 10 passed (10)` or the file is not done.

### The complete test file, assembled

Step 5's listing is the complete answer: ten tests covering add-new, add-increments, add-clamps-at-stock (with the `toBe` reference check), out-of-stock refusal, remove-and-honest-no-op, qty-0-removes, the four-row `it.each` clamp table, clear in both branches, and the mutation witness firing three actions at one input array and demanding it come back byte-identical.

### Why the never-check earns its keep

Delete `cart/clear` from the *implementation* but leave it in the type, then dispatch it: without the `default` branch the switch falls through and returns `undefined` — the badge vanishes with no error to explain it. With the never-check, TypeScript makes that scenario **uncompilable**: inside `default`, `action` has type `never` only when every variant is handled; a missing case leaves a real type, and `const never: never = action` produces `Type '"cart/clear"' is not assignable to type 'never'`. The compiler enforces the worksheet's completeness, forever, for free.
