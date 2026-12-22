# How to Use This Workbook

> [!NOTE]
> **What this is:** the hands-on half of *The React Roadmap Companion Workbook — Labs, Drills & Answer Keys* (Draft Edition), the companion to the main book. The main book explains; this workbook makes you prove it — on your machine, with your own typing, against checks you can run. Read a chapter, then do its lab while the ideas are still warm. The lab is where the reading either lands or does not.

## What This Workbook Is

This is not a read-along. Every lab puts you at a terminal and ends in evidence: a screen that behaves a certain way, a console that prints a certain thing, a command whose output you can compare against the book's. The suite's standing rule applies doubly here: **everything verifiable**. If you cannot show the evidence, the lab is not done — no matter how confident the reading felt.

The workbook has three kinds of material. The **labs** (twelve of them) are guided builds, each paired with specific chapters of the main book. The **drill sets** are short, sharp question batteries for when you want reps without a full build. The **reference apparatus** — worksheets, debugging crime scenes, checklists, and rubrics — collects the book's paper exercises and review gates in one place so you can rerun them before interviews, code reviews, or the capstone.

Here is the map. Each lab names its companion chapters; do labs in order, because every one assumes the skills (and often the code) of the ones before it.

| Lab | Companion chapters | Project | What you will have built |
| --- | --- | --- | --- |
| 1 | Chapter 2 | TaskTracker | The workbench: Node 22, the Vite scaffold read like a stage play |
| 2 | Chapter 3 | TaskTracker | Ten JSX drills, with the classic traps staged and disarmed |
| 3 | Chapters 4–6 | TaskTracker | TaskTracker v1: props, state, events, filters — every click provable |
| 4 | Chapter 7 | TaskTracker | The index-key crime, committed on purpose and solved forensically |
| 5 | Chapter 5 | TaskTracker | Render probes, StrictMode's double-take, the phase-naming table |
| 6 | Chapters 8–10 | WordSeek | Effects, fetch with aborts, the status union, the `usePuzzle` hook |
| 7 | Chapters 10–11 | TaskTracker | Hook-extraction surgery, with the measurement that proves it paid |
| 8 | Chapter 12 | Country Explorer | Routes, params, search strings — the URL takes the wheel |
| 9 | Chapters 13, 20 | DevDeals | The cart action-design worksheet, on paper before any code |
| 10 | Chapter 14 | DevDeals | Controlled vs uncontrolled forms, React 19 form actions |
| 11 | Chapter 16 | TaskTracker | TypeScript migration: a pile of booleans becomes a state machine |
| 12 | Chapters 21, 24 | DevDeals | Checkout checks end to end, then the ship gate |

## The Rhythm of Every Lab

Every lab walks the same four beats: **Target → Concept → Work → Verification**. You read the target first so every subsequent step has a direction; you take the small dose of theory; you build with complete code and verify against expected output; you prove completion with a checklist and a debugging challenge you must solve *before* reading its answer.

The sections of every lab are fixed, so by Lab 3 your eyes know where everything lives:

| Section | Its job |
| --- | --- |
| Overview | Names the companion chapters and what the lab adds to them |
| The Target | The concrete end state: what exists on screen and in the terminal when you are done |
| The Concept | The 10–20% of theory the lab needs, in Four-Question style: what, why, when, how |
| Time & Prerequisites | An honest estimate and what must already exist on your machine |
| The Work | Numbered steps with complete code, exact file paths, commands, and expected output |
| Checklist | The completion criteria, as a task list — tick only what you demonstrated |
| Debugging Challenge | A staged bug you diagnose *before* reading on; the answer waits in the key |
| Stretch Goals | Two or three harder extensions, ungraded |
| Self-Assessment | A 1–5 rubric on this lab's core skill — see the honest-rubric contract below |
| Answer Key | Complete worked answers: the challenge diagnosed and fixed, every step question answered |

## The Six-Step Method

The main book's learning ladder — **Explain it, See it, Build it, Break it, Fix it, Teach it** — is how the Work steps are labeled. The six steps are not decoration; each one does a distinct job:

- **Explain** — one short passage says what you are about to do and why it matters. If you can skip it, you already know it.
- **See** — you run or read something that shows the behavior before you own it: a command's output, a console log, a screen.
- **Build** — you type complete, production-grade code. Nothing is elided; every file path is stated.
- **Break** — you commit a classic bug *on purpose* and watch its symptoms. You cannot dodge a trap you have not seen.
- **Fix** — you diagnose from the evidence and repair it, so the fix is a memory, not a lucky edit.
- **Teach** — you say or write the explanation as if to a colleague. Teaching is the load test for understanding; where your sentence wobbles, that is the section to reread.

At least one Break step in every lab comes with realistic console output, because reading real error messages calmly is a skill with a payoff curve: the first ten feel like noise, and from then on they are the fastest documentation you own.

## How the Answer Keys Work

Every lab ends with an `Answer Key` section, and it is self-sufficient — no "see Chapter X" hand-offs. Each key has two halves:

1. **The debugging challenge, diagnosed.** What the bug is, why it happens, the exact fix with complete code. The diagnosis is written the way a good engineer narrates: evidence first, conclusion second.
2. **Every step question, answered.** Wherever the Work poses a question ("why the lockfile?", "why this contract?"), the key contains the full answer with the reasoning, not a pointer.

The drill sets carry their own keys: Drill Sets 1–4 and their worked answers live together, as do Drill Sets 5–8. The same holds for the debugging crime scenes and the worksheets — question and answer travel in the same file, with the answer clearly separated so you can attempt first.

> [!IMPORTANT]
> **The no-peeking contract.** Attempt before you read the key. Predict, write your answer down, run the evidence — *then* compare. Reading the answer first feels productive and teaches nothing, because the skill being trained is diagnosis, and diagnosis only grows against resistance. The key is the examiner, not a shortcut.

## The Honest-Rubric Contract

Each lab's Self-Assessment is a 1–5 rubric on that lab's core skill, and the contract is honesty, not encouragement. Three rules make it honest:

- **Grade like a stranger who watched your screen.** Not like someone who read the chapter twice.
- **A score you cannot demonstrate is a score you do not have.** Re-run the checklist before scoring; evidence first, vibes never.
- **A 3 means solid with the book open; a 5 means you could teach it cold.** Most honest first passes land at 2 or 3, and that is the contract working — it tells you exactly what to do next: rerun the Work, redo the challenge, then take the matching drill set before moving on.

The full per-track rubrics (what a 1, a 3, and a 5 sound like, track by track) live in the *Self-Assessment Rubrics* section at the back; the per-lab rubrics here are the short form.

## What You Need

Three tools, honestly listed:

- **Node.js 22 LTS**, installed through **nvm** (the Node Version Manager) exactly as Chapter 2 prescribes. The whole toolchain — Vite, the TypeScript compiler, the dev server — runs on Node, and half-versions produce error messages that point in the wrong direction.
- **A terminal.** Any will do: macOS Terminal, a Linux shell, or Windows Terminal running WSL.
- **An editor that shows TypeScript errors as you type.** VS Code is the book's default; the point is not the brand, it is the red squiggle — the free pair-programmer from Chapter 16 arriving early.

Git is recommended from Lab 1 (the lockfile wants committing) and effectively required once the labs start branching and comparing.

Verify before Lab 1 — the expected output is part of the setup, not a nicety:

```bash
node --version
# → v22.x.x      (any v22 is fine — the patch number may differ)
npm --version
# → 10.x.x or newer
nvm --version
# → 0.40.x      (the version manager itself, per Chapter 2)
git --version
# → 2.x         (recommended; not needed until the later labs)
```

> [!WARNING]
> If `node --version` prints something starting with 14, 16, or 18, an old Node is shadowing the one nvm installed. Fix it before Lab 1 — Lab 1's debugging challenge is precisely this disease, and it is much more instructive as a lab than as a mystery on your machine.

> [!TIP]
> On Windows, the book's default is WSL2 with an Ubuntu shell — every command in this workbook then runs exactly as printed. If you must stay on native Windows, nvm-windows gives you the same version management, and the Node-side commands match; only the shell conventions differ.

Labs 1–7 build in the `tasktracker` project, Lab 8 in `country-explorer`, Labs 9–12 in `devdeals`. Each lab tells you which project it expects and whether it starts from the previous lab's code.

Turn the page, open a terminal, and make the workbench boring — Lab 1 starts with a version check.
