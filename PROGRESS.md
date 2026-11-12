# TrustBridge — Progress

**Current block:** Block 10 implementation is complete on
`block-10-accounts`; awaiting merge confirmation.
**Last updated:** 2026-11-12
**Working branch:** `block-10-accounts`, branched from `main` after Block 9;
not pushed.

## Contents

- [Project summary](#project-summary)
- [Roadmap](#roadmap)
- [Standing rules](#standing-rules)
- [Key decisions](#key-decisions)
- [Before a real provider](#before-a-real-provider)
- [Block 9 must](#block-9-must)
- [Block 10 items](#block-10-items)
- [How to run the app](#how-to-run-the-app)
- [Detail files](#detail-files)

## Project summary

TrustBridge is a portfolio project: a verified commerce and protected-payment
platform for small fashion businesses. It covers seller verification,
milestone-based payments, evidence submission, delivery confirmation, disputes
and seller track record.

**All payments are simulated. No real money moves and no real escrow or fund
protection is implied.** The UI must always show a clear "Simulated payment, no
real money" label. One category for now: fashion orders.

## Roadmap

- [x] **Block 1 — Foundation:** Tailwind, folder structure, core types, fashion
      mock data, API layer, layout shell.
- [x] **Block 2 — Order state machine and audit log:** pure TypeScript state
      transitions, guards and audit entries, with Vitest tests.
- [x] **Block 3 — Demo accounts and roles:** buyer, seller and reviewer demo
      accounts, role-based layout, order list and detail pages.
- [x] **Block 4 — Order agreement:** seller creates an order agreement with
      milestones; buyer accepts it.
- [x] **Block 5 — Funding and evidence:** simulated funding, status timeline,
      milestone evidence submission.
- [x] **Block 6 — Approval and release:** milestone approval, change requests,
      delivery confirmation, simulated release of funds, ledger UI and proof.
- [x] **Block 7 — Disputes:** disputes, evidence, reviewer decisions, refunds
      through the payment boundary, dispute UI and proof.
- [x] **Block 8 — Trust profile:** seller track record, public trust profile,
      simulated verification badge, public and private pages, proof and
      break-it coverage.
- [x] **Block 9 — Database:** Prisma and SQLite replace the mock data.
- [ ] **Block 10 — Production hardening:** real auth, server-side role and state
      enforcement, idempotent payment events, validation, README, final
      walkthrough.

Design polish happens after Block 10. Styling stays intentionally simple but
responsive for now.

## Standing rules

- **Payment boundary:** all payment logic goes through
  `src/server/payments/`. Order logic never knows how money is held. Payments
  are simulated; no real money, escrow or fund protection is implied. The
  detailed contract is in [Block 6](docs/progress/block-6.md).
- **No new packages**, including dev dependencies, unless explicitly approved.
  Playwright (`@playwright/test`) is the one approved addition, used only by the
  separate browser smoke suite.
- **A named test for every rule.** A checked box or commit count is not proof.
  If no test can prove a claim, say so.
- **No defaults for required fields.** Required inputs start empty and fail
  validation. Every error message follows action, problem, fix.
- **Branch and commit rules:** branch from `main` per block; merge with
  `--no-ff` only when asked; do not push unless asked; commit after each
  numbered step; keep fixes, tests and docs in the commits the prompt requests.
- Run `npm run test:e2e` before every merge.
- **How to teach me:** explain a new concept in 2–3 sentences before using it.
  If I say I do not understand, explain or give hints first. Keep corrections
  concise and give direct working answers.

## Key decisions

- **Public identity is the business id** (`biz_...`), never a user id. Public
  responses use an explicit field allowlist and never spread store objects. They
  exclude user ids, personal names, emails, buyers, order ids/titles, per-order
  amounts, disputes, evidence and reviewer explanations. Public seller routes
  need no session; private track-record routes do.
- **Public pages are session-independent.** `/sellers` and
  `/sellers/[businessId]` render without login and must not wait for the header
  session check, including when that request is slow or fails.
- **Completed** means the buyer confirmed delivery. Reviewer `seller_upheld`
  and `split` decisions complete the order but do not count as completed or on
  time. A `buyer_upheld` refund records only the dispute outcome; it creates no
  cancellation event.
- **Pre-funding cancellation is neutral** for the seller track record. Public
  text never implies seller fault. Withdrawn disputes are private only and are
  excluded from public statistics.
- **On-time** uses the first seller `mark_delivered` audit entry, converted to a
  Lagos date, compared with the agreement deadline date. The 12-month window is
  inclusive: today minus 12 calendar months through today, using Lagos dates.
- **Approved on-time wording:** 3+ completions use
  `On time for {onTime} of {n} completed orders in the last 12 months ({pct}%)`;
  1–2 use `On-time delivery: {onTime} of {n} completed orders so far — too few
  to show a rate.` with singular `1 completed order`; zero uses
  `No completed orders yet, so there is no on-time rate.`
- **Small-sample wording:** below three completions use
  `New seller, {n} completed orders so far` with singular
  `New seller, 1 completed order so far`; zero uses
  `New seller, no completed orders yet`. `Member since {Month Year}` is account
  age, not a performance measure.
- **Simulated verification** is always labelled as a demo check. It is not a
  claim that a real identity or business check happened.
- **Verification is per business**, keyed by `businessId`. The public profile
  shows the three checks, their dates, explanation and simulated label.
- **Deferred:** tiers and order limits are not built or enforced. There is no
  automatic delivery confirmation or timeout. Appeals and seller responses are
  out of scope. Real verification, real money and file uploads are out of scope.
- **MOVE TO BACKEND:** public seller routes stay anonymous and read-only, with
  the allowlist preserved and rate limiting added in Block 10. Private
  track-record role checks move to real auth. Trust-event writes must join the
  order/dispute outcome in one database transaction in Block 9.
- **Demo session and mock store are temporary.** Real auth arrives in Block 10;
  Prisma + SQLite arrive in Block 9.

## Before a real provider

1. `/api/payments/simulate` imports the simulated event creators directly and is
   available in production. A real provider must remove it or make it work only
   when the configured provider is simulated (Block 10).
2. `paymentProvider` is hardcoded to `simulatedPaymentProvider`; replacing it is
   a deliberate one-line swap, not runtime provider selection.
3. `webhook.ts`, `ledger.ts` and `simulatedProvider.ts` import `demoStore`
   directly. Ledger and provider logic are isolated, but storage is not
   abstracted until Block 9.
4. Internal event names (`funding.succeeded`, `release.succeeded`,
   `refund.succeeded`) and the HTTP-shaped event result need an adapter mapping
   a real provider's events to this contract.
5. `releaseFunds` currently assumes synchronous completion. In a real provider,
   release may be pending and resolved later by webhook; approval must tolerate
   a pending release and must not save approval prematurely.
6. `PaymentRecord.simulated`, seeded payments and the checkout simulation UI are
   demo-only. Demo and seed payments are simulated-only.
7. The checkout UI calls `/api/payments/simulate`; a real provider would use a
   hosted checkout.
8. In a real provider, release may be pending. Approval must not assume the
   ledger entry exists immediately after `releaseFunds` returns.
9. **Block 10:** the simulation route must only work when the provider is
   simulated.
10. Demo and seed payments are simulated-only; do not treat them as real
    payment records when a real provider is added.

## Block 9 must

- [x] Add unique constraints on ledger idempotency keys and payment references.
- [x] Make each money leg plus the payment, order and dispute saves
      transactional.
- [ ] Validate ledger invariants on load, not only on new entries.
- [x] Reconcile payments against the ledger and report mismatches.
- [ ] Provide a way to expire or resolve a stuck `pendingDecision`.
- [x] Re-test double-open, double-decision and approval-versus-dispute
      protection with real concurrency. Double-decision and the approval/dispute
      race have direct tests; double-open is covered by the in-transaction
      recheck and the database partial unique index.
- [x] Make each trust-event append transactional with the order/dispute outcome
      it describes.
- [x] A seller trust event may only be stored if it references an existing order
      or dispute and matches that record (seller, outcome, dates, value); change
      the tampering test to assert it is **rejected**.
- [x] Public statistics must be derived from, or verified against, the orders
      and disputes themselves, not only the stored event list.
- [ ] Ledger entries get the same validation on write and on load.
- [x] Run `npm run test:e2e` as part of every block's wrap-up.

### Known limitations

- **Load-time ledger validation** - deliberately skipped. Production should
  validate the ledger snapshot on startup and on read, then fail closed.
- **Stuck-decision resolver** - deliberately skipped. Production needs an
  operator resolver or expiry job for asynchronous provider attempts.
- **Multi-process concurrency test** - deliberately skipped. Production should
  exercise two OS processes against one SQLite file, not only Promise.all.
- **Extended direct-tamper tests** - deliberately skipped. Production should
  cover every ledger and trust field directly in SQLite.
- **Startup reconcile** - deliberately skipped. Production should run
  reconciliation at deploy/startup and alert on violations.

## Block 10 items

- [ ] Real authentication; derive user, role and business from the server
      session. Remove the passwordless demo cookie.
- [ ] Server-side role, ownership and state enforcement on every action; client
      guards remain UX only.
- [ ] Payment-provider adapter; guard or remove `/api/payments/simulate`; handle
      pending releases without saving approval early; reject failed events for
      already-succeeded payments.
- [ ] Rate-limit the public seller directory and profile routes.
- [ ] Add request validation for every write, a reconciliation check for
      pending payments, stuck `pendingDecision` records and ledger mismatches.
- [ ] Replace the starter `README.md` and unused starter SVGs; record the final
      walkthrough.
- [ ] Run the browser smoke suite in CI or before a release.
- [ ] Design polish, after Block 10. Keep styling simple until then.

### Block 10 known limitations

- No email verification, password reset, OAuth or MFA.
- No account deletion or data export.
- In-memory rate limiting works with one app process only.
- Signup reveals whether an email is already registered.
- No per-seller order limit.
- No admin password recovery script. Change `ADMIN_PASSWORD` in the environment
  and update the stored hash manually.
- A real seller's public listing rule is not enforced beyond the signup notice.

## How to run the app

```bash
npm install
npm run dev
```

Open http://localhost:3000. Demo accounts are chosen at `/demo-login`.
Payments are simulated and labelled as such.

Checks:

```bash
npm run lint
npm test
npx tsc --noEmit
npm run build
```

Browser smoke test, separate from the fast unit run:

```bash
npx playwright install chromium   # once per machine
npm run test:e2e
```

It starts its own dev server on port 3210 with a fresh demo store. It exists to
prove real hydration, session flow, public pages, order detail, form validation,
funding checkout and 375px layout in Chromium. Playwright cache is about 740 MB;
installation took about 2 minutes for npm plus 2 minutes for Chromium on this
machine.

Phone/LAN dev access, the full route list and the dev-origin explanation are in
[Running TrustBridge](docs/RUNNING.md).

## Detail files

- Blocks: [1](docs/progress/block-1.md) · [2](docs/progress/block-2.md) ·
  [3](docs/progress/block-3.md) · [4](docs/progress/block-4.md) ·
  [5](docs/progress/block-5.md) · [6](docs/progress/block-6.md) ·
  [7](docs/progress/block-7.md) · [8](docs/progress/block-8.md)
- [Architecture and technical decisions](docs/ARCHITECTURE.md)
- [Mock data](docs/MOCK-DATA.md)
- [Running TrustBridge](docs/RUNNING.md)
- [Money-path review](docs/MONEY-PATH-REVIEW.md)
- [Lessons and process findings](docs/LESSONS.md)
- [Open items and handoff notes](docs/OPEN-ITEMS.md)
- [Payment checkup](docs/PAYMENT-CHECKUP.md)
