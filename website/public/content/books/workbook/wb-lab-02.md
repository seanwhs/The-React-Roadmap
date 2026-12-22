# Lab 2 · The JSX Drill Sergeant

Companion to Chapter 3 — *JSX: HTML's Smarter Cousin*. Chapter 3 promised that you can predict what any JSX line compiles to; this lab collects the reps that make the promise true. You will build one drill sheet of ten self-contained drills — interpolation, the attribute Rosetta Stone, fragments, conditionals with their traps — staging the zero-ghost bug on purpose, watching it render, and fixing it. "JavaScript first, React second": every rule here is ordinary JavaScript wearing a costume.

## The Target

A running `tasktracker` app whose screen is a numbered drill sheet:

- Drill 1 shows `3 tasks for Ada (ADMIN)` — expressions evaluated inside braces.
- Drill 2 renders a form with a working click handler; the console prints on click.
- Drill 3 shows a button styled from an object, `borderRadius` and all.
- Drill 4 renders two siblings with no wrapper element between them.
- Drills 5–6 show the ternary and the boolean-guarded `&&` behaving exactly as predicted.
- Drill 7 shows the zero ghost: a stray `0` on screen from the broken version, gone in the fixed one.
- Drill 8 renders a two-item list from `Array.map`, each row carrying a key.
- Drill 9 shows a hostile `<img src=x onerror=alert(1)>` string rendered as inert text — no image, no script, no alert.
- Drill 10 renders nothing from its comment lines, and its image tag closes itself.

And the real target: given any line of your JSX, you can write the function call it compiles to.

## The Concept

**What** is JSX? A syntax extension that compiles to ordinary function calls from React's JSX runtime. An element is a plain object — a *description* of the screen, not a DOM node. **Why** markup inside JavaScript? Because then everything is JavaScript: loops are `Array.map`, conditionals are ternaries and `&&`, and there is no template dialect with its own rules to learn.

**When** does JSX mean what it looks like, and when does it surprise you? The surprises all come from the disguise. Attributes become object properties, so `class` must become `className` (`class` is a reserved word). Values inside braces must be *expressions* — things that evaluate — so `if` statements cannot enter; a ternary can. Logical `&&` returns *one of its operands*, not a boolean — so a falsy number on the left side renders as itself.

**How** does user content stay safe? Interpolated strings are treated as text: every `<` is escaped on its way into the real DOM. Data enters JSX through braces and arrives inert; markup comes only from elements in your code. That one-way door is why the deliberate escape hatch is named `dangerouslySetInnerHTML` — a warning label in camelCase.

## Time & Prerequisites

**Time:** 30–40 minutes, including the Break step and the predict-then-check loop.

**Prerequisites:** Lab 1 done — the `tasktracker` project runs with `npm run dev`. Chapter 3 read, ideally twice for the conditional section; the drills deliberately revisit its examples.

## The Work

1. **Explain — the drill sheet's one rule.** You will type the complete file below, but before each save you *predict*: say out loud what each drill will render. The screen then grades you. That predict-check loop is the lab; the file is just the apparatus.

2. **Build — type the drill sheet.** Replace `src/App.tsx` with this complete file. Ten drills, one shell, no elisions:

   ```tsx
   // src/App.tsx — Lab 2: the drill sheet. Ten drills, one shell.
   // Predict what each drill renders BEFORE you save, then check the screen.

   // Drill 1 — interpolation: braces run one EXPRESSION. Statements never enter.
   const count = 3;
   const user = { name: "Ada", role: "admin" };

   function Drill1() {
     return (
       <p>
         {count} tasks for {user.name} ({user.role.toUpperCase()})
       </p>
     );
   }

   // Drill 2 — the attribute Rosetta Stone: className, htmlFor, function events.
   function Drill2() {
     return (
       <form className="drill-card" onSubmit={(e) => e.preventDefault()}>
         <label htmlFor="drill-name">Name</label>
         <input id="drill-name" className="drill-input" />
         <button type="button" onClick={() => console.log("drill 2: the handler fired")}>
           Click me
         </button>
       </form>
     );
   }

   // Drill 3 — style takes an OBJECT: outer braces escape JSX, inner braces
   // are the object literal. Numbers get "px" automatically.
   function Drill3() {
     return (
       <button type="button" style={{ background: "indigo", borderRadius: 8, padding: "8px 16px" }}>
         Styled with an object
       </button>
     );
   }

   // Drill 4 — one root per return; a fragment groups without a DOM node.
   function Drill4() {
     return (
       <>
         <strong>Two siblings,</strong>
         <span> one return, zero wrapper nodes.</span>
       </>
     );
   }

   // Drill 5 — the ternary: exactly one of two branches renders.
   function Drill5({ done }: { done: boolean }) {
     return <p>{done ? "Done" : "Pending"}</p>;
   }

   // Drill 6 — && renders something or nothing — when the left side is BOOLEAN.
   function Drill6({ remaining }: { remaining: number }) {
     return <p>{remaining > 0 && <span>{remaining} tasks left</span>}</p>;
   }

   // Drill 7 (staged) — the zero ghost: `&&` returns one of its OPERANDS.
   // When remaining is 0, the expression evaluates to 0 — and React renders it.
   function Drill7Broken({ remaining }: { remaining: number }) {
     return <p>{remaining && <span>{remaining} tasks left</span>}</p>;
   }

   // Drill 7 (fixed) — make the left side genuinely boolean first.
   function Drill7Fixed({ remaining }: { remaining: number }) {
     return <p>{remaining > 0 && <span>{remaining} tasks left</span>}</p>;
   }

   // Drill 8 — a list is Array.map; every element carries a key from the DATA.
   const drillTasks = [
     { id: "t-1", title: "Read Chapter 3" },
     { id: "t-2", title: "Do the drills" },
   ];

   function Drill8() {
     return (
       <ul>
         {drillTasks.map((task) => (
           <li key={task.id}>{task.title}</li>
         ))}
       </ul>
     );
   }

   // Drill 9 — user content is safe by default: strings arrive as inert text.
   function Drill9() {
     const sneaky = "<img src=x onerror=alert(1)>";
     return <p>{sneaky}</p>;
   }

   // Drill 10 — comments and self-closing tags: JSX comments are brace-wrapped
   // JS comments, and every non-text tag closes.
   function Drill10() {
     return (
       <div className="drill-card">
         {/* this line is a JSX comment — it renders nothing */}
         <img src="vite.svg" alt="The Vite logo" />
       </div>
     );
   }

   export default function App() {
     return (
       <main className="app">
         <h1>Lab 2 · The JSX Drill Sergeant</h1>
         <h2>Drill 1 — interpolation</h2>
         <Drill1 />
         <h2>Drill 2 — the Rosetta Stone</h2>
         <Drill2 />
         <h2>Drill 3 — style is an object</h2>
         <Drill3 />
         <h2>Drill 4 — one root, fragments</h2>
         <Drill4 />
         <h2>Drill 5 — ternary</h2>
         <Drill5 done={true} />
         <Drill5 done={false} />
         <h2>Drill 6 — && with a boolean guard</h2>
         <Drill6 remaining={3} />
         <Drill6 remaining={0} />
         <h2>Drill 7 — the zero ghost</h2>
         <p>Broken, remaining = 0:</p>
         <Drill7Broken remaining={0} />
         <p>Broken, remaining = 3:</p>
         <Drill7Broken remaining={3} />
         <p>Fixed, remaining = 0:</p>
         <Drill7Fixed remaining={0} />
         <p>Fixed, remaining = 3:</p>
         <Drill7Fixed remaining={3} />
         <h2>Drill 8 — a list from map</h2>
         <Drill8 />
         <h2>Drill 9 — user content is text</h2>
         <Drill9 />
         <h2>Drill 10 — comments and closing</h2>
         <Drill10 />
       </main>
     );
   }
   ```

3. **See — check every prediction.** Save and read the screen against the Target list. The two that grade hardest: Drill 6 with `remaining = 0` renders *nothing* (an empty `<p>`), while Drill 7 broken with `remaining = 0` renders a bare `0`. Drill 9 shows the raw string, angle brackets and all. Click Drill 2's button; the console prints `drill 2: the handler fired`.

   **Question (answer in the key):** Drill 6 and Drill 7 differ by exactly two characters (`> 0`). Why does that change separate nothing from a ghost zero?

4. **Break — speak HTML to React, on purpose.** In Drill 10, change `className="drill-card"` to `class="drill-card"` and save. It *compiles* — and the browser console warns:

   ```text
   Warning: Invalid DOM property `class`. Did you mean `className`?
       at div
       at Drill10
       at App
   ```

   **Fix it** by restoring `className`. Then strip the fragment from `Drill4` so two elements sit side by side as the bare return. This one fails *earlier*, at compile time, in the terminal where Vite runs:

   ```text
   [plugin:vite:react-babel] /src/App.tsx: Adjacent JSX elements must be wrapped
   in an enclosing tag. Did you want a JSX fragment <>...</>?
   ```

   **Fix it** by restoring the fragment. File the two error shapes away: runtime warnings teach after the damage; the compiler teaches before it.

5. **Teach — compile three lines from memory.** On paper, write the function-call form of Drill 1's `<p>`, Drill 3's `<button>`, and Drill 5's ternary. Compare with the Answer Key's compilation table — every mis-translation is a rule you half-own.

## Checklist

- [ ] The drill sheet renders, and every drill matches the Target list.
- [ ] Drill 6 with `remaining = 0` renders nothing; Drill 7 broken with `remaining = 0` renders a bare `0` — and you can explain the difference in one sentence.
- [ ] Drill 9 renders the hostile string as inert text: no alert, no broken image, raw angle brackets visible.
- [ ] You saw the `class` console warning and the adjacent-elements compile error, and fixed both.
- [ ] You wrote the compiled function-call form of three JSX lines from memory and checked them against the key.
- [ ] Every drill element that needs a key has one taken from data, and you can say why keys are not optional in spirit.

## Debugging Challenge

A teammate reports: "the audit button fires the moment the page loads — before anyone clicks anything — and after that the button does nothing when clicked." Here is the component, complete:

```tsx
// src/components/AuditButton.tsx — reported: fires on page load, then dead
function AuditButton({ onAudit }: { onAudit: () => void }) {
  return (
    <button onClick={onAudit()}>
      Run audit
    </button>
  );
}
```

There is no console error and no warning. Diagnose before reading the key: **what exactly does `onClick={onAudit()}` do at render time, in what order do things happen, and what is the one-character-class fix?** Bonus question: why is this bug invisible to the compiler?

## Stretch Goals

- **The badge, three ways:** write a `RoleBadge({ role }: { role: string })` component that renders `Admin` when `role === "admin"` and nothing otherwise — once with a ternary, once with boolean-guarded `&&`, once with a computed variable. Then write a sentence on when each reads best.
- **The two-brace stare-down:** render a card whose `style` sets `fontSize`, `borderRadius`, and `backgroundColor` from a `theme` object defined outside the component. Predict the compiled call before saving.
- **The escape-room check:** add a task title containing `<script>alert(1)</script>` to Drill 8's data, render it through the map, and prove from DevTools → Elements that the script text arrives escaped — then name the door the data went through.

## Self-Assessment

Core skill of this lab: **predicting what JSX compiles to — and rendering conditionals without staging a ghost.**

| Score | What it sounds like |
| --- | --- |
| 1 | The screen mostly matches, but I am copying brace patterns I could not explain. |
| 2 | I can explain className, htmlFor, and why braces take expressions, not statements. |
| 3 | I can compile most JSX lines to function calls with the book open, and I caught the zero ghost on my own screen. |
| 4 | I predicted every drill's output before saving — including the `&&` operand semantics — and diagnosed both Break errors. |
| 5 | I could write the compilation table for all ten drills cold, and teach the ternary-vs-&& decision rule with examples. |

## Answer Key

### The Debugging Challenge, diagnosed

**What happens, in order.** `onClick={onAudit()}` *calls* `onAudit` during rendering — not on click. React evaluates JSX attribute values when it builds the element object: the expression `onAudit()` runs right then, its return value (`undefined`, since audit handlers return nothing) becomes the `onClick` prop. The "fires on page load" report is exact: the handler runs once per render, at render time. The button then receives `onClick={undefined}` — no handler at all — and clicking it does nothing forever. One cause, one effect: the call and the click were never connected.

**The fix** — pass the function itself, not its result:

```tsx
// src/components/AuditButton.tsx — fixed: a reference, not a call
function AuditButton({ onAudit }: { onAudit: () => void }) {
  return (
    <button onClick={onAudit}>
      Run audit
    </button>
  );
}
```

If arguments were needed, the idiom is an arrow created now and called later: `onClick={() => onAudit(id)}`. React names event props for functions; parentheses mean "run this now".

**Why the compiler stays silent:** `onAudit()` is a legal expression of type `void`, and `onClick` accepts `undefined` in its signature (all event props are optional). Nothing violates a type — the line violates an *intent*. That is why the bug ships so often: no squiggle, no warning, a dead button. The cure is the rule, not the tooling: event props take function *references*.

### Step Questions, answered

**Step 3 — why do two characters (`> 0`) separate nothing from a ghost zero?** JavaScript's `&&` does not return a boolean; it returns one of its operands: truthy left side → the right side; falsy left side → the left side *itself*. With `remaining > 0`, the left side is `false` — a real boolean — so the expression is `false`, and React renders nothing for `false`. With bare `remaining` set to `0`, the expression evaluates to the number `0` — and React renders it as text. The ghost is not a React bug; it is JavaScript semantics arriving through a door React treats as honest data. Guard with real booleans (`remaining > 0`, `Boolean(x)`) or use a ternary with an explicit `: null`.

**Step 4 — why does the compiler catch one error and only warn on the other?** Adjacent JSX elements are a *syntax* problem: a function returns one value, and two bare siblings are not one value — the transpiler fails before the browser runs anything. `class="drill-card"` is legal syntax producing a legal (if wrong) property name; React renders it and warns at runtime. Worth remembering: syntax errors fail fast and loud; semantic misses warn late; only the discipline of prediction catches the rest.

### The compilation table

React 19's automatic runtime compiles JSX to `jsx` (and `jsxs`) calls from `react/jsx-runtime` — conceptually, "tag becomes `type`, attributes become the props object, children become further arguments". You never write these calls; the drill is reading them. Conceptual form (multiple static children are often batched into `jsxs`; the shape, not the helper name, is the lesson):

**Drill 1** — expressions are evaluated at render; their *values* become children:

```tsx
// <p>{count} tasks for {user.name} ({user.role.toUpperCase()})</p>
const el = jsx("p", null, count, " tasks for ", user.name, " (", user.role.toUpperCase(), ")");
// renders: 3 tasks for Ada (ADMIN)
```

**Drill 2** — attributes become the props object; the handler is passed by reference:

```tsx
// <input id="drill-name" className="drill-input" />
const input = jsx("input", { id: "drill-name", className: "drill-input" });
// <button type="button" onClick={() => console.log("drill 2: the handler fired")}>
const button = jsx("button", { type: "button", onClick: () => console.log("drill 2: the handler fired") }, "Click me");
```

**Drill 3** — the outer braces are the JSX escape; the inner braces are one object argument:

```tsx
// <button style={{ background: "indigo", borderRadius: 8, padding: "8px 16px" }}>
const el = jsx("button", {
  style: { background: "indigo", borderRadius: 8, padding: "8px 16px" },
}, "Styled with an object");
```

**Drill 4** — a fragment is a call with the fragment *type*, no tag of its own:

```tsx
// <><strong>Two siblings,</strong><span> one return, zero wrapper nodes.</span></>
const el = jsxs(Fragment, null, jsx("strong", null, "Two siblings,"), jsx("span", null, " one return, zero wrapper nodes."));
```

**Drill 5** — the ternary is one expression; the compiler sees whichever call it evaluates to:

```tsx
// <p>{done ? "Done" : "Pending"}</p>
const el = jsx("p", null, done ? "Done" : "Pending");
```

**Drills 6 and 7** — `&&` is likewise one expression; the ghost is visible in the compiled form:

```tsx
// Drill 6: <p>{remaining > 0 && <span>{remaining} tasks left</span>}</p>
const el = jsx("p", null, remaining > 0 && jsx("span", null, remaining, " tasks left"));
// remaining = 0 → the expression is `false` → nothing renders.

// Drill 7 broken: <p>{remaining && <span>{remaining} tasks left</span>}</p>
const el = jsx("p", null, remaining && jsx("span", null, remaining, " tasks left"));
// remaining = 0 → the expression is `0` → React renders the number 0 as text.
```

**Drill 8** — `map` produces an *array* of calls, each carrying a key on its props:

```tsx
// <ul>{drillTasks.map((task) => <li key={task.id}>{task.title}</li>)}</ul>
const el = jsx("ul", null, drillTasks.map((task) =>
  jsx("li", { key: task.id }, task.title),
));
```

**Drill 9** — the string is a child argument like any other; escaping happens later, at DOM time:

```tsx
// <p>{sneaky}</p>
const el = jsx("p", null, "<img src=x onerror=alert(1)>");
// The description holds a plain string; React inserts it as TEXT, so the
// browser receives escaped markup (every < arrives as &lt;) and no image or
// script is ever created.
```

**Drill 10** — comments compile away entirely; the image tag closes itself:

```tsx
// <div className="drill-card">{/* comment */}<img src="vite.svg" alt="The Vite logo" /></div>
const el = jsx("div", { className: "drill-card" }, jsx("img", { src: "vite.svg", alt: "The Vite logo" }));
```

### The Teach step — model answers

- Drill 1's `<p>`: one `jsx("p", children)` call whose children are the evaluated values — `3`, `" tasks for "`, `"Ada"`, `" ("`, `"ADMIN"`, `")"` — because braces run expressions at render time.
- Drill 3's `<button>`: the `style` prop is a single object argument; the double braces are "escape-into-expression" then "object literal", nothing more exotic.
- Drill 5: the ternary never becomes a conditional *call* — it becomes whichever `jsx` call the expression evaluates to, chosen before the runtime sees anything.
