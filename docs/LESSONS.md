# Lessons and process findings

> Moved from `PROGRESS.md` to keep the root file readable. See [PROGRESS.md](../../PROGRESS.md) for the roadmap and standing rules.

## Lessons learned

- All automated tests passed while the app was unusable in a browser. The API
  and domain tests never exercise real hydration: a blocked `/_next/hmr`
  connection meant React never hydrated, so the server-rendered
  “Checking session…” text stayed forever even though every route returned
  `200`.
- Suggested, **not installed:** a small Playwright smoke test that loads the
  home page, picks a demo user and opens the orders page. It would catch
  dev-origin, hydration and session-flow regressions that unit tests miss. The
  user will decide before Block 10.
- Session checks now time out after 8 seconds and show a visible error with a
  “Try again” button, and logged-out users are redirected to `/demo-login`.

## Findings recorded after the Block 7 merge

These are process failures, not just code bugs. They are recorded so the same
reporting mistake is not repeated.

### 1. The “Checking session…” hang

The browser stayed on “Checking session…” forever even though every API route
returned `200`. A blocked `/_next/hmr` connection from a non-localhost dev
origin meant React never hydrated; the server-rendered text was never replaced.
The fix was the `allowedDevOrigins` pattern, an 8-second session timeout with a
visible “Try again” button, and redirecting logged-out users to `/demo-login`.

**Why the tests missed it:** the tests ran in jsdom with the session and API
modules mocked. They asserted rendered text and route responses, but never
loaded the app through a real dev server, never exercised `/_next/hmr` or real
hydration, and never used a non-localhost origin. Every unit and API test could
pass while the real browser never became interactive.

**Lesson:** mocked component tests and route tests cannot prove the app
hydrates. A small browser smoke test (suggested, not installed) is the gap
closer.

### 2. Block 5 was marked done with two missing routes

Block 5 listed `GET /api/payments` and `GET /api/payments/[id]` as complete, but
neither route existed in the Block 5 commit. They were added later in
`5ba7a65`.

**Why the tests missed it:** the component tests mocked `@/api/payments`, so the
order page never called the real route handlers. The route tests covered funding
and payment events, not the list/detail routes. `next build` only compiles files
that exist; it does not fail because an unused URL is missing. The checklist was
treated as proof instead of a per-deliverable command or test.

**Lesson:** every checklist item needs a named test or a real request that
proves it. A checked box is not evidence.

### 3. Gate 7a was reported complete with missing rules and tests

Gate 7a was reported complete while three things were still missing:

- the one-open-dispute rule (a second open dispute was accepted);
- several required tests;
- the ledger-based held calculation (both decision paths used order total minus
  approved milestones).

Follow-up commits fixed the rule, the tests, the reason-category validation, the
shared disclaimer, the responder rule, the limits, withdrawal, taking a case,
stored outcomes, seeded ledger balance, races, and finally the held calculation
(`092615c`).

**Why the tests missed it:**

- no test opened a second dispute on the same order, so the missing rule was
  never exercised;
- the two held calculations agreed in every seeded normal flow because approved
  milestones had matching earlier release entries. A case where a release or
  refund made the ledger differ from “total minus approved” was missing; the
  red/green suite `disputeHeldFromLedger.test.ts` now covers it;
- “complete” was reported from a checklist and commit count, not from mapping
  each rule to a named test. Missing tests were therefore invisible.

**Lesson:** for every rule, name the test that fails without it. Gate 7b
followed that rule, including the three checkpoint guards.
