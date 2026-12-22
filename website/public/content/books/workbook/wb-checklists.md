# Checklists & Review Gates

> [!NOTE]
> This section is the workbook's quality-control room. It condenses the rules of Chapters 5 through 24 into four gates: one for effects, one for lists, one for forms, and one for shipping. Run the first three before you merge any feature into a lab branch, and the last before anything touches a real URL. The gates accompany every lab (Labs 1 through 12); the Ship Checklist is the graded finale of Lab 12. A gate exists to convert "I think it is done" into "here is the evidence that it is done" — everything verifiable.

## Why gates, not vibes

A checklist is not bureaucracy; it is a memory prosthetic. Pilots with decades of experience still read theirs aloud, because the failures they guard against are precisely the ones that feel too small to check. Your four gates work the same way. Each one targets a bug family that has already bitten you in this book: effects that never stop, lists that lose track of their rows, forms that lie about their state, and deployments that 404 themselves. Under pressure you will forget rules. You will not forget a checklist item you have just read aloud, because it is sitting on the page in front of you, demanding evidence.

Two house rules make the gates work. First, every item is checked against evidence — a command's exit code, a line of code, a console screenshot — never against memory. Second, a failed item is not a failure of you; it is the gate doing its job. Finding it in the lab costs a minute. Finding it in production costs an afternoon and a small amount of dignity.

## Gate 1: The Effect Gate

Why this gate exists: an effect is code that runs after render to touch the world outside your components — the network, timers, subscriptions, other people's DOM. React controls render; it does not control what you do after it. That is why every classic effect bug has the same anatomy: a setup that starts something with no cleanup to stop it, or a dependency array (the list of values React watches to decide whether to run the effect again) that does not match what the effect actually reads. One cause, one effect: an effect should do exactly one job, and its cleanup should undo exactly that job.

- [ ] Every effect that starts something — a fetch, a timer, a subscription — returns a cleanup that undoes exactly what the setup started.
- [ ] Every fetch creates an `AbortController`, passes its `signal` to `fetch`, and the cleanup calls `abort()`.
- [ ] Every response handler carries a latest-wins guard, so a slow answer to an old question cannot overwrite a fast answer to the current one.
- [ ] The dependency array lists every reactive value the effect reads: exact, complete, no "it happens to work without it".
- [ ] No effect computes derived data — filtered lists, totals, formatted strings — that render could compute directly.
- [ ] No side effect runs during render: no network calls, no `document` writes, no logging into state. Render calculates; effects act.

## Gate 2: The List Gate

Why this gate exists: a list render is a negotiation between two trees. React matches rows between the previous render and this one by key — the identity tag you attach to each element — and rebuilds only what moved. Give React stable identities and the diff is surgical. Give it array indexes on a list that reorders or deletes, and rows will trade state like con artists trading coats. The second half of this gate protects your data: arrays in state are read-only property, and any function that mutates them is lying about having produced an update.

- [ ] Every key comes from stable data the row owns, such as `task.id` — never from the array index of a list that can reorder or delete.
- [ ] The mutation honesty test passes: no `push`, `splice`, `sort`, or direct property assignment on anything in state. Every update returns a new array built with `map`, `filter`, `toSorted`, or spread. The reference is the verdict.
- [ ] Filters, sorts and totals are derived during render — with `useMemo` when the computation has earned it — never stored as a second, slowly aging copy of the truth.
- [ ] The empty state answers why and what next ("No tasks match the filter 'done'. Clear it to see the rest."), instead of a bare "Nothing here".

## Gate 3: The Forms Gate

Why this gate exists: forms are a two-way contract in a framework with one-way data flow. The user types into the DOM; React owns the screen. A controlled input (an input whose displayed value comes from React state, and whose changes are written back through `onChange`) keeps the contract honest in both directions. Let either side break it and you get fields that cannot be typed into, validation that shouts on every keystroke, and buttons that freeze without a word.

- [ ] The controlled contract holds in both directions: every input's `value` comes from state, and its `onChange` writes back to the same piece of state.
- [ ] Validation runs on blur and on submit — never on every keystroke — and every message is fix-shaped: it says what to do ("Use at least 3 characters"), not just what went wrong ("Invalid input").
- [ ] The pending state is real and visible: the submit button is disabled while the request is in flight, and the wait is announced with text or `aria-busy`, never a silently frozen button.
- [ ] Every input is wired to a `<label htmlFor>` and `id` pair. Hint text inside the input is a hint, not a label.
- [ ] The submit handler calls `event.preventDefault()`, so the browser does not reload the page and throw away your state.

## Gate 4: The Ship Checklist

Why this gate exists: deployment is where localhost's assumptions go to be audited. A build that works at `localhost:5173` can die at `https://you.github.io/your-repo/` for three boring reasons: asset paths that assume the domain root, a router that was never told about the subpath, and a static host with no idea your app is a single-page application. None of these announce themselves in dev, and all of them are checkable in advance. That is the entire point of this gate: every deployment surprise on this list was avoidable the night before.

- [ ] `tsc -b` exits with zero errors. "But it runs in the browser" is not a type check.
- [ ] `npm test` (Vitest) is green, and at least one test asserts behavior a user could observe.
- [ ] A production build has been made and opened with `VITE_BASE` set to the real deployment subpath — verified in the built `dist/index.html`, not assumed.
- [ ] `dist/404.html` exists after the build: the copy of `index.html` that turns GitHub Pages' 404 page into your router's front door.
- [ ] `<BrowserRouter basename>` receives the same base path the build was made with.
- [ ] No secrets in client code: anything in the bundle is public by definition. Keys live behind a server you control.
- [ ] The console is clean on load: no errors, no missing-key warnings, no `act()` warnings.
- [ ] The stranger's-URL test is done: paste a deep route such as `/products/d-101` into a fresh browser tab and watch it render, not 404.

## How to run a gate

The ritual is the same for all four gates, and it is slower than you think on purpose. Read the item aloud. Produce the evidence: run the command and keep the output; open the file and find the line; load the page and read the console. Only then tick the box. If the evidence does not exist, the item is failed — write down what is missing and go produce it. Nothing else counts. "I did that earlier" is memory, and memory is the thing the gate exists to replace.

Evidence has shapes you can name: the exit code of `tsc -b`; the green summary line of `vitest run`; a grep hit for `basename` in `src/main.tsx`; `dist/404.html` showing up in `ls dist`; a console screenshot with nothing red in it. When a gate item keeps failing across labs, that is not noise — it is your weakest rule telling you which chapter to re-read and which drill set to repeat. Run gates on other people's code too; reviewing through a gate is faster and kinder than reviewing through taste. Everything verifiable. A tick without evidence is not a checkmark; it is a wish.
