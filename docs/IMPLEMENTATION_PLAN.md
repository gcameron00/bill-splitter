# Implementation Plan — Split the Bill

This document captures the scope, decisions and roadmap for the site. It is the
"why" behind the code; the [README](../README.md) is the "how to run it".

## 1. Goal

A simple, elegant, static web app that lets a group of friends split a
restaurant bill where **one or two people pay** and the rest owe their share.
The output is a clear, minimal list of "who pays who" repayments.

**Audience & tone:** groups of friends on holiday or away for a weekend. The
experience should feel calm and effortless, not like a spreadsheet. European
context — tipping is optional and the suggested rates are modest (5 / 10 / 15 %).

## 2. Constraints & non-goals

- **Static only** — mostly HTML/CSS/JS, **no framework, no build step**. Hosted
  on Cloudflare Pages.
- **Private** — no backend, no accounts, no analytics. All state lives in the
  browser.
- **Out of scope (for now):** per-item splitting, unequal shares/weights,
  multi-currency conversion, saving/sharing sessions, authentication.

## 3. User flow

A linear wizard with five steps and a progress indicator:

1. **People** — how many people or groups are sharing the bill (min 2).
2. **Total** — the bill amount before tip; pick a currency.
3. **Tip** — suggested 5 / 10 / 15 % chips that pre-fill an editable "actual
   tip" field (the real tip may be any amount, or none).
4. **Paid** — how much each person/group actually paid, with a live "paid so far
   vs. due" running total. Names are optional (default "Person N").
5. **Result** — totals summary, the minimal repayment list, and an expandable
   per-person breakdown. Option to start over.

## 4. The settlement algorithm

```
grandTotal = bill + tip
share      = grandTotal / peopleCount
balance(p) = paid(p) - share          // + = owed money, - = owes money
```

Split people into **debtors** (negative balance) and **creditors** (positive
balance). Sort both by magnitude, largest first, then repeatedly transfer
`min(topDebtor, topCreditor)` from the debtor to the creditor, advancing past
whichever is exhausted. This produces a near-minimal number of transfers
(at most `n − 1`).

All money is rounded to whole cents (`round2`) and compared with a small epsilon
to avoid floating-point dust.

## 5. Architecture

```
index.html        → wizard markup; each step is a <section data-step="N">
about/index.html  → static content page
assets/css/styles.css → design tokens → base → layout → components → responsive
assets/js/main.js → IIFE module: state, helpers, settle(), render, validation, nav
```

- **State** is a single in-memory object (`step`, `peopleCount`, `currency`,
  `billTotal`, `tip`, `payers[]`).
- **Steps** are plain DOM sections toggled with the `hidden` attribute; no
  routing.
- **Validation** is per-step; invalid fields flash and focus.
- **Rendering** of dynamic parts (payer rows, summary tiles, settlements,
  balances) is done with small DOM-building helpers — values set via
  `textContent` to avoid any HTML-injection risk from names.

## 6. Design system

- CSS custom properties for colour, radius, shadow and spacing tokens.
- Automatic light/dark via `prefers-color-scheme`.
- Card-based layout, rounded corners, soft gradient background wash.
- Accessibility: semantic landmarks, labels for every input, a skip link, focus
  moved to each step's heading, and `prefers-reduced-motion` handling.

## 7. Build phases

- [x] **Phase 0 — Scaffold:** static `index.html`, `about/`, `assets/`,
      Cloudflare-ready layout. *(initial commit)*
- [x] **Phase 1 — Front end (this PR):** full wizard, settlement logic, styling,
      About page, README and this plan.
- [ ] **Phase 2 — Polish:** copy-to-clipboard / share summary, remember last
      currency via `localStorage`, subtle transitions between steps.
- [ ] **Phase 3 — Flexibility:** optional unequal shares (e.g. someone only had a
      drink), per-item entry, rounding preferences.
- [ ] **Phase 4 — Quality:** unit tests for `settle()` (extract to a testable
      module), Lighthouse/accessibility pass, basic CI.

## 8. Testing approach

For this static, framework-free build, verification is manual plus targeted
logic checks:

- **Settlement correctness** — sanity scenarios:
  - Everyone pays equally → zero transfers.
  - One payer covers everything → each other person owes `share`.
  - Two payers, mixed amounts → transfers net every balance to zero.
- **Edge cases** — 2 people (minimum), large groups, zero tip, overpayment,
  underpayment, non-divisible totals (rounding).
- **UX** — keyboard-only navigation, light/dark, narrow viewport.

A future phase can extract `settle()` into an ES module and add automated tests.
