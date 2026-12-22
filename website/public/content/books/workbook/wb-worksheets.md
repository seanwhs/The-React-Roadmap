# Architecture Worksheets

> [!NOTE]
> Four worksheets that turn design from a feeling into a table. The Component-Boundary Canvas decides who owns what before you write a single component. The Cart Action Design Worksheet specifies the reducer's contract before you implement it. The State-Placement Decision Tree gives every piece of state exactly one address. The Effect Contract Worksheet signs every effect up front. They accompany Chapters 5, 7 through 10, and 13 through 14, and Labs 2, 3, 4, 5 and 9. Each worksheet is worked once as an example, then handed to you with guided prompts; the Answer Key at the end completes every fill-in.

## How to use the four together

The worksheets form a sequence, and running them in order is cheap; running them out of order is expensive. The Decision Tree first, because it tells you what state exists at all. The Boundary Canvas second, because it decides which component holds each piece. The Effect Contract third, for every effect the canvas implies. The Cart Worksheet whenever a reducer is involved, because a reducer's contract is its design. Twenty minutes at the desk saves an afternoon of moving state between components — and moving state is the most expensive refactor there is, because every component that reads it has to move with it.

## Worksheet 1: The Component-Boundary Canvas

Before writing components, decide who owns what. Fill one row per component. "Owns state?" means: does the truth live here, or does this component only read it? "Props in" is the data flowing down; "Events out" is the callback props flowing up. The "Verdict" is one sentence judging the design — and "reject" is a legal verdict, sometimes the best one.

### Worked example: TaskTracker (Labs 1 and 2, tasks t-1 through t-4)

| Component | Owns state? | Props in | Events out | Verdict |
| --- | --- | --- | --- | --- |
| `App` | Yes — `tasks: Task[]`, the only copy of the truth | none | none | The owner. Every other component is a function of `tasks`; no duplicates anywhere. |
| `AddTaskForm` | Yes — `draft: string`, typing state that dies on submit | none | `onAdd(title: string)` | Owns only its draft. Submit calls `onAdd` and clears the draft; tasks never live here. |
| `TaskList` | No | `tasks`, `filter` | `onToggle(id)`, `onDelete(id)` | A pure renderer: derives the visible rows and maps them. If it cannot be computed from props, it does not belong here. |
| `TaskItem` | No | `task`, `onToggle`, `onDelete` | forwards clicks through the callbacks | Reads everything from its `task` prop; never copies the task into local state. |
| `StatsBar` | No | `tasks` | none | Derived totals (done count, open high-priority) computed during render — derived, not duplicated. |

Notice the shape: exactly one owner, one draft owner, and three pure readers. If your canvas shows two components that both own the same list, stop coding; the bug is already scheduled. One cause, one effect applies to ownership too: one truth, one home.

### Your turn

Name your components down the first column and force a verdict for every row, even when the verdict is "reject". A component you cannot fill a row for is two components wearing one name; split it and give each half its own row.

| Component | Owns state? | Props in | Events out | Verdict |
| --- | --- | --- | --- | --- |
| *(root component)* | *what truth lives here, if any* | *usually none* | *usually none* | *one sentence judging it* |
| *(feature component)* | *what truth lives here, if any* | *data it receives* | *callbacks it exposes* | *one sentence judging it* |
| *(list or detail component)* | *what truth lives here, if any* | *data it receives* | *callbacks it exposes* | *one sentence judging it* |
| *(small leaf component)* | *what truth lives here, if any* | *data it receives* | *callbacks it exposes* | *one sentence judging it* |

## Worksheet 2: The Cart Action Design Worksheet

A reducer is the single door through which every cart change passes, so design the door before you build it. One row per action. "Allowed state change" is the full extent of what the action may do to state — if your implementation does more, the implementation is wrong. "Forbidden side effects" lists the temptations the reducer must refuse. "Invariant defended" names the rule this action keeps true. The invariants of the cart: qty stays within 1..stock, no duplicate lines, never negative.

### Worked example: `cart/add`

| Action | Payload | Allowed state change | Forbidden side effects | Invariant defended |
| --- | --- | --- | --- | --- |
| `cart/add` | `{ productId: string, qty?: number }` | If no line for this product exists, append `{ productId, qty: min(qty ?? 1, stock) }`; if a line exists, raise its qty without exceeding stock | No fetching stock, no toasts, no localStorage writes, no touching other lines, no changing products | No duplicate lines; qty never leaves 1..stock |

### Your turn: `cart/remove`, `cart/setQty`, `cart/clear`

Fill each italic prompt before you write the corresponding `case`. The completed set is in the Answer Key.

| Action | Payload | Allowed state change | Forbidden side effects | Invariant defended |
| --- | --- | --- | --- | --- |
| `cart/remove` | *what is the smallest payload that identifies exactly one line?* | *which lines may this action touch, and what happens to the rest?* | *what must it never trigger or modify?* | *what rule does removal keep true?* |
| `cart/setQty` | `{ productId: string, qty: number }` | *what happens when qty is 0? above stock? negative?* | *same question, same discipline* | *which invariant is hardest to keep here, and why?* |
| `cart/clear` | *what arguments does it take — and what does that choice prove?* | *what exactly does the state become?* | *what does "clear" not mean?* | *why is an empty cart provably empty afterward?* |

## Worksheet 3: The State-Placement Decision Tree

Every piece of state has exactly one correct address. Run each candidate through the tree before you type `useState`.

```text
Where does this state belong?
|
+-- 1. Is it computed from data you already have?
|       -> It is not state at all. Derive it during render,
|          with useMemo when the computation earns it.
|
+-- 2. Who needs to read it?
    |
    +-- Only the component that manages it
    |       -> Keep it local: useState right there.
    |
    +-- A sibling needs it too
    |       -> Lift it to the closest common ancestor.
    |          Data flows down as props; events flow up as callbacks.
    |
    +-- Many distant readers, several levels apart, rarely changing
    |       -> Context: broadcast, not relay. Right for theme,
    |          session, and the cart in a multi-page app.
    |
    +-- It arrives from the server (fetch, polling)
            -> A custom hook owns it: fetch, abort and a Status
               union live inside; components just read the result.
```

Three refusal tests before you create any new state. Is it a mirror of props? Delete it and read the prop. Is it derivable? Compute it during render. Could two components ever disagree about it? Then it has two owners, and one of them is a lie.

## Worksheet 4: The Effect Contract Worksheet

Every effect signs the same four-part contract: what it sets up, what undoes the setup, which values it watches, and what breaks if the cleanup is skipped. Fill one row per effect before writing the effect — if you cannot fill the Cleanup cell, you are not ready to write the Setup. The first row is worked for you.

| Effect | Setup | Cleanup | Deps | What breaks without cleanup |
| --- | --- | --- | --- | --- |
| Polling interval (worked) | `const id = setInterval(tick, 1000)` | `clearInterval(id)` | `[tick]` — or `[]` when `tick` reads state through a ref | Timers stack on every re-run: one tick per second becomes five, then ten |
| Product search fetch | *what starts the request, and what cancels it?* | *what must run when `query` changes or the component unmounts?* | *which value makes this a different request?* | *what does a slow old response do to a fast new one?* |
| Window resize listener | *what attaches, and to what target?* | *what detaches — and which exact function reference?* | *when does the handler's identity change?* | *how many handlers fire on the third resize?* |
| Debounced save | *what schedules the save, and after how long?* | *what cancels a save that has not happened yet?* | *which values make this a different save?* | *what does storage receive — the last word or the whole typing history?* |

## Answer key

### Cart actions, completed

| Action | Payload | Allowed state change | Forbidden side effects | Invariant defended |
| --- | --- | --- | --- | --- |
| `cart/remove` | `{ productId: string }` | Removes exactly the line with that `productId`; every other line passes through untouched | No fetching, no product changes, no reordering other lines, no storage writes | No duplicate lines stays true; no partial or half-removed line survives |
| `cart/setQty` | `{ productId: string, qty: number }` | Update that line's qty: below 1 removes the line (never negative), above stock clamps to stock, otherwise set it | No fetching, no touching other lines, no changing products | qty stays within 1..stock; a removed line cannot return as a zero-qty ghost |
| `cart/clear` | none | `items` becomes `[]`, and nothing else changes | No product changes, no "cleanup" fetches, no persistence writes | An empty cart is provably empty: no leftover line with qty 0 can resurface |

The empty payload on `cart/clear` is the design lesson: an action with no exceptions needs no arguments. If you catch yourself writing `cart/clearExcept`, the action is doing two jobs — split it into two actions.

### Effect contracts, completed

| Effect | Setup | Cleanup | Deps | What breaks without cleanup |
| --- | --- | --- | --- | --- |
| Product search fetch | `const ctrl = new AbortController(); fetch(url, { signal: ctrl.signal })` | `ctrl.abort()` | `[query]` — a different query is a different request | The slow response to yesterday's query lands last and overwrites the fresh one; the search answers yesterday's question |
| Window resize listener | `window.addEventListener("resize", onResize)` | `window.removeEventListener("resize", onResize)` with the same function reference | `[onResize]`, stabilized with `useCallback` if the handler reads props or state | Every re-run attaches another listener; the third resize fires the handler three times, and it multiplies forever |
| Debounced save | `const id = setTimeout(() => save(draft), 500)` | `clearTimeout(id)` | `[draft, save]` | Every keystroke schedules its own save; storage receives the entire typing history instead of the final text |

The two guard columns rhyme on purpose. Setup and cleanup are a matched pair, and the dependency array is the honesty statement that says when the pair must run again. An effect whose Cleanup cell says "none" is usually a bug wearing a shrug.
