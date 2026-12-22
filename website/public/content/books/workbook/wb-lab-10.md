# Lab 10 · Forms: Validate With a Conscience

This lab is **Chapter 14 · Forms: Controlled, Uncontrolled, and the React 19 Way** as a controlled experiment — literally. You will build the *same* checkout address form twice: once the classic controlled way, once with React 19's `<form action>` + `useActionState` + `useFormStatus`, sharing one validation module so the only variable is the wiring. Validation rules are Singapore-real: a non-empty name, an 8-digit phone matching `^(\+65\s?)?[689]\d{7}$`, and a 6-digit postal code. The chapter's conscience requirement is enforced throughout: every error answers *"how do I fix it"*, and every submit state is announced, never silently disabled.

## The Target

- `src/components/AddressFormControlled.tsx` — the controlled contract: every keystroke flows through state, submit validates, errors appear under fields, success swaps the form for a confirmation.
- `src/components/AddressFormAction.tsx` — the React 19 way: uncontrolled inputs with `name` attributes, an async action function, pending read two ways (`isPending` and `useFormStatus`).
- `src/components/SubmitButton.tsx` — a button that knows the form is busy without prop drilling.
- `src/lib/validateAddress.ts` — the rules, written once, imported by both forms.
- A tab switcher in `src/App.tsx` rendering either version.

Both pass the same manual script: paste a bad phone, get a message that shows what a good one looks like; fix it; get a confirmation. And both survive the sabotage the lab stages.

## The Concept

Four questions from Chapter 14:

- **What** is a controlled input? One whose displayed value comes from state and whose changes report back through `onChange` — the screen shows the state and nothing else. An uncontrolled input keeps the DOM's own memory; React seeds it with `defaultValue` and reads it back via `FormData`.
- **Why** two styles? Controlled inputs buy instant, per-keystroke logic (live errors, formatting) at the price of a re-render per keystroke. Uncontrolled inputs buy cheap typing and simple code at the price of no live judgment. React 19's form actions make the uncontrolled style first-class again: the form collects a `FormData` and hands it to your function, and React manages the submission lifecycle — including resetting the form after the action runs.
- **When** each? Controlled when the UI must react *while* typing. Uncontrolled-plus-action when the unit of meaning is the *submission* — exactly a checkout address. Never mix half-and-half by accident: a controlled `value` without `onChange` freezes the field.
- **How** do errors earn their keep? A good message answers the fix, not the failure: not "invalid phone", but "8 digits starting with 6, 8, or 9 — example: 91234567". And submit states must be **announced**: a disabled button during a pending payment prevents double charges, but a bare disabled button hides *why* — the text changes, `aria-busy` flips, and a `role="status"` line speaks to screen readers.

> [!IMPORTANT]
> One conscience rule governs the lab: **an error is a door, not a wall**. It appears when the rule is broken, names the rule, shows the fix, and disappears the moment the field can answer for itself.

## Time & Prerequisites

Honest estimate: **35–45 minutes** — the two forms are siblings, and the shared validator does the thinking once.

You need:

- A Vite `react-ts` project with React 19 (any project from Labs 1–9 qualifies; check `react` in `package.json` is `^19`).
- Chapter 6's controlled-input contract and Chapter 14's reading of `useActionState`.
- No backend — the action fakes a 700 ms round trip with a timer; Chapter 21 swaps in the real failure.

## The Work

### Step 1 · The rules, written once

```ts
// src/lib/validateAddress.ts — the rules live once; both forms import them
export type AddressValues = {
  name: string;
  phone: string;
  postalCode: string;
};

export type AddressErrors = Partial<Record<keyof AddressValues, string>>;

// Singapore mobile/landline: 8 digits starting 6, 8, or 9; optional "+65 " prefix.
export const SG_PHONE = /^(\+65\s?)?[689]\d{7}$/;

// Singapore postal codes: exactly six digits, nothing else.
export const SG_POSTAL = /^\d{6}$/;

export function validateAddress(values: AddressValues): AddressErrors {
  const errors: AddressErrors = {};

  if (values.name.trim().length === 0) {
    errors.name =
      "Enter the recipient's name — the courier needs someone to ask for. Example: Ada Lovelace.";
  }

  if (!SG_PHONE.test(values.phone.trim())) {
    errors.phone =
      "Singapore numbers are 8 digits starting with 6, 8, or 9. Type the digits (a +65 prefix with one space is fine). Example: 91234567.";
  }

  if (!SG_POSTAL.test(values.postalCode.trim())) {
    errors.postalCode =
      "Singapore postal codes are exactly 6 digits, no letters or spaces. Example: 018956.";
  }

  return errors;
}
```

Every message names the rule *and* the fix. Try reading each one aloud as the user who just typed "abc" and got it — that is the conscience standard.

### Step 2 · The controlled version

```tsx
// src/components/AddressFormControlled.tsx — the whole contract: value from state, changes to state
import { useState, type ChangeEvent } from "react";
import {
  validateAddress,
  type AddressErrors,
  type AddressValues,
} from "../lib/validateAddress";

const emptyValues: AddressValues = { name: "", phone: "", postalCode: "" };

export default function AddressFormControlled() {
  const [values, setValues] = useState<AddressValues>(emptyValues);
  const [errors, setErrors] = useState<AddressErrors>({});
  const [saved, setSaved] = useState<AddressValues | null>(null);

  const update =
    (field: keyof AddressValues) =>
    (e: ChangeEvent<HTMLInputElement>) => {
      setValues({ ...values, [field]: e.target.value });
      // Conscience rule: editing a field dismisses its error immediately.
      setErrors((prev) => {
        const rest = { ...prev };
        delete rest[field];
        return rest;
      });
    };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); // stop the browser's full-page reload — THE line
    const found = validateAddress(values);
    setErrors(found);
    if (Object.keys(found).length === 0) {
      setSaved(values);
    }
  };

  if (saved) {
    return (
      <section className="saved" aria-live="polite">
        <h3>Address saved</h3>
        <p>
          {saved.name} · {saved.phone} · {saved.postalCode}
        </p>
        <button
          onClick={() => {
            setSaved(null);
            setValues(emptyValues);
          }}
        >
          Edit the address
        </button>
      </section>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="field">
        <label htmlFor="ctl-name">Recipient name</label>
        <input
          id="ctl-name"
          value={values.name}
          onChange={update("name")}
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? "ctl-name-error" : undefined}
        />
        {errors.name && (
          <p className="field-error" id="ctl-name-error">
            {errors.name}
          </p>
        )}
      </div>
      <div className="field">
        <label htmlFor="ctl-phone">Phone (Singapore)</label>
        <input
          id="ctl-phone"
          inputMode="tel"
          value={values.phone}
          onChange={update("phone")}
          aria-invalid={errors.phone ? true : undefined}
          aria-describedby={errors.phone ? "ctl-phone-error" : undefined}
        />
        {errors.phone && (
          <p className="field-error" id="ctl-phone-error">
            {errors.phone}
          </p>
        )}
      </div>
      <div className="field">
        <label htmlFor="ctl-postal">Postal code</label>
        <input
          id="ctl-postal"
          inputMode="numeric"
          value={values.postalCode}
          onChange={update("postalCode")}
          aria-invalid={errors.postalCode ? true : undefined}
          aria-describedby={errors.postalCode ? "ctl-postal-error" : undefined}
        />
        {errors.postalCode && (
          <p className="field-error" id="ctl-postal-error">
            {errors.postalCode}
          </p>
        )}
      </div>
      <button type="submit">Save address</button>
    </form>
  );
}
```

`noValidate` says "our rules, our messages" — without it the browser may hijack submission with its own balloons, and your carefully written errors never show. The submit button is *never disabled* here: validation is instant and local, so the honest UX is let-them-click, show-good-errors.

### Step 3 · The React 19 action version

The button first, because it must live *inside* the form to hear it:

```tsx
// src/components/SubmitButton.tsx — a child of the form, reading the form's status
import { useFormStatus } from "react-dom";

export default function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending}>
      {pending ? "Checking…" : "Save address"}
    </button>
  );
}
```

```tsx
// src/components/AddressFormAction.tsx — the form takes the wheel; the action reads FormData
import { useActionState } from "react";
import SubmitButton from "./SubmitButton";
import {
  validateAddress,
  type AddressErrors,
  type AddressValues,
} from "../lib/validateAddress";

export type ActionState = {
  status: "idle" | "error" | "success";
  errors: AddressErrors;
  values: AddressValues;
};

const initialState: ActionState = {
  status: "idle",
  errors: {},
  values: { name: "", phone: "", postalCode: "" },
};

async function submitAddress(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  // Stand-in for the payment-gateway round trip Chapter 21 will provide.
  await new Promise((resolve) => setTimeout(resolve, 700));

  const values: AddressValues = {
    name: String(formData.get("name") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    postalCode: String(formData.get("postalCode") ?? ""),
  };
  const errors = validateAddress(values);
  if (Object.keys(errors).length > 0) {
    return { status: "error", errors, values };
  }
  return { status: "success", errors: {}, values };
}

export default function AddressFormAction() {
  const [state, formAction, isPending] = useActionState(submitAddress, initialState);

  if (state.status === "success") {
    return (
      <section className="saved" aria-live="polite">
        <h3>Address saved</h3>
        <p>
          {state.values.name} · {state.values.phone} · {state.values.postalCode}
        </p>
      </section>
    );
  }

  return (
    <form action={formAction} noValidate>
      <div className="field">
        <label htmlFor="act-name">Recipient name</label>
        {/* Uncontrolled input. React 19 resets the form after EVERY action run,
            so typed values survive a failed submit via defaultValue bound to
            the action state — the documented pattern. */}
        <input
          id="act-name"
          name="name"
          defaultValue={state.values.name}
          aria-invalid={state.errors.name ? true : undefined}
          aria-describedby={state.errors.name ? "act-name-error" : undefined}
        />
        {state.errors.name && (
          <p className="field-error" id="act-name-error">
            {state.errors.name}
          </p>
        )}
      </div>
      <div className="field">
        <label htmlFor="act-phone">Phone (Singapore)</label>
        <input
          id="act-phone"
          name="phone"
          inputMode="tel"
          defaultValue={state.values.phone}
          aria-invalid={state.errors.phone ? true : undefined}
          aria-describedby={state.errors.phone ? "act-phone-error" : undefined}
        />
        {state.errors.phone && (
          <p className="field-error" id="act-phone-error">
            {state.errors.phone}
          </p>
        )}
      </div>
      <div className="field">
        <label htmlFor="act-postal">Postal code</label>
        <input
          id="act-postal"
          name="postalCode"
          inputMode="numeric"
          defaultValue={state.values.postalCode}
          aria-invalid={state.errors.postalCode ? true : undefined}
          aria-describedby={state.errors.postalCode ? "act-postal-error" : undefined}
        />
        {state.errors.postalCode && (
          <p className="field-error" id="act-postal-error">
            {state.errors.postalCode}
          </p>
        )}
      </div>
      <SubmitButton />
      <p className="status" role="status">
        {isPending ? "Checking your details — one moment." : ""}
      </p>
    </form>
  );
}
```

Two ways to read the same truth: `isPending` comes from `useActionState` itself; `pending` inside `SubmitButton` comes from `useFormStatus`, which reads the *parent form's* status without prop drilling — the button works because it is a child of the form. The announcement line (`role="status"` implies `aria-live="polite"`) is the conscience half of the disabled state: the button is disabled *and* the page says why.

### Step 4 · Wire and verify both

```tsx
// src/App.tsx — the same form, twice, one toggle apart
import { useState } from "react";
import AddressFormControlled from "./components/AddressFormControlled";
import AddressFormAction from "./components/AddressFormAction";

export default function App() {
  const [variant, setVariant] = useState<"controlled" | "action">("controlled");

  return (
    <main className="app">
      <h1>Checkout · Address</h1>
      <div className="tabs">
        <button
          onClick={() => setVariant("controlled")}
          aria-pressed={variant === "controlled"}
        >
          Controlled
        </button>
        <button
          onClick={() => setVariant("action")}
          aria-pressed={variant === "action"}
        >
          Form action
        </button>
      </div>
      {variant === "controlled" ? (
        <AddressFormControlled />
      ) : (
        <AddressFormAction />
      )}
    </main>
  );
}
```

```css
/* src/index.css — append: the conscience needs legible errors */
.field { display: grid; gap: 0.25rem; margin-bottom: 1rem; }
.field-error { color: #b42318; font-size: 0.9rem; }
.status, .saved { color: #067647; }
.tabs { display: flex; gap: 0.5rem; margin-bottom: 1rem; }
```

Run the same script on both tabs: submit empty → three fix-shaped errors; type a name, `91234567`, `018956` → saved panel; on the action version, watch the button read "Checking…" and the status line appear for the 700 ms fake trip; submit bad data there and confirm your typing survived (the `defaultValue` pattern). Paste `+65 91234567` into phone — accepted; the optional prefix earns its place in the regex.

### Step 5 · Break It: the string action

A teammate "simplifies" the controlled form by deleting the handler and giving the form the browser's original control:

```tsx
// BREAK IT — the form tag in AddressFormControlled.tsx becomes:
<form action="/submit" noValidate>
```

Type a bad phone, press Save, and the **whole page navigates**: the URL bar now reads `http://localhost:5173/submit`, every field is blank, and the console shows a fresh boot:

```text
[vite] connected.
```

The Network tab shows the tell: a **document** request, `GET /submit 200` — the browser really left your app, the Vite dev server served `index.html` back as its SPA fallback, and React remounted from zero. Nothing caught the "submission": `action` as a *string* is the browser's original mechanism — navigate to a URL, hand it the fields. React only intercepts when `action` is a **function**. Fix: restore `onSubmit={handleSubmit}` and remove `action="/submit"`. One cause, one effect — the two forms of `action` differ by one word in the type system and by the entire web's history at runtime.

## Checklist

- [ ] `src/lib/validateAddress.ts` exports the two regexes and `validateAddress`, shared by both forms, with every error naming the rule and the fix.
- [ ] The controlled form runs the full contract: `value` from state, `onChange` to state, `e.preventDefault()` first in submit, errors clearing when the field is edited.
- [ ] The action form uses uncontrolled inputs with `name` attributes, `useActionState` from `"react"`, and typed values that survive a failed submit via `defaultValue`.
- [ ] `SubmitButton` uses `useFormStatus` from `"react-dom"`, disables while pending, flips `aria-busy`, and changes its own label.
- [ ] The pending state is announced by a `role="status"` line, not just by a disabled button.
- [ ] The manual script passes on both tabs: bad phone in, fix-shaped error out; good values in, saved panel out.
- [ ] You staged the string-action break, saw the document GET and the fresh-boot console, and fixed it with a function.

## Debugging Challenge

A colleague adopts your controlled form and reports: "sometimes it just reloads and I lose everything." Their submit handler — the only part they changed:

```tsx
// BREAK IT — src/components/AddressFormControlled.tsx, the teammate's handler
const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
  const found = validateAddress(values);
  setErrors(found);
  if (Object.keys(found).length === 0) {
    setSaved(values);
  }
};
```

Their report, verbatim:

> I paste a bad phone, hit Save, the error message appears — but the page also flashes and everything I typed is gone, and the URL now looks like `http://localhost:5173/?name=Ada&phone=9123&postalCode=`. If I paste *good* values it still flashes, and the saved panel shows for a blink before the reload wipes it. The Network tab shows a request I never wrote.

Diagnose before reading the Answer Key: which single missing line explains every clause of that report — the flash, the vanished input, the query-string URL, the request in the Network tab? Why does the error message *appear* even though the page "reloads"? And where exactly does the fix go — first line, last line, or inside the `if`?

## Stretch Goals

1. **Live rules.** In the controlled form, show the phone error *while typing* only after the field has been blurred once (`onBlur` records it in a touched set). The conscience sharpens: never scold a half-typed number, never stay silent after a full one.
2. **A character budget.** Add a controlled `deliveryNotes` textarea with a 120-character cap, a live "87 of 120" counter, and a rule that it is optional — optional fields have their own conscience: no error when empty, a clear one when over.
3. **The form is a component test.** A Testing Library suite: submit with a bad phone, assert the fix-shaped message *by text*; submit good values, assert the saved panel. Behavior over implementation — the test must not mention `setState`.

## Self-Assessment

| Score | What it looks like |
| --- | --- |
| 1 | One form works; I copied it, and I cannot say why the other version needed no `preventDefault`. |
| 2 | Both forms pass the script, but my error messages say "invalid" without saying how to fix it. |
| 3 | Both forms share one validator, pass the script, and the pending state disables *and* announces. |
| 4 | I can say which style re-renders per keystroke, explain the React 19 auto-reset and the `defaultValue` pattern, and diagnose the missing `preventDefault` from the URL alone. |
| 5 | I can teach both wiring styles, justify the choice for a given field, and defend every rule's message as "a door, not a wall". |

## Answer Key

### Debugging Challenge — diagnosis and exact fix

**Diagnosis.** One missing line explains all four clauses: **`e.preventDefault()`**. A `<form>` submission has a browser default older than React — navigate to the form's target (default: the current URL) and hand the fields over as a query string. React's `onSubmit` is a plain DOM event listener; *listening* does not *cancel*. So the handler runs — which is why the error message **appears**: `setErrors(found)` schedules a re-render and React paints it — but immediately afterward the un-prevented default fires: the browser serializes the form into a GET navigation (`?name=Ada&phone=9123&postalCode=`), tears the page down, and loads the response. The flash, the vanished input (state remounts from zero), the query-string URL, and the mystery Network request (a document GET to your own origin) are one cause with four visible effects.

**The exact fix** — first line of the handler, before any other work:

```tsx
// src/components/AddressFormControlled.tsx — the corrected handler
const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
  e.preventDefault(); // cancel the browser's default GET navigation, FIRST
  const found = validateAddress(values);
  setErrors(found);
  if (Object.keys(found).length === 0) {
    setSaved(values);
  }
};
```

**Why the first line?** If validation ever throws or an early `return` creeps in, the default must already be cancelled — the ordering is insurance against future edits. **Why not inside the `if`?** The reload must be stopped on *every* submit, including failing ones; putting it inside the success branch is exactly the teammate's bug, one `if` later. **Why does the action form need no such line?** With `<form action={formAction}>` where the action is a *function*, React 19 manages the submission lifecycle and calls the function with the `FormData` — there is no default navigation to prevent. That asymmetry is the chapter's punchline: the browser's default is cancelled *by you* in the controlled style, and *by React* in the action style.

### Why the string-action break and this bug are siblings

Step 5's break (`action="/submit"`) and the challenge bug (`onSubmit` without `preventDefault`) are the same browser default through two doors. The string action is the default *configured* — submit to a URL as the 1990s intended. The missing `preventDefault` is the default *forgotten* — submit to wherever you already are. The unified lesson: an HTML form always does the web's original thing unless something cancels it — your handler, or React's function action. When a React form "reloads mysteriously", check those two doors first; they cover the overwhelming majority of such reports.

### The two regexes, defended

`^(\+65\s?)?[689]\d{7}$`: the optional group accepts `+65` with at most one space; `[689]` is the Singapore first digit (6 landlines, 8 and 9 mobiles); `\d{7}` completes eight digits; `^` and `$` anchor both ends so stray characters fail — which is why the validator trims before testing. `^\d{6}$` accepts exactly six digits; `inputMode="numeric"` nudges mobile keyboards without pretending to validate. Both rules live in the validator, not the JSX — one truth, two consumers, no drift.

### Which style, in one sentence each

Use **controlled** when the UI must judge while typing: live errors, conditional fields, formatting. Use **uncontrolled with an action** when the submission is the unit of meaning: the form gathers `FormData`, the action validates and returns the next state, React resets the form after every run, and your `defaultValue` bindings carry typed values across a failed attempt. Both styles here are production-grade; choosing is a design decision, not a faith.
