Status: Completed [Parts 0-8] | Active: [Part 9] | Next: [Part 10]

[← Part 8: Performance](part-08-performance.md) · [Part 10: Deployment →](part-10-deployment.md)

# Part 9 · Styling and Accessibility: One Sweep, Two Jobs

> [!NOTE]
> **Where we are:** TaskTracker behaves (Part 7) and performs (Part 8), and it looks like an unstyled draft — because it is one. This part gives the app its face with Tailwind CSS v4, then walks the building the way a user with no mouse would. The two jobs are one job: what your tests query — roles, names, states — is exactly what assistive technology announces. Styling that keeps those intact is accessible by construction.

## The Contract for This Part

Tailwind v4 installed the CSS-first way, design tokens in `@theme`, the whole tree restyled utilities-first with responsive variants, dark mode on a class strategy, and an accessibility sweep that ends in a keyboard-only pass. The house rules adapt cleanly: **everything verifiable** becomes a checklist you can run with the mouse unplugged, and **production-grade from day one** means the design tokens, the focus rings, and the reduced-motion respect ship in the same commit as the colors. No mouse is harmed in this part; one is temporarily unplugged.

## Step 1 · Wire Tailwind v4 into the Workbench

### The Target

Tailwind installed as a Vite plugin, the stylesheet reduced to a single import, and the dev server compiling utility classes on demand.

### The Concept

**What** is Tailwind v4's CSS-first setup? The stylesheet *is* the configuration: one `@import "tailwindcss";` pulls in the framework, and a Vite plugin compiles the utilities your markup actually uses. **Why** no config file this time? Tailwind v3 needed `tailwind.config.js` plus a PostCSS pipeline — a switchboard operator routing every declaration. v4 is a direct line: the CSS declares, the plugin compiles, nothing in between. **When** would you still reach for config? Almost never; even exotic theming now lives in the stylesheet, as Step 2 shows.

The analogy: the setup cost went from furnishing a house through a catalog with delivery forms to pointing at shelves and taking what you need.

### The Implementation

```bash
npm install tailwindcss @tailwindcss/vite
```

```ts
// vite.config.ts
// The Tailwind plugin compiles src/index.css into only the utilities the
// markup uses. vite.config.ts is changed, so the dev server must restart.
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
});
```

```css
/* src/index.css */
/* Everything the hand-rolled Part 3 stylesheet did — .app, .filters,
   .task — is replaced by utilities in Step 3. This line loads the
   framework: preflight resets plus every utility, compiled on demand. */
@import "tailwindcss";
```

### The Verification

Save both files; Vite restarts itself. `npm run dev`, open the app, and expect the page to look *worse*: the hand-written rules are gone, the old class names on the elements are now inert, and the browser default styles show through. That nakedness is the starting line. Troubleshooting:

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Utility classes do nothing at all | The plugin is missing from `vite.config.ts`, or the dev server was not restarted | Add `tailwindcss()` and restart the server |
| `Cannot find package 'tailwindcss'` | Install ran in the wrong directory | Run the install in the project root, next to `package.json` |
| Page renders but with no resets | The `@import` line is missing or not first | It must be the first statement in `src/index.css` |

## Step 2 · Design Tokens in @theme

### The Target

A `@theme` block that names the app's colors and radii — accent, ink, card, badge — and generates utilities from them.

### The Concept

**What** is a design token? A named value for a look: the brand violet is `--color-accent`, not `oklch(0.62 0.17 255)` repeated in twelve files. **Why** tokens before components? Because a restyle that starts from raw values produces twelve slightly different violets; a restyle that starts from names produces one violet everywhere. In Tailwind v4, each `--color-*` token also *generates* utilities — `bg-accent`, `text-accent`, `border-accent` — and each `--radius-*` token becomes `rounded-card`.

The analogy: the paint-chip wall at the hardware store. The house picks its chips once; every room dips into the same palette, and no room invents a shade.

### The Implementation

```css
/* src/index.css — tokens join the import from Step 1 */
@import "tailwindcss";

@theme {
  --color-accent: oklch(0.62 0.17 255); /* the brand violet */
  --color-accent-strong: oklch(0.53 0.19 255); /* hover state, a step darker */
  --color-accent-soft: oklch(0.94 0.03 255); /* tinted backgrounds */
  --color-ink: oklch(0.27 0.02 255); /* body text, near-black with a cool cast */
  --radius-card: 0.75rem;
  --radius-badge: 9999px;
}
```

### The Verification

Give the heading a taste of the palette — temporarily:

```tsx
// src/App.tsx — the h1, temporarily tokenized
<h1 className="text-2xl font-semibold text-accent">TaskTracker</h1>
```

The heading turns violet. That is the token pipeline working end to end: a CSS custom property defined in `@theme`, a utility generated on demand, applied by name. Step 3 keeps the violet and gives everything else its uniform too. Troubleshooting:

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `text-accent` has no effect | The token name and the class suffix disagree | `--color-accent` generates the `-accent` suffix exactly |
| All utilities vanished | A syntax slip inside `@theme` | Check semicolons and the closing brace |
| The violet looks wrong on your screen | Different display, different `oklch` rendering | Tune the numbers; tokens make that a one-line edit |

## Step 3 · Restyle TaskTracker Utilities-First

### The Target

The full tree restyled in place: a card layout with a header, a proper form row, filter buttons with a pressed state you can see, rows with hover and done treatments, the priority badge the `high` field has deserved since Part 2, and `sm:`/`md:` responsive variants — no new stylesheet, no new component library.

### The Concept

**What** is utilities-first? Styling by composing single-purpose classes in the markup: one class per job, combined at the point of use. **Why** it fits this series: there is no naming tax (no inventing `.task-list-container`), no dead CSS (classes exist only where used), and the style lives next to the behavior it styles — the same colocation the tests already rely on. The Part 3 row class `task.done` becomes a conditional template string doing the same job inline.

The analogy: LEGO bricks instead of bespoke furniture per room. Every brick is trivial; the build is in the combination.

> [!NOTE]
> The `dark:` classes below are **inert until Step 4** wires the class strategy. They are written now, with the rest of the styling, so the files do not get rewritten twice.

### The Implementation

```tsx
// src/App.tsx
// The shell: one card, a header with the theme toggle, honest loading and
// error states styled with the same card, sm: and md: responsive variants.
import { useState } from "react";
import { useTasks } from "./lib/useTasks";
import { useRemoteTasks } from "./lib/useRemoteTasks";
import { addTask, filterTasks, toggleTask, type TaskFilter } from "./lib/taskLogic";
import AddTaskForm from "./components/AddTaskForm";
import TaskList from "./components/TaskList";
import ThemeToggle from "./components/ThemeToggle";

export default function App() {
  const { tasks, setTasks } = useTasks();
  const [filter, setFilter] = useState<TaskFilter>("all");
  const { status, reload } = useRemoteTasks({ onSuccess: setTasks });

  const visible = filterTasks(tasks, filter);

  if (status === "loading" || status === "idle") {
    return (
      <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6 md:max-w-3xl">
        <div className="rounded-card bg-white p-6 shadow-sm dark:bg-slate-900">
          <h1 className="text-2xl font-semibold text-accent">TaskTracker</h1>
          <p role="status" className="mt-3 text-ink/70 dark:text-slate-400">
            Fetching your tasks. This takes a moment on a slow network.
          </p>
        </div>
      </main>
    );
  }

  if (status === "error") {
    return (
      <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6 md:max-w-3xl">
        <div className="rounded-card bg-white p-6 shadow-sm dark:bg-slate-900">
          <h1 className="text-2xl font-semibold text-accent">TaskTracker</h1>
          <p role="alert" className="mt-3 text-ink/70 dark:text-slate-400">
            Could not load tasks.
          </p>
          <button
            onClick={reload}
            className="mt-4 rounded-full bg-accent px-5 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-accent-strong motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Try again
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6 md:max-w-3xl">
      <div className="rounded-card bg-white p-6 shadow-sm dark:bg-slate-900">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-2xl font-semibold text-accent">TaskTracker</h1>
          <ThemeToggle />
        </div>
        <AddTaskForm onAdd={(title) => setTasks((current) => addTask(current, title))} />
        <div className="mt-4 flex gap-2">
          {(["all", "open", "done"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              aria-pressed={filter === f}
              className={
                filter === f
                  ? "rounded-badge bg-accent px-4 py-1.5 text-sm font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  : "rounded-badge bg-slate-100 px-4 py-1.5 text-sm font-medium text-ink hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              }
            >
              {f}
            </button>
          ))}
        </div>
        <TaskList
          tasks={visible}
          onToggle={(id) => setTasks((current) => toggleTask(current, id))}
        />
        <p className="mt-4 text-sm text-ink/70 dark:text-slate-400">
          {tasks.filter((t) => t.done).length} of {tasks.length} done
        </p>
      </div>
    </main>
  );
}
```

```tsx
// src/components/AddTaskForm.tsx
// The form as a row on small screens, as a joined bar from sm: upward.
// The label stays visible: it names the input for users and tests alike.
import { useState, type FormEvent } from "react";

export default function AddTaskForm({ onAdd }: { onAdd: (title: string) => void }) {
  const [title, setTitle] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onAdd(title);
    setTitle("");
  }

  return (
    <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-end">
      <div className="flex flex-col gap-1 sm:flex-1">
        <label htmlFor="new-task-title" className="text-sm font-medium text-ink dark:text-slate-300">
          Task title
        </label>
        <input
          id="new-task-title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className="w-full rounded-card border border-slate-300 px-3 py-2 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        />
      </div>
      <button
        type="submit"
        className="rounded-full bg-accent px-5 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-accent-strong motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        Add
      </button>
    </form>
  );
}
```

```tsx
// src/components/TaskList.tsx
// Rows get room, a hover tint, a done treatment that is state (the checked
// box) plus presentation (the line-through) — never color alone — and the
// priority badge for high-priority tasks.
import type { Task } from "../data/tasks";

export default function TaskList({
  tasks,
  onToggle,
}: {
  tasks: Task[];
  onToggle: (id: string) => void;
}) {
  return (
    <ul className="mt-4 flex flex-col gap-1">
      {tasks.map((task) => (
        <li
          key={task.id}
          className={`flex items-center justify-between rounded-card px-3 py-2 ${
            task.done
              ? "bg-slate-50 dark:bg-slate-800/60"
              : "hover:bg-slate-50 dark:hover:bg-slate-800/60"
          }`}
        >
          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={task.done}
              onChange={() => onToggle(task.id)}
              className="size-4 accent-accent"
            />
            <span
              className={
                task.done
                  ? "text-ink/50 line-through dark:text-slate-400"
                  : "text-ink dark:text-slate-100"
              }
            >
              {task.title}
            </span>
          </label>
          {task.priority === "high" && (
            <span className="rounded-badge bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent-strong dark:bg-accent/20 dark:text-accent">
              high
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
```

### The Verification

`npm run dev` and walk the window: below `sm` (640px) the form stacks and the header wraps; from `sm` upward the form joins into a row and the header spreads out. Every `high` row wears the badge. The page is still light-only — the `dark:` classes are waiting for Step 4. Run the Part 7 suite; the restyle must not move a single assertion:

```bash
npm test
```

```text
 Test Files  4 passed (4)
      Tests  16 passed (16)
   Start at  11:02:40
   Duration  2.58s (transform 21%, setup 15%, collect 12%, tests 39%, environment 11%)
```

That green run is the payoff of the doctrine: the tests queried roles and names, and the restyle preserved every one. Troubleshooting:

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `rounded-card` does nothing | The token from Step 2 is missing | Re-check the `@theme` block |
| Responsive variants ignored | Breakpoint typo | It is `sm:` and `md:`, lowercase, attached directly to the class |
| Badge never appears | No seeded task has `priority: "high"` | The seed data has two; add a high-priority task to see it |

## Step 4 · Dark Mode in Ten Lines

### The Target

A `@custom-variant` that re-arms every `dark:` class to follow a `.dark` class on the root element, plus a small toggle that flips it and remembers the choice through Part 5's `useLocalStorage`.

### The Concept

Tailwind's `dark:` variant defaults to the operating system's `prefers-color-scheme` — the sun sets automatically and the user has no say. The class strategy re-arms the variant to follow a `.dark` class instead, which puts a light switch on the wall: the user decides. **Why** a class rather than another media query? Because a choice that belongs to the user belongs to a state you control, and state you control can be persisted.

The analogy: `prefers-color-scheme` is dusk handled by the building; the class strategy is a lamp with a switch. The switch state lives in `useLocalStorage` — the generic hook from Part 5, earning its keep outside the task ledger.

### The Implementation

```css
/* src/index.css — the variant joins the import and the @theme block */
@import "tailwindcss";

@custom-variant dark (&:where(.dark, .dark *));

@theme {
  --color-accent: oklch(0.62 0.17 255);
  --color-accent-strong: oklch(0.53 0.19 255);
  --color-accent-soft: oklch(0.94 0.03 255);
  --color-ink: oklch(0.27 0.02 255);
  --radius-card: 0.75rem;
  --radius-badge: 9999px;
}
```

```tsx
// src/components/ThemeToggle.tsx
// The light switch. The effect moves the .dark class on the root element,
// which every dark: variant in the app follows; the choice persists.
import { useEffect } from "react";
import { useLocalStorage } from "../lib/useLocalStorage";

export default function ThemeToggle() {
  const [theme, setTheme] = useLocalStorage<"light" | "dark">("tasktracker.theme", "light");

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  return (
    <button
      type="button"
      onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
      aria-pressed={theme === "dark"}
      className="rounded-full border border-slate-300 px-4 py-1.5 text-sm text-ink transition-colors duration-150 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      {theme === "dark" ? "Light" : "Dark"}
    </button>
  );
}
```

`ThemeToggle` is already mounted in `App.tsx`'s header from Step 3 — no further edits needed.

### The Verification

`npm run dev`, click the toggle, and the whole card flips to the dark palette — every `dark:` class wakes at once. Reload the page: the choice survives, because it lives under the `tasktracker.theme` key. Two console probes:

```text
> document.documentElement.classList
DOMTokenList ['dark']
> localStorage.getItem('tasktracker.theme')
'"dark"'
```

Troubleshooting:

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `dark:` classes stay inert | The `@custom-variant` line is missing | It must appear after the import, before use |
| Toggle flips but colors do not | The class landed on the wrong element | It goes on `document.documentElement` — the root |
| The choice forgets itself | `useLocalStorage` key mismatch between write and read | The key is `"tasktracker.theme"` in both directions |

## Step 5 · The Accessibility Sweep

### The Target

One deliberate pass over the finished UI: landmarks, labels, pressed states, focus rings, a keyboard-only run, and reduced-motion respect. Most of it is already true — and that is the point.

### The Concept

**What** is the sweep? Reading the page through the accessibility tree — the DOM's spoken edition, the same surface Part 7's tests queried. A screen reader is a browser that speaks that tree: `main` is announced as the region, `ul` as a list with items, `button` as a button with its text, `aria-pressed` as on or off, the labeled input as "Task title, edit text." **Why** most of it is already true: semantic elements were never given up (`main`, `ul`, `button`, `label`), Part 6 added `aria-pressed`, Part 7 made the label load-bearing. The sweep *verifies* rather than rescues.

The analogy for the whole sweep: you have been writing the spoken edition all along without reading it aloud. Today, you read it aloud.

### The Implementation

One new edit: the three filter buttons are a *group* acting as a set — say so:

```tsx
// src/App.tsx — the filter row gains group semantics
<div role="group" aria-label="Filter tasks" className="mt-4 flex gap-2">
```

Everything else the sweep verifies is already standing in the tree from Parts 6 through 9; this line is the only code the pass requires.

### The Verification

The manual checklist, axe-style — each box is a claim you can prove:

- [ ] The page has exactly one `main` landmark, and the task list is a real `ul`
- [ ] The input has a visible, programmatic label ("Task title" via `htmlFor`)
- [ ] Every filter button announces its pressed state (`aria-pressed`), and the group is announced as "Filter tasks"
- [ ] Every interactive element shows a visible focus ring (`focus-visible:outline-accent` — check each with Tab, not by trusting the class)
- [ ] Done tasks are marked by state (checked box) and presentation (line-through), never by color alone
- [ ] With DevTools' Rendering tab emulating `prefers-reduced-motion: reduce`, no transitions run (the `motion-reduce:transition-none` classes hold)
- [ ] Text on `bg-accent` buttons passes the contrast checker in the DevTools color picker (4.5:1 for body-size text)

Then the keyboard-only run: unplug the mouse (or resist it), press Tab once per stop, and record the order:

```text
Tab stops, in DOM order:
  1. Dark                      (theme toggle)
  2. Task title, edit text     (input)
  3. Add                       (submit button)
  4. all    pressed            (filter group reached)
  5. open   not pressed
  6. done   not pressed
  7. checkbox, not checked     (first row; Space toggles it)
  8. checkbox, checked         (next row)
  ...                          (one stop per visible row)
  n. Enter on the focused Add button submits the form
```

Space toggles the focused checkbox, Enter in the input submits, Escape does nothing because nothing opens — every control works with two keys. Troubleshooting:

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| No focus ring visible | Ring color equals the background | The outline token contrasts on both palettes; verify in dark mode too |
| Tab order feels wrong | Visual order diverges from DOM order | Keep DOM order as the reading order; restyle, do not reorder |
| Screen reader says "pressed" with no state shown | `aria-pressed` present but no visual pressed style | Keep the filled/outline pair from Step 3 |
| Transitions still run in the emulation | `motion-reduce:transition-none` missing on that element | Add it next to every `transition-colors` |

> [!IMPORTANT]
> **Part 9 · Key Concepts**
>
> - Tailwind v4 is CSS-first: one import, one Vite plugin, the stylesheet as the configuration.
> - `@theme` tokens name the look once and generate utilities from each `--color-*` and `--radius-*`.
> - Utilities-first keeps style next to behavior; Part 7's role-and-name queries prove a restyle can ship with zero test changes.
> - Dark mode via `@custom-variant dark` puts a light switch in the user's hand; the switch state persists in `useLocalStorage`.
> - The accessibility tree is the DOM's spoken edition — the same surface your tests query by role and name.
> - `motion-reduce:transition-none` is the respect switch for vestibular sensitivity; it ships with the transitions, not after.

## Deep Dive & Reference

Trade-offs worth arguing about. Utilities-first versus CSS modules versus a component library: utilities cost verbosity at the point of use and buy zero dead CSS, no naming tax, and total colocation; modules buy shorter markup at the cost of an indirection; a library buys polish at the cost of someone else's design decisions and bundle weight. For a small app with one accent color, utilities win on every axis that matters; when a repeated pattern grows beyond three occurrences, extracting a component beats extracting a class. Class-based dark mode versus the media query: the class costs one `@custom-variant` line and buys user control — always worth it when the choice is a preference rather than an accessibility requirement. Manual sweep versus automated tools: `eslint-plugin-jsx-a11y` and axe-core catch a useful minority of issues statically and at runtime, and they are worth wiring in; the keyboard pass catches what they structurally cannot — whether the experience *works* without a mouse.

| Variant or utility | What it generates | Used in |
| --- | --- | --- |
| `bg-accent`, `text-ink` | Utilities from `@theme` color tokens | Buttons, text, badges |
| `rounded-card`, `rounded-badge` | Utilities from `@theme` radius tokens | Card, pills, rows |
| `sm:`, `md:` | Responsive variants at 640px and 768px | Form row, header, container width |
| `dark:` | Dark-palette variants following the `.dark` class | Every restyled element |
| `focus-visible:outline-2 outline-accent` | Keyboard-only focus ring | Every interactive element |
| `motion-reduce:transition-none` | No transitions under `prefers-reduced-motion` | Buttons, toggle |
| `size-4`, `accent-accent` | Sizing and native checkbox tint | Row checkboxes |

## What's Next

TaskTracker behaves, performs, and now looks the part on every screen, in both palettes, under any input device. Part 10 sends it into the world: [deployment](part-10-deployment.md) — the production build, base paths, the single-page fallback, and a GitHub Actions pipeline that ships every push without a secret in sight.
