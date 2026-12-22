# Lab 12 · Capstone Checkout & Ship Gate

This lab closes the loop on **Chapters 18–24 · DevDeals: The Capstone** and turns the book's method — Explain → See → Build → Break → Fix → Teach — into a gate you can actually pass. First you run the end-to-end checks the capstone promised: search that answers today's question, a cart the reducer defends, a failed payment that leaves the cart exactly as found, and a green `npm test`. Then you pass the ship gate from *Checklists & Review Gates*: a clean build, a sub-path build, the `404.html` fallback, and the stranger's-URL test.

## The Target

- A verified DevDeals: the end-to-end script below passes line by line, and `npm test` shows two green files — Lab 9's `cartReducer.test.ts` and a new `checkout.test.ts` proving the staged payment story.
- `src/lib/checkout.ts` — real async, a decline card (any number ending `0002`), a success path, and a contract of *not touching the cart it was handed*.
- A ship gate that has run: `npm run build` clean, `VITE_BASE=/devdeals/ npm run build` for a sub-path, `dist/404.html` present, and a deep link surviving a hard refresh in a fresh browser profile.

## The Concept

- **What** is a ship gate? A fixed set of checks, in a fixed order, all of which must pass before release. *Feeling* done and *being* done differ exactly where you cannot see: minification, sub-path hosting, cold starts.
- **Why** a script, not a mood? DevTools-verified behavior is per-session; a gate is per-release and repeatable — build output, test counts, and a pasted URL are the evidence. It runs **when** the release ships, and the end-to-end checks run first, because shipping a fast, well-deployed bug is still shipping a bug.
- **How** do the checks divide? Logic invariants belong to tests; behavior to a human script; deployment to commands with *expected output*, compared line by line. Each check pins exactly one claim.

## Time & Prerequisites

Honest estimate: **45–60 minutes** — 15 for the end-to-end script, 15 for the checkout test, 15 for the ship gate, 15 for the Break It and challenge.

You need: DevDeals from Chapters 18–21 (catalog with search, detail routes, the Lab 9 cart, a staged-payment checkout screen — rename this lab's code to match your names), Lab 9's `products.ts` and green `cartReducer.test.ts`, Vitest configured, and an incognito window for the stranger.

## The Work

### Step 1 · The staged checkout, as a testable contract

Chapter 21's checkout is async failure theater: the server says no, the cart says careful. The module in full, if your capstone version differs:

```ts
// src/lib/checkout.ts — money leaves the playground (staged)
import type { CartItem } from "../data/products";

export type PaymentCard = {
  number: string;
  name: string;
  expiry: string;
  cvc: string;
};

export type CheckoutResult =
  | { ok: true; orderId: string }
  | { ok: false; reason: string };

// The staged decline: EVERY card whose digits end in 0002 is rejected.
const DECLINED_SUFFIX = "0002";

export async function checkout(
  cart: CartItem[],
  card: PaymentCard,
): Promise<CheckoutResult> {
  if (cart.length === 0) {
    return { ok: false, reason: "Your cart is empty — nothing to charge." };
  }
  // A stand-in for the gateway round trip Chapter 21 provided the demo with.
  await new Promise((resolve) => setTimeout(resolve, 800));

  const digits = card.number.replace(/\s+/g, "");
  if (digits.endsWith(DECLINED_SUFFIX)) {
    return {
      ok: false,
      reason: "Card declined by the issuing bank (staged failure — any other digits succeed).",
    };
  }
  return { ok: true, orderId: `dd-${Date.now().toString(36)}` };
}
```

Note the contract by omission: `checkout` receives the cart and **never writes to it**. Clearing the cart after a *successful* payment is the UI's decision, made only on `ok: true`. A failed payment leaves the cart exactly as found — the chapter's verify goal, now enforceable:

```ts
// src/lib/checkout.test.ts — the payment story, proven
import { describe, it, expect } from "vitest";
import { checkout, type PaymentCard } from "./checkout";
import type { CartItem } from "../data/products";

const goodCard: PaymentCard = {
  number: "4242 4242 4242 4242",
  name: "Ada Lovelace",
  expiry: "12/29",
  cvc: "123",
};

const declinedCard: PaymentCard = {
  number: "4000 0000 0000 0002",
  name: "Ada Lovelace",
  expiry: "12/29",
  cvc: "123",
};

const cart: CartItem[] = [
  { productId: "d-102", qty: 2 },
  { productId: "d-104", qty: 1 },
];

describe("checkout", () => {
  it("a card ending 0002 is declined", async () => {
    const result = await checkout(cart, declinedCard);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toMatch(/declined/i);
    }
  });

  it("a declined payment leaves the cart exactly as found", async () => {
    const before = structuredClone(cart);
    await checkout(cart, declinedCard);
    expect(cart).toEqual(before); // same rows, same quantities, byte-identical
  });

  it("a good card succeeds and still does not touch the cart", async () => {
    const before = structuredClone(cart);
    const result = await checkout(cart, goodCard);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.orderId).toMatch(/^dd-/);
    }
    expect(cart).toEqual(before);
  });

  it("an empty cart is refused without charging", async () => {
    const result = await checkout([], goodCard);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toMatch(/empty/i);
    }
  });
});
```

```bash
npm test
```

```text
 ✓ src/lib/cartReducer.test.ts (10 tests) 14ms
 ✓ src/lib/checkout.test.ts (4 tests) 1.66s

 Test Files  2 passed (2)
      Tests  14 passed (14)
```

That block is the capstone's proof of concept, on the record: no path reaches an illegal cart state, and a declined card leaves the cart byte-identical.

### Step 2 · The end-to-end script, run by hand

These are questions, and the app must answer correctly:

1. **Search answers today's question.** Type `puls` — two products (`d-102`, `d-106`) appear and the URL reads `?search=puls`. Quickly clear the box and type `aero` — the grid must flip to the Aeronaut pair (`d-101`, `d-105`), never lingering on yesterday's letters. The debounce settles on your **last** input; that is "today's question".
2. **The URL is the original global state.** Paste your detail route into a fresh tab — the Lumen display opens from a cold start, no clicks.
3. **Cart invariants under a fast finger.** Add the Lumen display (`d-103`, stock 3) five times fast — the badge climbs to **3** and stays. Zero the headphones — the row disappears, not a ghost with `qty: 0`. Build `2 × d-102 + 1 × d-104` and check the total: 18900 × 2 + 7900 = 45700 cents, displayed as `$457.00` on most Node 22 ICU builds (some render the SGD symbol differently — the digits `457.00` are the contract; money never floats).
4. **Failed payment leaves the cart intact.** Pay with `4000 0000 0000 0002`: the decline message names the cause, the badge and every row are unchanged. Then pay with `4242 4242 4242 4242` — success, an order id, and *now* the cart empties, because success is the only thing allowed to clear it.

> [!IMPORTANT]
> If any line fails, stop the gate. Fix, re-run the script from the top, then continue.

### Step 3 · Gate 1: the clean production build

```bash
npm run build
```

With the standard script — `tsc -b && vite build && cp dist/index.html dist/404.html` (Gate 2 explains the copy) — a clean pass looks like:

```text
> devdeals@0.1.0 build
> tsc -b && vite build && cp dist/index.html dist/404.html

vite v6.0.7 building for production
✓ 48 modules transformed.
dist/index.html                  0.46 kB │ gzip:  0.35 kB
dist/assets/index-C4k9vL2s.css   4.12 kB │ gzip:  1.48 kB
dist/assets/index-B7nQx8Rt.js  184.37 kB │ gzip: 58.90 kB
✓ built in 1.42s
```

Hashes and sizes will differ; the shape must not: `tsc -b` ran first with **zero errors**, and `dist/` holds `index.html`, `assets/`, and `404.html`. Note what dev never did: `npm run dev` transpiles TypeScript away without checking it — only the build's `tsc -b` holds the type line.

### Step 4 · Gate 2: the sub-path build

Wire the base by hand — Vite does not read a `VITE_BASE` variable on its own — and make the fallback part of the build:

```ts
// vite.config.ts — base is wired by hand: Vite does not read VITE_BASE on its own
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const base = process.env.VITE_BASE ?? "/";

export default defineConfig({
  base,
  plugins: [react()],
});
```

```json
// package.json — scripts block (the 404 copy is the GitHub Pages SPA fallback)
{
  "scripts": {
    "dev": "vite",
    "test": "vitest",
    "build": "tsc -b && vite build && cp dist/index.html dist/404.html",
    "preview": "vite preview"
  }
}
```

On Windows, replace `cp` with `copy` — the intent is the copy, not the shell. Build for a fictional deployment under `/devdeals/`:

```bash
VITE_BASE=/devdeals/ npm run build
ls dist
```

```text
404.html
assets
index.html
```

`grep -o 'src="[^"]*"' dist/index.html` should print paths like `/devdeals/assets/index-B7nQx8Rt.js` — the base baked into the asset URLs. Preview it the way it will be served (the env var is set for preview too, because `vite preview` reads the same config):

```bash
VITE_BASE=/devdeals/ npm run preview
```

Open `http://localhost:4173/devdeals/` — Lab 8's lesson applies: the router strips the prefix because `createBrowserRouter` received `basename: import.meta.env.BASE_URL`. If your wiring differs, this gate catches it as every-page-404.

### Step 5 · Gate 3: the stranger's-URL test

This catches what you, the author, can never see — because you click links you built:

1. Open a **fresh incognito window**.
2. Paste `http://localhost:4173/devdeals/products/d-102` — the Pulsar Studio Headphones detail page must appear.
3. Hard-refresh on that deep link — same page, cold start.
4. Click Back — the list returns, still filtered if a `?search=` was in the URL.
5. Paste `/devdeals/xyz` — the styled NotFound screen, not the host's 404.

A deployment passes when a stranger — someone with only the URL — reaches the right screen from a cold start.

### Step 6 · Break It: the gate catches what dev never checks

In Lab 9's `CartBadge`, delete `stock: headphones.stock` from the "Zero the headphones" dispatch, leaving `dispatch({ type: "cart/setQty", productId: "d-102", qty: 0 })`. The dev server keeps running happily — no overlay, no console error — because `npm run dev` strips types without checking them. Now build:

```bash
npm run build
```

```text
> devdeals@0.1.0 build
> tsc -b && vite build && cp dist/index.html dist/404.html

src/components/CartBadge.tsx: error TS2345: Argument of type '{ type: "cart/setQty"; productId: string; qty: number; }' is not assignable to parameter of type 'CartAction'.
  Property 'stock' is missing in type '{ type: "cart/setQty"; productId: string; qty: number; }' but required in type '{ type: "cart/setQty"; productId: string; qty: number; stock: number; }'.
```

The gate refused to produce a bundle — which is the gate working. Fix the dispatch, rebuild, and the pipeline goes green. House rule: **green dev server is not a release; a clean build is.**

## Checklist

- [ ] `npm test` shows 2 files, 14 tests, all passing.
- [ ] The end-to-end script passes: search answers today's question, deep links cold-start, the badge clamps at stock 3, 45700 cents render as `$457.00`.
- [ ] A card ending `0002` declines *helpfully* and leaves badge and rows untouched; the success card is the only path that clears the cart.
- [ ] `npm run build` runs `tsc -b` first and finishes clean; you saw it *refuse* a bundle over the missing-`stock` type lie.
- [ ] `VITE_BASE=/devdeals/ npm run build` bakes the base into the asset URLs, and `dist/404.html` exists.
- [ ] The preview at `http://localhost:4173/devdeals/` serves the app, with `basename: import.meta.env.BASE_URL` in the router.
- [ ] The stranger's-URL test passes in a fresh incognito window: deep link, hard refresh, back, styled NotFound.

## Debugging Challenge

You push `dist/` to GitHub Pages for `https://you.github.io/devdeals/`, open it, and get **a blank white page**. The console:

```text
GET https://you.github.io/assets/index-B7nQx8Rt.js  404 (Not Found)
Failed to load module script: Expected a JavaScript module script but the server responded with a MIME type of "text/html". Strict MIME type checking is enforced for module scripts per HTML spec.
```

You fix it, redeploy, and now the shell *renders* — but every route under `/devdeals/` shows the styled NotFound screen, including `/devdeals/` itself. A third deploy later, the app works but the header logo is broken: one lone `GET https://you.github.io/logo.png 404 (Not Found)`.

Diagnose before reading the Answer Key. For each phase, name which of the three usual suspects was guilty — **missing `VITE_BASE`**, **missing `basename`**, **absolute asset paths** — map the console evidence to it, and give the exact one-line fix. Then state the diagnosis *order* you will use next time, from the console and Network tab alone.

## Stretch Goals

1. **Automate the gate.** Add a `"gate"` script chain (`test && build && node scripts/checkDist.mjs`) asserting `dist/404.html` exists, `dist/index.html` has no `src="/assets/` absolute leak, and the bundle contains nothing that looks like a secret (`sk_`, `api_key`).
2. **Pre-commit the invariant.** Wire the suite into a pre-commit hook (simple-git-hooks or Husky). Decide — in your own notes — whether that is discipline or bureaucracy for a solo project; the reasoning is the point.
3. **Headers, for real.** On a host that supports `_headers` files, add a basic Content Security Policy and `X-Content-Type-Options: nosniff`, reload, and confirm no console violations.

## Self-Assessment

| Score | What it looks like |
| --- | --- |
| 1 | The app works on my machine; I have never pasted a URL into a fresh profile. |
| 2 | Tests and build pass, but the deploy story (base, basename, 404.html) is cargo-cult commands. |
| 3 | The full gate runs green: 14 tests, clean build, sub-path bundle with fallback, stranger's test passes. |
| 4 | I can map each blank-page console signature to its suspect in seconds and quote the one-line fix. |
| 5 | I can teach the three-agreements model and defend why the gate refuses a red test or a dirty type check. |

## Answer Key

### Debugging Challenge — the three phases, the three suspects, the one-line fixes

**Phase 1: blank page, module-script MIME error, 404 on `/assets/index-*.js`.** Suspect: **missing `VITE_BASE`**. Read the URL that 404'd: `https://you.github.io/assets/index-B7nQx8Rt.js` was requested from the *domain root*, but the site lives under `/devdeals/` — GitHub Pages answered with its 404 *page*, which is HTML, and the module loader refused it for being `text/html` instead of JavaScript: that is the MIME error's exact role. One-line fix: `VITE_BASE=/devdeals/ npm run build` (equivalent: `npm run build -- --base=/devdeals/`), so the asset URLs in `dist/index.html` become `/devdeals/assets/...`.

**Phase 2: shell renders, every route under `/devdeals/` shows NotFound.** Suspect: **missing `basename`**. The console is silent now — assets load, React mounts — which is why this suspect is harder: nothing crashed; the app is *working as programmed* on a wrong premise. The router received `/devdeals/`, knew only routes defined at `/`, matched the catch-all, and rendered NotFound faithfully. One-line fix: `{ basename: import.meta.env.BASE_URL }` in `createBrowserRouter`'s options — the router inherits the bundler's agreement instead of assuming `/` (Lab 8's rehearsal paying off; the two agreements must come from one source).

**Phase 3: app fine, one logo 404 at `/logo.png`.** Suspect: **absolute asset paths authored by hand**. The tell is scope: one asset, everything else fine. Some JSX says `src="/logo.png"` — a root-absolute path the bundler never rewrites, because Vite only rebases URLs it *manages* (imported assets and the built `index.html`). One-line fix: `import logo from "../assets/logo.png"` and `src={logo}` (or, for a `public/` file, `src={`${import.meta.env.BASE_URL}logo.png`}`).

**The diagnosis order:** (1) Network tab first — a 404/MIME error on the bundle means *base*. (2) Assets load but the app renders wrong (NotFound everywhere) means *basename*. (3) The app is right except for a *single* asset means hand-written root-absolute paths. The console genuinely sorts the cases — "read the console bottom-up" is a method, not a slogan.

### The end-to-end numbers, checked

- `puls` matches `d-102` and `d-106` (both names contain "Pulsar"); `aero` matches `d-101` and `d-105`. The debounce firing on your last keystroke is what makes "today's question" literal — `useDebounced` from Lab 7 coalesces the burst, and only the settled value drives the filter and the URL.
- Cart total: 18900 × 2 + 7900 = 45700 cents; `Intl.NumberFormat("en-SG", { style: "currency", currency: "SGD" }).format(45700 / 100)` prints `$457.00` on a stock Node 22 ICU build. The division by 100 happens once, at the display edge — money stays integer cents everywhere it moves.
- `d-103` has `stock: 3`; Lab 9's `cart/add` clamps at the ceiling, so five fast clicks produce three items and two honest no-ops (same reference returned — no re-renders for the extra clicks).
- The decline card ends in `0002`; `checkout` strips spaces and checks the suffix. The tests prove the *contract* (cart untouched on decline); the manual script proves the *experience* — humans and tests checking different claims about the same behavior.

### Why `404.html` is a copy of `index.html`

GitHub Pages has no rewrite rules: for a path with no file, it serves one special file, `404.html`. Ship a byte-copy of `index.html` there and the cold start works: the fallback loads the SPA, React Router reads the *real* URL, `basename` strips `/devdeals/`, and the detail route matches. That is why the build script bakes the copy in — a fallback that must be remembered is a fallback that will be forgotten, and the gate prefers artifacts over memory. Hosts with rewrite rules (Netlify, Vercel, Nginx) use their own configuration instead — Chapter 24's table maps each host to its mechanism.

### Why the gate runs `tsc -b` first

`npm run dev` serves your code through esbuild, which *strips* types without checking them — the same file that compiles in dev can hold the `stock`-less dispatch the Break It step staged. `tsc -b` is the only stage that reads your types as claims and refuses the build when one is false, and it runs before the bundle because a type lie discovered after minification is the same lie at ten times the diagnosis cost. Four sentences, one gate: tests prove no illegal cart state and an untouched cart after decline; the build produces checked, bundled, fallback-carrying artifacts; deployment makes bundler base, router basename, and server fallback agree on one path; the stranger's test runs the release the way a user does — cold, link-first, no context.
