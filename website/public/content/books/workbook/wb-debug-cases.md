# Debugging Crime Scenes

> [!NOTE]
> Five staged cases, each a real bug from the road so far, presented the way you meet bugs in life: code, symptom, and no suspect list. For each case, read The Scene and The Symptom, answer Your Investigation on paper, then compare with The Solution. The Forensic Method in each case applies the same six steps: reproduce, isolate, hypothesize, test, fix, prove. Cases 1 through 4 accompany Chapters 5 through 8 (Labs 2, 3, 4 and 5); Case 5 accompanies Chapter 24 and the Ship Checklist. This is the same method Lab 12 grades.

## The method, once

Every case below uses the same six steps. Reproduce: make the bug happen on demand and write down the exact steps. Isolate: shrink the world until only one component, hook or function can contain the cause. Hypothesize: write one sentence naming the cause — one cause, one effect. Test: do the cheapest thing that confirms or kills the hypothesis, a log or a failing test. Fix: make the smallest change that implements the hypothesis. Prove: re-run the reproduction and show the bug is dead, then add a test so it stays dead.

Read the scenes in order the first time: Cases 1 and 2 teach the two habits the rest depend on, snapshots and references. On a second pass, shuffle them — real bugs do not arrive labeled by chapter. Keep the investigation answers brief; a hypothesis you cannot say in one sentence is two hypotheses wearing one coat, and one of them is wrong.

## Case 1: The Counter That Ignores Me

**The Scene**

```tsx
// src/components/DoubleCounter.tsx
import { useState } from "react";

export function DoubleCounter() {
  const [clicks, setClicks] = useState(0);

  function handleDoubleUp() {
    setClicks(clicks + 1);
    setClicks(clicks + 1);
  }

  return (
    <section>
      <p>Clicks: {clicks}</p>
      <button onClick={handleDoubleUp}>Double up</button>
    </section>
  );
}
```

**The Symptom**

```text
Click "Double up" once:   UI shows Clicks: 1   (expected 2)
Click "Double up" again:  UI shows Clicks: 2   (expected 4)
Console: no errors, no warnings, no hints. React is perfectly calm.
A log at the top of handleDoubleUp proves the handler runs on every click.
The bug is invisible to the console, which is exactly why it survives.
```

**Your Investigation**

1. How many times does `handleDoubleUp` run per click, and how many state updates does it appear to request?
2. What is the value of `clicks` at the moment the handler body executes, and which render does that value come from?
3. If both calls receive the same input number, how many distinct "next states" has React actually been given?
4. Rewrite the two calls so each one describes the next state in terms of the previous one.

**The Forensic Method**

- Reproduce: click twice; write down 1 then 2 instead of 2 then 4.
- Isolate: the render is pure and prints whatever state holds, so the only suspect is `handleDoubleUp`.
- Hypothesize: both calls compute from the same snapshot of `clicks`, so React receives the same number twice and the second call wins.
- Test: temporarily use a logging updater, `setClicks(c => { console.log("incoming", c); return c + 1; })`, and watch it receive 0 then 1 within one click. (Remove the log afterward: updaters must stay pure.)
- Fix: functional updaters.
- Prove: two clicks produce 4, and a test that clicks twice and asserts the text "Clicks: 4" keeps it dead.

**The Solution**

Diagnosis: `clicks` inside the handler is not a live number; it is a constant captured from the render in which the click happened — a closure over a snapshot. Both calls therefore queue the same value, `0 + 1`; React keeps the last one, and state moves from 0 to 1. This is not React behaving oddly. It is JavaScript first, React second: the handler closed over a snapshot, and snapshots do not update themselves. Whenever the next value depends on the previous one, the updater form is the contract, not a style choice.

```tsx
// src/components/DoubleCounter.tsx (fixed)
import { useState } from "react";

export function DoubleCounter() {
  const [clicks, setClicks] = useState(0);

  function handleDoubleUp() {
    setClicks(c => c + 1);
    setClicks(c => c + 1);
  }

  return (
    <section>
      <p>Clicks: {clicks}</p>
      <button onClick={handleDoubleUp}>Double up</button>
    </section>
  );
}
```

The proof that stays behind:

```tsx
// src/components/DoubleCounter.test.tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DoubleCounter } from "./DoubleCounter";

test("two queued updaters both apply", async () => {
  render(<DoubleCounter />);
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Double up" }));
  await user.click(screen.getByRole("button", { name: "Double up" }));
  expect(screen.getByText("Clicks: 4")).toBeInTheDocument();
});
```

## Case 2: The Ghost in the Cart

**The Scene**

```tsx
// src/state/cartReducer.ts
import type { CartItem } from "../types";

export type CartState = { items: CartItem[] };

export type CartAction =
  | { type: "cart/add"; productId: string }
  | { type: "cart/remove"; productId: string };

export function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case "cart/add": {
      const existing = state.items.find(i => i.productId === action.productId);
      if (existing) {
        existing.qty += 1;
      } else {
        state.items.push({ productId: action.productId, qty: 1 });
      }
      return state;
    }
    case "cart/remove": {
      state.items = state.items.filter(i => i.productId !== action.productId);
      return state;
    }
  }
}
```

```tsx
// src/components/CartDemo.tsx
import { useReducer } from "react";
import { cartReducer, type CartState } from "../state/cartReducer";

const initial: CartState = { items: [] };

export function CartDemo() {
  const [cart, dispatch] = useReducer(cartReducer, initial);
  const count = cart.items.reduce((sum, line) => sum + line.qty, 0);
  return (
    <div>
      <span data-testid="cart-count">{count} items</span>
      <button onClick={() => dispatch({ type: "cart/add", productId: "d-101" })}>
        Add Aeronaut Wireless Mouse
      </button>
    </div>
  );
}
```

**The Symptom**

```text
Click "Add Aeronaut Wireless Mouse" once.  Badge: 0 items.
Click it again.                            Badge: 0 items.
A temporary log right after the second dispatch prints:
  { items: [ { productId: "d-101", qty: 2 } ] }
The data says 2. The screen says 0. No error, no warning.
Navigate away and back (a fresh mount): the badge suddenly says 2 items.
```

**Your Investigation**

1. Did the reducer run? Log its first line — it did, twice. So why did React not re-render?
2. After `useReducer` receives the returned state, how does it decide whether anything changed?
3. How many new objects or arrays did the `cart/add` case create? Count them; the answer explains everything.
4. Why does a remount show the correct badge — what did the mutation poison besides the render?

**The Forensic Method**

- Reproduce: two clicks leave the badge at 0; a remount shows 2.
- Isolate: the badge computes from `cart.items`, so either the reducer never ran or React never heard about it. The log rules out the first.
- Hypothesize: the reducer returns the same `state` reference it received; React compares references, concludes nothing changed, and skips the render.
- Test: call the reducer directly outside React: `const next = cartReducer(initial, { type: "cart/add", productId: "d-101" }); console.log(next === initial);` — it prints `true`.
- Fix: build new arrays and new line objects instead of mutating.
- Prove: the same direct call now prints `false`, and a test clicks twice and asserts "2 items" with no remount in sight.

**The Solution**

Diagnosis: React does not read the contents of your state; it compares the reference it holds with the reference you return, using `Object.is`. The reducer mutated the array in place and handed back the same reference, so the verdict was "nothing changed" and the commit was skipped. The screen is not lying; it is answering the question React actually asked. And the mutation reached further than the render: because `initial` is a module-level object and the reducer pushed into `initial.items`, the "fresh" mount inherited a poisoned starting state. One cause — mutation — one effect — a UI that ignores you. The reference is the verdict.

```tsx
// src/state/cartReducer.ts (fixed)
import type { CartItem } from "../types";

export type CartState = { items: CartItem[] };

export type CartAction =
  | { type: "cart/add"; productId: string }
  | { type: "cart/remove"; productId: string };

export function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case "cart/add": {
      const existing = state.items.find(i => i.productId === action.productId);
      if (existing) {
        return {
          items: state.items.map(i =>
            i.productId === action.productId ? { ...i, qty: i.qty + 1 } : i,
          ),
        };
      }
      return {
        items: [...state.items, { productId: action.productId, qty: 1 }],
      };
    }
    case "cart/remove": {
      return { items: state.items.filter(i => i.productId !== action.productId) };
    }
  }
}
```

Note what the fix preserves: `map` keeps unchanged line objects at their original references, so a memoized row elsewhere in the cart will not re-render without need. New array, new changed line, untouched lines untouched — that is the whole discipline.

## Case 3: The Search That Answers Yesterday's Question

**The Scene**

```tsx
// src/hooks/useProductSearch.ts
import { useEffect, useState } from "react";

type Status = "idle" | "loading" | "success" | "error";

export function useProductSearch(query: string) {
  const [status, setStatus] = useState<Status>("idle");
  const [results, setResults] = useState<string[]>([]);

  useEffect(() => {
    if (!query) {
      setStatus("idle");
      setResults([]);
      return;
    }
    setStatus("loading");
    fetch(`/api/search?q=${encodeURIComponent(query)}`)
      .then(res => res.json())
      .then(data => {
        setResults(data.names);
        setStatus("success");
      })
      .catch(() => setStatus("error"));
  }, [query]);

  return { status, results };
}
```

**The Symptom**

```text
Type "mouse" quickly, then edit the box to "mouse pad".
Network tab:  GET /api/search?q=mouse           finished in 900 ms
              GET /api/search?q=mouse%20pad     finished in 120 ms
The input says "mouse pad". The results list says:
  corded mouse, travel mouse, silent mouse
The list is answering "mouse" — yesterday's question.
Console: no errors. If you clear the box mid-flight, the stray request
carries on, lands last, and paints results onto an idle screen.
```

**Your Investigation**

1. Which request finished last — and who decided the order, your code or the network?
2. When the fast "mouse pad" response applies its results, what does the slow "mouse" response do a second later?
3. What tells the "mouse" effect that the component's interest has moved on? Find that line. It is not there.
4. Two guards can fix this together: one stops the work, one ignores the result. Name both and where each lives.

**The Forensic Method**

- Reproduce: throttle the network in DevTools, type the two queries, watch the stale list win.
- Isolate: the component renders `results` faithfully; the corruption happens between fetch and `setResults`.
- Hypothesize: nothing cancels the first request and nothing marks responses as stale, so the last responder wins regardless of who asked last.
- Test: log the query inside the `.then` — you will see `mouse` arrive after `mouse pad` has already rendered.
- Fix: an `AbortController` aborted in cleanup, plus a guard that drops responses already aborted.
- Prove: repeat the reproduction at the same throttle; the list now matches the input every time.

**The Solution**

Diagnosis: the effect for `query = "mouse"` is never told to stop, so its `.then` fires whenever the network finishes — and the network, not the user, decides who finishes last. The slow old response writes last and overwrites the fresh results. One cause (an unguarded effect), one effect (the screen answers yesterday's question). The fix is a pair: cleanup aborts the request the moment the effect re-runs or unmounts, which is prevention; and the handler drops anything already aborted, which is proof against responses that slip through anyway. The abort also makes `fetch` reject with an `AbortError`, so the catch must treat an aborted run as silence, not as an error.

```tsx
// src/hooks/useProductSearch.ts (fixed)
import { useEffect, useState } from "react";

type Status = "idle" | "loading" | "success" | "error";

export function useProductSearch(query: string) {
  const [status, setStatus] = useState<Status>("idle");
  const [results, setResults] = useState<string[]>([]);

  useEffect(() => {
    if (!query) {
      setStatus("idle");
      setResults([]);
      return;
    }
    const controller = new AbortController();
    setStatus("loading");
    fetch(`/api/search?q=${encodeURIComponent(query)}`, {
      signal: controller.signal,
    })
      .then(res => res.json())
      .then(data => {
        if (controller.signal.aborted) return; // latest-wins guard
        setResults(data.names);
        setStatus("success");
      })
      .catch(() => {
        if (controller.signal.aborted) return; // an abort is not an error
        setStatus("error");
      });
    return () => controller.abort();
  }, [query]);

  return { status, results };
}
```

## Case 4: The Checkbox That Possesses the Wrong Row

**The Scene**

```tsx
// src/components/PackList.tsx
import { useState } from "react";

type Item = { id: string; label: string };

const initialItems: Item[] = [
  { id: "i-1", label: "Passport" },
  { id: "i-2", label: "Charger" },
  { id: "i-3", label: "Adapter" },
];

export function PackList() {
  const [items, setItems] = useState(initialItems);
  const [checked, setChecked] = useState<Record<number, boolean>>({});

  function removeFirst() {
    setItems(items.slice(1));
  }

  return (
    <ul>
      {items.map((item, index) => (
        <li key={index}>
          <label>
            <input
              type="checkbox"
              checked={checked[index] ?? false}
              onChange={e =>
                setChecked({ ...checked, [index]: e.target.checked })
              }
            />
            {item.label}
          </label>
        </li>
      ))}
      <li>
        <button onClick={removeFirst}>Remove first</button>
      </li>
    </ul>
  );
}
```

**The Symptom**

```text
Tick "Charger" (row 2).  The checked map holds { 1: true }.
Click "Remove first".    The list now shows Charger, Adapter.
The tick now sits on "Adapter". Charger reads as unchecked.
Console: silence. Index keys draw no warning, and the possession
is invisible unless you know where to look.
```

**Your Investigation**

1. When the array shrinks, what happens to every row whose index was used as its key?
2. In the diff, React matches old rows to new rows by key. Old key `1` was "Charger"; new key `1` is "Adapter". What does React conclude?
3. The `checked` map is keyed by index too. Whose property is `checked[1]` after the delete — the item's or the position's?
4. Fix both ends of the bug: what must the key be, and what must the map be keyed by?

**The Forensic Method**

- Reproduce: tick row 2, remove the first row, watch the tick migrate.
- Isolate: the button only slices the array; the mixing happens in the list render, where keys and the map both use positions.
- Hypothesize: index keys make React treat row 1 as the same element across the delete, and the index-keyed `checked` map attaches truth to positions instead of items.
- Test: tick "Charger", log `checked`, delete the first row, log again — `{ 1: true }` never changed, yet it now decorates a different item.
- Fix: key rows by `item.id`, and key the map by `item.id` as well.
- Prove: tick any row, delete any other; the tick stays with its item, and a test asserts it.

**The Solution**

Diagnosis: the index is a property of the position, not of the item. When the array shifts, every row after the gap is renamed in the diff — old key `1` now belongs to "Adapter" — so React reuses the old row's slot for the new item, and the index-keyed `checked` map hands the old position's truth to the new occupant. One cause (identity by position), one effect (state that hops rows). The fix gives every row a stable identity and stores state against that identity too; either half alone still leaks, because the map would still be keyed by position even with good keys.

```tsx
// src/components/PackList.tsx (fixed)
import { useState } from "react";

type Item = { id: string; label: string };

const initialItems: Item[] = [
  { id: "i-1", label: "Passport" },
  { id: "i-2", label: "Charger" },
  { id: "i-3", label: "Adapter" },
];

export function PackList() {
  const [items, setItems] = useState(initialItems);
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  function removeFirst() {
    setItems(items.slice(1));
  }

  return (
    <ul>
      {items.map(item => (
        <li key={item.id}>
          <label>
            <input
              type="checkbox"
              checked={checked[item.id] ?? false}
              onChange={e =>
                setChecked({ ...checked, [item.id]: e.target.checked })
              }
            />
            {item.label}
          </label>
        </li>
      ))}
      <li>
        <button onClick={removeFirst}>Remove first</button>
      </li>
    </ul>
  );
}
```

## Case 5: The Deployment That 404s Itself

**The Scene**

```ts
// vite.config.ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // base not set: the app believes it lives at the root of the universe
});
```

```tsx
// src/main.tsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router";
import { App } from "./App";
import { ProductPage } from "./routes/ProductPage";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<App />} />
        <Route path="/products/:id" element={<ProductPage />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
```

**The Symptom**

```text
Deployed to https://reader.github.io/react-roadmap-demo/
Opening the home URL: a blank white page.
Console:
  GET https://reader.github.io/assets/index-B2Kd9f.js     404 (Not Found)
  GET https://reader.github.io/assets/index-4f8c1a.css    404 (Not Found)
  Failed to load module script: Expected a JavaScript module script but
  the server responded with a MIME type of "text/html". Strict MIME type
  checking is enforced for module scripts per HTML spec.
The build succeeded, the tests are green, and the app worked at localhost.
After fixing the assets, a deep link such as /products/d-101 returns the
host's own 404 page instead of the product.
```

**Your Investigation**

1. Open the Network tab: which two files 404, and what URL did the browser request them at? Compare that URL with the URL the app actually lives at.
2. Open `dist/index.html` after a build: do the `script` and `link` paths start with `/assets/` or with the repo name? Who chose that?
3. When GitHub Pages receives a request for `/react-roadmap-demo/products/d-101`, what file does it look for, and what does it serve when that file does not exist?
4. When the router finally gets control, what path does it see — and can any of your routes match it without being told about the prefix?

**The Forensic Method**

- Reproduce: deploy, open the URL, capture the console.
- Isolate: the blank page plus two 404 assets localizes the first bug to asset paths; the deep-link 404 is a second, separate suspect.
- Hypothesize: the build assumed the domain root (no `VITE_BASE`), the router was never told about `/react-roadmap-demo` (no `basename`), and the host has no fallback for unknown paths (no `dist/404.html`).
- Test: inspect the built `dist/index.html` for root-absolute paths; request a deep link and watch the host's 404 arrive.
- Fix: three one-line fixes — `base` in `vite.config.ts`, `basename` on `BrowserRouter`, and a `404.html` copied from the build.
- Prove: redeploy, open the home URL with a clean console, then run the stranger's-URL test on `/products/d-101`.

**The Solution**

Diagnosis: three independent suspects, each boring and each fatal. First, the build was made without a `base`, so `dist/index.html` requests assets at root `/assets/`, which under a subpath is somebody else's server path; the SPA-aware host serves `index.html` for the miss, and the browser rejects an HTML file wearing a JavaScript name. Second, `BrowserRouter` was never given a `basename`, so it tries to match `/react-roadmap-demo/` against routes that start at `/` and matches nothing. Third, GitHub Pages serves unknown paths only if a `404.html` exists; without it, deep links die at the host. One cause, one effect, three times over.

The three fixes, one line each:

```ts
// vite.config.ts (fixed)
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  base: process.env.VITE_BASE ?? "/",
});
```

```tsx
// src/main.tsx (fixed, router line only)
<BrowserRouter basename={import.meta.env.VITE_BASE}>
```

```bash
# package.json, build script — the copy turns the host's 404 into your app:
#   "build": "tsc -b && vite build && cp dist/index.html dist/404.html"
VITE_BASE=/react-roadmap-demo/ npm run build
```

The same `VITE_BASE` value feeds both Vite and the router, so the two can never drift apart; the router tolerates the trailing slash. Verify in the built file: `dist/index.html` now references `./assets/`, and `ls dist` shows `404.html`. Then run the stranger's-URL test — paste the deep link into a fresh tab — because a home page that loads proves nothing about a router that has never been asked for a subroute.

## The common thread

Five scenes, one moral. Case 1 is a snapshot lie, Case 2 a reference lie, Case 3 an ordering lie, Case 4 an identity lie, Case 5 an assumption lie — and every one of them is silent in the console, because the bugs that reach production are the ones the type checker and the runtime both approved. This is why the workbook defends itself with checklists and drills that make you write the why: the defense against quiet bugs is evidence, gathered on purpose. So when a new bug shows up, do not ask "what fix do I remember?" Ask which of these five lies it is. The fix follows from the lie, and the proof follows from the fix.
