# Drill Sets 5–8 (with Worked Answers)

> [!NOTE]
> The second half of the drill deck covers Chapters 11 through 24 and Labs 6 through 12: refs and memo, routing, shared state and forms, TypeScript and errors, and the capstone skills that decide whether a project ships. Same contract as Sets 1 through 4: six short-answer questions and two code-fix exercises per set, answered from memory before the Worked Answers, with full reasoning rather than bare results. House rule throughout: everything verifiable.

## How to run a set

Same ritual as Sets 1 through 4 — two passes, a week apart, reasoning marked and re-tested — with one capstone twist: after Set 8, run every drill against your own Lab 12 code. Find the place where money is computed and check it is cents. Find the checkout intent and check it is stable across retries. Find a test and check it asserts behavior, not internals. The drills are finished when they describe code you actually wrote; if a drill exposes a gap in the capstone, that is not a failure of the drill — that is the drill working, exactly like a gate.

## Drill Set 5: Refs, Memo, Routing (Chapters 11–12)

**Short answer**

1. `useRef` versus `useState`: what does each trigger, and what does each survive?
2. What does "measured before memoized" mean in practice?
3. `useParams` versus `useSearchParams`: what does each read, and when does each fit?
4. What does `basename` do on `BrowserRouter`, and what symptom tells you it is missing?

**Code-fix exercises**

Fix the timer that re-renders the world:

```tsx
// src/components/Pomodoro.tsx (broken)
import { useState, useEffect } from "react";

export function Pomodoro() {
  const [intervalId, setIntervalId] = useState<number | null>(null);
  const [seconds, setSeconds] = useState(0);

  function start() {
    const id = window.setInterval(() => setSeconds(s => s + 1), 1000);
    setIntervalId(id);
  }

  function stop() {
    if (intervalId !== null) {
      window.clearInterval(intervalId);
      setIntervalId(null);
    }
  }

  return (
    <div>
      <p>{seconds} s</p>
      <button onClick={start}>Start</button>
      <button onClick={stop}>Stop</button>
    </div>
  );
}
```

Fix the route that stuffs view state into the path:

```tsx
// src/routes/ProductListPage.tsx (broken, router lines only)
<Route path="/products/:category/:sort" element={<ProductListPage />} />

// inside ProductListPage:
const { category, sort } = useParams();
```

**Worked Answers**

1. `useState` holds render-relevant truth: replacing it schedules a re-render, and its value survives across renders because React stores it. `useRef` is a plain box React preserves across renders without ever scheduling anything: changing `ref.current` mutates a mutable field and the UI does not blink. Rule: if the UI should change, state; if only code needs the value — a timer id, a DOM node, the previous value — a ref.
2. Profile first: open the React DevTools Profiler, find a component that re-renders often, renders expensively, and receives identical props each time. Only then add `memo`. Unmeasured memo adds comparison cost on every render, freezes assumptions about props, and usually optimizes a component nobody was watching. Measured before memoized.
3. `useParams` reads named segments of the route path (`/products/:id` gives `{ id: "d-101" }`) and fits the identity of the resource being viewed — required, structural, belongs in the URL path. `useSearchParams` reads the query string (`?filter=done&page=2`) and fits optional view state: filters, sort order, current page — shareable as a link, changeable without changing the resource.
4. `basename` tells the router the app lives under a URL prefix, so it strips that prefix before matching routes. Missing, the router receives `/react-roadmap-demo/products/d-101` and matches none of your `/`-rooted routes: the home page renders, every deep link shows a blank page or the host's 404.
5. The Pomodoro fix: the interval id is not shown anywhere; it is bookkeeping that code needs between renders. It belongs in a ref, which stops it from participating in the render story entirely.

```tsx
// src/components/Pomodoro.tsx (fixed)
import { useState, useRef, useEffect } from "react";

export function Pomodoro() {
  const [seconds, setSeconds] = useState(0);
  const intervalIdRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (intervalIdRef.current !== null) {
        window.clearInterval(intervalIdRef.current);
      }
    };
  }, []);

  function start() {
    if (intervalIdRef.current !== null) return;
    intervalIdRef.current = window.setInterval(() => setSeconds(s => s + 1), 1000);
  }

  function stop() {
    if (intervalIdRef.current !== null) {
      window.clearInterval(intervalIdRef.current);
      intervalIdRef.current = null;
    }
  }

  return (
    <div>
      <p>{seconds} s</p>
      <button onClick={start}>Start</button>
      <button onClick={stop}>Stop</button>
    </div>
  );
}
```

The fix also adds an unmount cleanup and a `start` guard, because a ref-stored id makes double-start invisible to the UI — the Effect Gate would have asked for both.

The route fix: identity stays in the path, view state moves to search params:

```tsx
// src/routes/ProductListPage.tsx (fixed, router lines only)
<Route path="/products/:category" element={<ProductListPage />} />

// inside ProductListPage:
const { category } = useParams();
const [searchParams, setSearchParams] = useSearchParams();
const sort = searchParams.get("sort") ?? "rating";
```

Now every sort is a shareable URL (`/products/audio?sort=price-asc`) instead of a route explosion: without search params, each sort variant needs its own path, and none of them can be bookmarked.

## Drill Set 6: Shared State & Forms (Chapters 13–14)

**Short answer**

1. Context broadcast versus props relay: what does each cost, and when does each fit?
2. What invariants does the cart reducer defend, and where do they live?
3. Controlled versus uncontrolled input: who owns the value in each, and when is uncontrolled acceptable?
4. What do `useActionState` and `useFormStatus` buy in a form?

**Code-fix exercises**

Fix the reducer case that lets the cart rot:

```tsx
// src/state/cartReducer.ts (broken, one case only)
case "cart/setQty": {
  const items = state.items;
  const line = items.find(i => i.productId === action.payload.productId);
  if (line) {
    line.qty = action.payload.qty;
  }
  return state;
}
```

Fix the form whose pending story is two booleans:

```tsx
// src/components/SignupForm.tsx (broken, state lines only)
const [isSubmitting, setIsSubmitting] = useState(false);
const [isFailed, setIsFailed] = useState(false);
const [isDone, setIsDone] = useState(false);
```

**Worked Answers**

1. Relay costs plumbing: every intermediate component passes props it does not use, but the data path is visible in every signature. Broadcast (context) costs transparency: consumers read the value with no plumbing, but re-renders fan out to every consumer when the value changes, and the source of a change is hidden. Relay by default; broadcast for genuinely global, rarely changing values — theme, session, the cart across pages.
2. The cart's law: qty stays within 1..stock, no duplicate lines, never negative. They live inside the reducer — the single door every change passes through — so no caller can bypass them, and each one is defended exactly once.
3. Controlled: React state owns the value; the input renders `value` from state and reports `onChange` back to the same state. Uncontrolled: the DOM owns the value; React reads it on demand through a ref. Uncontrolled is acceptable when React never needs to render or validate the value — a file input is the classic case. Everything else is controlled, because a value React cannot see is a value React cannot keep honest.
4. `useActionState` wraps a form action with pending and result state, so submit handling becomes data instead of ceremony. `useFormStatus` lets a nested submit button read the enclosing form's pending state without prop drilling — the button disables itself while the parent's action runs.
5. The reducer fix: the broken case mutates the line, returns the same reference (so React skips the render), lets qty go negative or exceed stock, and does nothing about zero. Rewrite it as a new state with clamps:

```tsx
// src/state/cartReducer.ts (fixed, that case)
case "cart/setQty": {
  if (action.payload.qty < 1) {
    return {
      items: state.items.filter(i => i.productId !== action.payload.productId),
    };
  }
  return {
    items: state.items.map(i =>
      i.productId === action.payload.productId
        ? { ...i, qty: Math.min(action.payload.qty, stockOf(i.productId)) }
        : i,
    ),
  };
}
```

Below 1 removes the line, so "never negative" holds by construction; above stock clamps to stock; `map` returns a new array with a new line object, so the reference is the verdict and the screen moves.

The form fix: two booleans describe four combinations, and at least one (`isSubmitting && isDone`) cannot be drawn. One Status union replaces them:

```tsx
// src/components/SignupForm.tsx (fixed, state lines only)
type FormStatus = "idle" | "submitting" | "success" | "error";
const [status, setStatus] = useState<FormStatus>("idle");
```

The switch that renders the form's footer is now exhaustive: `idle` shows the button, `submitting` disables it with an announced wait, `success` and `error` each say what happened and what to do next. No impossible mixture compiles.

## Drill Set 7: TypeScript & Errors (Chapters 16–17)

**Short answer**

1. What does "unions take command" mean?
2. What does an exhaustive switch with a `never` check buy you?
3. What is narrowing, and name three checks that narrow.
4. What does an error boundary catch, and what does it never catch?

**Code-fix exercises**

Make this Status switch impossible to extend wrongly:

```tsx
// src/components/SearchStatus.tsx (broken)
import type { Status } from "../types";

export function SearchStatus({ status }: { status: Status }) {
  switch (status) {
    case "loading":
      return <p>Searching</p>;
    case "error":
      return <p>Something went wrong</p>;
  }
  return <p>Ready when you are</p>;
}
```

Move this error handling to where it can actually work:

```tsx
// src/routes/ProductPage.tsx (broken)
import { ErrorBoundary } from "./ErrorBoundary";

export function ProductPage() {
  return (
    <ErrorBoundary fallback={<p>That product is broken</p>}>
      <button
        onClick={async () => {
          try {
            const res = await fetch("/api/checkout", { method: "POST" });
            if (!res.ok) throw new Error("checkout failed");
          } catch {
            // the boundary will show the fallback
          }
        }}
      >
        Buy now
      </button>
    </ErrorBoundary>
  );
}
```

**Worked Answers**

1. Model states as unions — `Status`, `priority: "high" | "normal"`, the cart's action types — so illegal values are unrepresentable and the compiler forces every consumer to handle each member. When the compiler commands the cases, a forgotten branch is a build failure, not a user's afternoon.
2. A default branch that assigns the value to `never` fails to compile the moment a new union member appears: the type of that branch narrows to `never` unless every member is handled above it. The compiler finds the forgotten case before the user does. That is the exhaustiveness guarantee, purchased with one line.
3. Narrowing is TypeScript refining a union to a more specific member based on a runtime check, so the code after the check may use that member's fields. Three narrowing checks: `typeof x === "string"`, an equality check against a literal (`status === "error"`), and the `in` operator (`"qty" in line`). `Array.isArray` is a fourth favorite.
4. An error boundary catches errors thrown during render and in the lifecycle methods of the components below it, and shows a fallback instead of a white screen. It never catches event handlers, async code, or server errors — those run outside render, where no boundary is present — and it never catches errors in itself. Handlers and effects need `try`/`catch`; async failures belong in your Status union.
5. The switch fix: handle every member explicitly and arm the exhaustiveness trap:

```tsx
// src/components/SearchStatus.tsx (fixed)
import type { Status } from "../types";

export function SearchStatus({ status }: { status: Status }) {
  switch (status) {
    case "idle":
      return <p>Ready when you are</p>;
    case "loading":
      return <p>Searching</p>;
    case "success":
      return <p>Found it</p>;
    case "error":
      return <p>Something went wrong. Try again.</p>;
    default: {
      const impossible: never = status;
      return impossible;
    }
  }
}
```

The broken version used a bare fallthrough `return`, which silently swallowed `"idle"` and `"success"` into one message; the fixed version gives each member its own verdict and turns any future member into a compile error.

The error-boundary fix: a boundary cannot see a click handler's promise. The async failure belongs in the component's own state, as a Status union, and the boundary stays for render-time explosions:

```tsx
// src/routes/ProductPage.tsx (fixed)
import { useState } from "react";
import { ErrorBoundary } from "./ErrorBoundary";

function BuyButton() {
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");

  async function buy() {
    setStatus("loading");
    try {
      const res = await fetch("/api/checkout", { method: "POST" });
      if (!res.ok) throw new Error("checkout failed");
      setStatus("idle");
    } catch {
      setStatus("error");
    }
  }

  return (
    <div>
      <button onClick={buy} disabled={status === "loading"}>
        {status === "loading" ? "Placing order" : "Buy now"}
      </button>
      {status === "error" && <p>Checkout failed. Nothing was charged; try again.</p>}
    </div>
  );
}

export function ProductPage() {
  return (
    <ErrorBoundary fallback={<p>That product is broken</p>}>
      <BuyButton />
    </ErrorBoundary>
  );
}
```

The division of labor is now correct: `try`/`catch` plus a Status union owns the network, and the boundary owns the render. Neither pretends to do the other's job.

## Drill Set 8: Capstone & Ship (Chapters 18–24)

**Short answer**

1. Why cents, never floats, for money?
2. What does "derived totals" mean for the cart badge?
3. What makes a checkout intent idempotent?
4. What makes a test behavior-over-implementation?
5. What do `React.lazy` and `Suspense` buy, and what must wrap the lazy component?
6. What do `VITE_BASE` and `dist/404.html` each fix on GitHub Pages?

**Code-fix exercises**

Fix the money math that leaks cents:

```tsx
// src/utils/totals.ts (broken)
export function cartTotalCents(
  lines: { priceCents: number; qty: number }[],
): number {
  return lines.reduce((sum, l) => sum + (l.priceCents / 100) * l.qty, 0) * 100;
}
```

Fix the checkout that retries into a double charge:

```tsx
// src/hooks/useCheckout.ts (broken)
import { useState } from "react";
import type { CartState } from "../state/cartReducer";

export function useCheckout(cart: CartState) {
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");

  async function checkout() {
    setStatus("loading");
    const intentId = `intent-${crypto.randomUUID()}`;
    const res = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ intentId, items: cart.items }),
    });
    if (res.ok) {
      setStatus("success");
    } else {
      setStatus("error");
    }
  }

  return { status, checkout };
}
```

**Worked Answers**

1. Binary floating point cannot represent 0.1 or 0.2 exactly, so `0.1 + 0.2` is `0.30000000000000004`, and a cart total computed in floats drifts by a cent exactly often enough to be a support ticket. Store integers — `priceCents: 4900` for the Aeronaut Wireless Mouse — do all arithmetic in cents, and format into dollars only at the edge, for display.
2. The badge total is computed during render from the cart state, with `reduce` — it is a view of the truth, never a stored second copy. A stored total will eventually disagree with its source: one forgotten update site and the badge says 3 while the cart says 4. Derived, not duplicated.
3. The same intent id retried produces one charge, not two: the server keys the order on the intent id and returns the existing result instead of charging again. The client must therefore send the same id on every retry of the same checkout, not mint a fresh one per attempt.
4. It asserts what a user could observe — the badge shows "2 items", the empty state names the filter, the submit button reads "Placing order" — rather than internals such as which setter was called. Behavior tests survive refactors; implementation tests break the day you rename a function that still works.
5. `React.lazy` code-splits: the route's JavaScript loads on demand instead of front-loading the whole app. A `Suspense` with a fallback must sit above the lazy component, so the loading gap has somewhere to render instead of suspending into nothing.
6. `VITE_BASE` rebases the built asset URLs (and, fed to `basename`, the router) onto the real subpath, so `/repo/` stops pointing at the domain root. `dist/404.html` — a copy of `index.html` — is what GitHub Pages serves for unknown paths, turning the host's 404 into your router's front door for deep links.
7. The totals fix: never leave the integer world. The broken version converts to floats, multiplies, and converts back — a cent-drift factory:

```tsx
// src/utils/totals.ts (fixed)
export function cartTotalCents(
  lines: { priceCents: number; qty: number }[],
): number {
  return lines.reduce((sum, l) => sum + l.priceCents * l.qty, 0);
}
```

Integers in, integers out; the formatter that shows "$49.00" runs once, at the display edge, on an exact number of cents.

The checkout fix: mint the intent id once per cart contents and reuse it across retries, and give the fetch an error path that does not rely on the absence of exceptions:

```tsx
// src/hooks/useCheckout.ts (fixed)
import { useState } from "react";
import type { CartState } from "../state/cartReducer";

export function useCheckout(cart: CartState) {
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [intentIdRef] = useState(() => ({ current: `intent-${crypto.randomUUID()}` }));

  async function checkout() {
    setStatus("loading");
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ intentId: intentIdRef.current, items: cart.items }),
      });
      setStatus(res.ok ? "success" : "error");
    } catch {
      setStatus("error");
    }
  }

  return { status, checkout };
}
```

The intent id is created once when the hook mounts and stays stable across every retry, so a flaky connection cannot double-charge: the server sees the same intent id and answers with the original result. The id would move into the reducer or a ref the moment the cart contents can change between retries — the invariant to defend is "one cart contents, one intent id".

Before the capstone is called done, the Ship Checklist runs one last time over the whole project: `tsc -b` clean, tests green, the build opened at the real `VITE_BASE`, `dist/404.html` in place, `basename` wired, console clean, and the stranger's-URL test through `/products/d-101`. A capstone that ships is a checklist that was run, not a feeling that was had.
