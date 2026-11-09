# TrustBridge — Progress

**Current block:** Block 8 Gate 8a complete (trust events, relative seeds,
recording, reconcile and statistics). Gate 8b (public trust profile and
verification UI) is next.
**Last updated:** 2026-11-09
**Working branch:** `block-8-trust-profile` (not pushed)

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
- [ ] **Block 8 — Trust profile:** seller track record, public trust profile,
      simulated verification badge. Gate 8a is complete; Gate 8b remains.
- [ ] **Block 9 — Database:** Prisma and SQLite replace the mock data.
- [ ] **Block 10 — Production hardening:** real auth, server-side role and state
      enforcement, idempotent payment events, validation, README, final
      walkthrough.

Design polish happens after Block 10. Styling stays intentionally simple but
responsive for now.

## Block 1 checklist

- [x] Inspect the existing Next.js project, installed packages, git state and
      Next 16 docs.
- [x] Initialise git with an untouched-starter commit on `main`, verify
      `.gitignore` covers `node_modules`, `.next` and `.env*`, then branch to
      `block-1-foundation`.
- [x] Install and configure Tailwind CSS v4 (`tailwindcss` +
      `@tailwindcss/postcss`, `postcss.config.mjs`, `@import "tailwindcss"`).
- [x] Create `src/app`, `src/components/ui`, `src/components/layout`, `src/lib`,
      `src/types`, `src/api`, `src/data`, `src/domain`.
- [x] Define core types in `src/types/index.ts`.
- [x] Add 5 mock fashion orders in different states, plus 2 sellers, 2 buyers,
      1 reviewer and 2 businesses.
- [x] Add `src/api` client functions and GET route handlers for orders and users.
- [x] Add reusable UI components, responsive header/footer, placeholder home and
      an orders page that loads through the API layer.
- [x] Add this `PROGRESS.md`.
- [x] Verify with `npm run lint`, `npx tsc --noEmit`, `npm run build`, and live
      requests to `/`, `/orders`, `/api/orders`, `/api/users`.

## Block 2 checklist

- [x] Approve the state, event, role and guard design; merge
      `block-1-foundation` into `main` with `--no-ff`; create
      `block-2-state-machine` from `main`.
- [x] Add `OrderEventType` and `OrderEvent` as string unions in
      `src/types/index.ts`.
- [x] Add the pure `transition(order, event, actor, now)` function with
      transition, role, party and guard checks.
- [x] Add typed audit entries with actor role and event, plus the immutable
      `appendAuditEntry` helper.
- [x] Add Vitest, the `npm test` script and tests for legal/illegal transitions,
      roles, guards, immutability and audit entries.
- [x] Verify with `npm test`, `npx tsc --noEmit`, `npm run lint` and
      `npm run build`.

## Block 2 — Order state machine and audit log

The rulebook lives in `src/domain/` and contains no React or Next.js code, so the
server can reuse it unchanged later.

### Final order states

`draft`, `awaiting_acceptance`, `awaiting_funding`, `in_progress`,
`awaiting_delivery`, `disputed`, `completed`, `cancelled`.

There is no separate `funded`, `milestone_submitted` or `delivered` order state:

- simulated funding moves the order straight to `in_progress`;
- milestone submission is tracked by the milestone's `submitted` status;
- `awaiting_delivery` means the seller has marked it delivered and the buyer
  must confirm.

Milestone statuses remain `pending`, `in_progress`, `submitted`, `approved` and
`disputed`.

### Events, roles and transitions

"Party" means the actor ID must match the order's buyer or seller ID.

| From | Event | To | Who | Main guards |
| --- | --- | --- | --- | --- |
| `draft` | `send_agreement` | `awaiting_acceptance` | Seller (party) | Agreement exists; at least one milestone; amounts positive; milestone total equals order total; all milestones pending. |
| `awaiting_acceptance` | `accept_agreement` | `awaiting_funding` | Buyer (party) | Agreement exists and is not already accepted; milestone total is valid. |
| `awaiting_funding` | `fund_order` | `in_progress` | Buyer (party) | Agreement is accepted. Simulated funding only. |
| `in_progress` | `start_milestone` | `in_progress` | Seller (party) | Milestone exists and is pending; milestone becomes `in_progress`. |
| `in_progress` | `submit_milestone` | `in_progress` | Seller (party) | Milestone exists and is pending or in progress; becomes `submitted` with `submittedAt = now`. |
| `in_progress` | `approve_milestone` | `in_progress` | Buyer (party) | Milestone exists and is submitted; becomes `approved` with `approvedAt = now`. |
| `in_progress` | `mark_delivered` | `awaiting_delivery` | Seller (party) | At least one milestone; every milestone approved. |
| `awaiting_delivery` | `confirm_delivery` | `completed` | Buyer (party) | Every milestone approved. |
| `in_progress` or `awaiting_delivery` | `open_dispute` | `disputed` | Buyer (party) | With `milestoneId`: milestone exists and is submitted, then becomes `disputed`. Without it: whole-order dispute. |
| `disputed` | `resolve_dispute_release` | `completed` if all milestones end approved, otherwise `in_progress` | Reviewer | With `milestoneId`: milestone exists and is disputed, then becomes approved. Without it: all milestones must already be approved. |
| `disputed` | `resolve_dispute_refund` | `cancelled` | Reviewer | With `milestoneId`: milestone exists and is disputed. |
| `draft`, `awaiting_acceptance` or `awaiting_funding` | `cancel_order` | `cancelled` | Buyer or seller (party) | Pre-funded states only (implied by the from-state). |

### Errors and audit entries

- Rejections use `INVALID_TRANSITION`, `NOT_ALLOWED_FOR_ROLE`,
  `ACTOR_NOT_PARTY` or `GUARD_FAILED`; guard failures also carry a specific
  guard name such as `MILESTONE_TOTAL_MISMATCH` or `MILESTONES_NOT_APPROVED`.
- A successful transition returns `{ ok: true, order, auditEntry }`; the returned
  order is a copy with the entry appended through `appendAuditEntry`.
- Audit entries record: order, actor ID, actor role, action, event, description,
  milestone (if any), from/to status and `createdAt`.
- Audit entry IDs are deterministic. The transition function never reads the
  clock or random values; `now` is passed in.
- Failed transitions return an error and do not add an audit entry or change the
  order.

### MOVE TO BACKEND

- The domain module is pure and reusable, but **every transition must be re-run
  on the server** before a change is persisted. A client result is not
  authoritative.
- `actor.id` and `actor.role` must come from the authenticated session, never
  from request bodies or browser state.
- The audit log must be **append-only and persisted server-side**; entries must
  never be edited or deleted.
- Re-run all guards and ownership checks server-side when Blocks 4–7 add
  agreement, funding, evidence, approval, delivery and dispute actions.
- Simulated funding, release and refund events must be created server-side and
  made idempotent. No real money moves.
- Pass the server clock as `now` in production; the pure function stays
  clock-free for testability.
- Before Blocks 4–7 mutate mock data, revisit `cacheComponents` and
  `partialPrefetching` (`/api/users` is still static; Block 3 made the order
  routes dynamic). **Ask the user before changing the config flags.**

## Block 3 checklist

- [x] Create `block-3-accounts-and-orders` from `main`; approve the demo
      session and role-visibility plan.
- [x] Add the demo session cookie, demo login/logout, `/api/session` and
      `CurrentUserProvider`.
- [x] Add role-aware header navigation, `RoleGuard`, and placeholder
      `/orders/new` and `/disputes` pages.
- [x] Make `/api/orders` filter by the session user server-side: buyer/seller
      see their own orders, reviewer sees all.
- [x] Make the orders list role-aware, status-filterable and responsive, with
      links to order details.
- [x] Add `GET /api/orders/[id]` with 401/404/403 handling and merged audit
      logs.
- [x] Add the read-only order detail page, simulated payment panel, audit
      timeline and disabled available actions.
- [x] Add `getAvailableEvents(order, actor)` and tests; seed audit logs.
- [x] Verify with `npm test`, `npx tsc --noEmit`, `npm run lint` and
      `npm run build`, plus runtime API checks.

## Block 3 — Demo accounts and roles

All Block 3 pages are read-only. The only write is the demo session cookie.

### Demo session

- The `demoUserId` cookie is `httpOnly`, `sameSite=lax`, path `/`, and lasts
  7 days.
- `POST /api/demo-login` validates the user ID and sets the cookie;
  `POST /api/demo-logout` clears it; `GET /api/session` returns
  `{ user: User | null }`.
- `src/lib/demoSession.ts` owns the cookie helpers, `src/api/auth.ts` calls the
  routes, and `CurrentUserProvider` caches the session in React context for the
  header and guards.
- Demo login is passwordless and temporary. It is marked `MOVE TO BACKEND`.

### Roles and visibility

- Roles are `buyer`, `seller` and `reviewer`. Buyers and sellers see only their
  own orders; reviewers see all orders.
- Filtering is enforced in `/api/orders`, not just hidden in the UI. No session
  returns `401`; the client redirects that to `/demo-login`.
- `RoleGuard` is UX only. API enforcement remains the authority.
- Navigation: buyer sees “My orders”; seller sees “My orders” and “New order”;
  reviewer sees “All orders” and “Disputes”. Logged-out users see Home and Demo
  login.

### Order list and detail

- `/orders` is role-aware, has a status filter, uses responsive cards on mobile
  and a table on desktop, and handles loading, empty, error and `401` states.
- `/orders/[id]` shows the summary, milestones with amounts and statuses, the
  derived simulated payment status, an audit timeline and an available-actions
  panel.
- Payment status is derived from the order status because there is no
  `PaymentRecord` yet. The “Simulated payment, no real money” label stays
  visible.
- The detail API returns `401` without a session, `404` for an unknown order and
  `403` for a buyer/seller who is not a party; reviewers are allowed. It merges
  the seeded audit log.
- `getAvailableEvents(order, actor)` reuses `transition` at a fixed evaluation
  time to list legal actions without mutating anything. Buttons are disabled and
  labelled “Coming in Block 4/5/6/7”.

### Cache Components decision

- `cacheComponents` and `partialPrefetching` remain unchanged.
- Cookie-reading route handlers are dynamic; `/orders/[id]` is a partial
  prerender.
- Runtime URL data (`usePathname`, `useParams`) must sit inside `<Suspense>`.
  The header is wrapped in the root layout, and the detail client view is wrapped
  by its server page. No config flags were changed.

### MOVE TO BACKEND

- Replace the demo cookie with real authentication and derive the user and role
  from the server session.
- Keep role and ownership checks in every order route, not only in the UI.
- Persist audit logs append-only and never edit or delete entries.
- Replace derived payment status with persisted payment records later. No real
  money moves.
- Wire the available actions to server-enforced mutations in Blocks 4–7.

## Block 4 checklist

- [x] Create `block-4-order-agreements` from `main` after merging
      `block-3-accounts-and-orders` into `main` with `--no-ff`.
- [x] Add the writable server-side store (`src/server/store.ts`) with users and
      orders in memory, seeded from `src/data/`, persisted to `.data/db.json`, and
      a `globalThis` singleton for dev hot reloads. Add `/.data/` to `.gitignore`.
- [x] Add dev-only reset via `POST /api/dev/reset` (404 in production). Chose the
      route over an npm script because it adds no dependency, works from browser or
      curl, and the server owns the file.
- [x] Route handlers read from the store; components still only call `src/api/`.
- [x] Extend `Order` with `quantity` and `OrderAgreement` with acceptance,
      cancellation, refund terms and delivery deadline; update seeds and fixtures.
- [x] Add pure validation in `src/domain/orderAgreement.ts` and re-validate in
      `POST /api/orders` and `PATCH /api/orders/[id]` (no validation library).
- [x] Add `decline_agreement` (buyer only, `awaiting_acceptance → cancelled`) with
      audit action `agreement.declined`.
- [x] Add create/edit/send/accept/decline/cancel API routes.
- [x] Wire the seller create/edit form and buyer actions into the detail page.
- [x] Add validation and store tests; all existing tests still pass.
- [x] Run `npm run build`, `npm run lint`, `npm test`, `npx tsc --noEmit`; live
      walkthrough completed.

### Block 4 — Order agreement

The first block where the app changes data.

- The seller creates a draft with milestones via the responsive form; the buyer
  reviews it in full and accepts or declines; funding, evidence and delivery come
  in later blocks.

### Decisions made in Block 4

- Dev-only reset is `POST /api/dev/reset`, not an npm script.
- The mock store writes a versioned file (`.data/db.json`, schema version 1);
  stale or malformed files are reseeded.
- `POST /api/orders` creates a draft; `PATCH /api/orders/[id]` edits it while it is
  still a draft and only by its seller.

### MOVE TO BACKEND

- Replace `src/server/store` and `POST /api/dev/reset` with the real database in
  Block 9.
- Replace the demo session cookie with real authentication in Block 10.
- Re-run all guards and ownership checks server-side on every action (already
  noted for later; Block 4 wired them).
- **MOVE TO BACKEND / harden in Block 10:** the order form sends the browser
  time zone (`timeZone`) so local-date validation matches the user's day. The
  server currently trusts it; resolve the time zone from the authenticated user
  profile or a server-validated setting instead.

## Block 5 checklist

- [x] Create `block-5-funding-and-evidence` from `main` after the Block 4 merge.
- [x] Add simulated funding checkout flow: `POST /api/orders/[id]/fund`,
      `POST /api/payments/events`, `GET /api/payments`, `GET /api/payments/[id]`,
      checkout page and payment client functions.
- [x] Process simulated payment events idempotently and move orders through the
      `fund_order` state; failed payments keep the order awaiting funding.
- [x] Add the order status timeline component and wire it into the detail page.
- [x] Add milestone evidence submission (`submit_milestone`) with server-side
      validation and store persistence; display the evidence disclaimer.

## Block 5 — Funding and evidence

- Simulated funding moves an accepted order to `in_progress` through the
  `fund_order` state; failed payments keep the order `awaiting_funding`.
- The status timeline shows Agreement → Funded → In progress → Delivered →
  Completed, with clear Disputed and Cancelled states.
- Sellers submit milestone evidence (note + optional http(s) link); the
  submission moves the milestone to `submitted` and stores evidence.
- Display copy: "Evidence is a claim by the seller, not proof."

### Block 5 corrections after review

- `GET /api/payments` and `GET /api/payments/[id]` were listed above but did
  not actually exist in the Block 5 commit. They were added with demo-session
  checks and order visibility: anonymous `401`, missing `404`, non-party `403`,
  buyer/seller/reviewer `200`.
- The order detail page now fetches the order separately. Only a `404` from
  `getOrder` shows “Order not found”. Payments and evidence failures no longer
  hide a valid order; the Payment card shows “Couldn't load payments, try
  again.” with a retry button.
- `POST /api/orders/[id]/fund` now returns the `PaymentRecord` directly, matching
  `createOrderPayment` and the checkout flow.
- `GET /api/orders/[id]/evidence` now returns a bare `EvidenceItem[]`, matching
  `getEvidenceByOrderId` and the other list endpoints. The detail view no longer
  needs a non-array guard and renders submitted evidence under its milestone.

### MOVE TO BACKEND

- Replace the mock store and `POST /api/dev/reset` with the real database in
  Block 9.
- Replace the simulated provider implementation behind `PaymentProvider` with
  the real escrow provider in Block 10.

## Payment boundary contract

**Standing rule:** From Block 6 onward, all payment logic goes through the
payment boundary. Order logic never knows how money is held.

The boundary lives in `src/server/payments/`:

- `provider.ts` defines `PaymentProvider`; `simulatedProvider.ts` is the current
  implementation; `config.ts` owns HMAC-SHA256 signing/verification and the
  replay window; `webhook.ts` applies signed events.
- **Implemented today:** create a funding payment, receive signed events, write
  the append-only ledger, release milestone funds, and refund dispute funds
  through signed `refund.succeeded` events. The checkout simulates the provider
  through the server-only `/api/payments/simulate` route.
- Dispute release and refund decisions are bound to the stored
  `pendingDecision`; a partial leg is only allowed when its amount, reference
  and idempotency key match that stored decision.
- Events carry `eventId`, `paymentReference`, `type`, `amountKobo`, `currency`,
  `timestamp`, and an `x-payment-signature` header. The handler rejects
  missing/wrong signatures and stale timestamps, then still checks reference,
  amount, currency and duplicates.
- `PAYMENT_WEBHOOK_SECRET` is required in production; development uses a logged
  fallback. `next start` exits with code 1 if the secret is missing. See
  `.env.example`.
- The payment config is dynamically imported by `instrumentation.ts` after the
  Edge/build guards, so the Edge instrumentation bundle no longer loads
  `node:crypto` or `process.exit`; the build warnings are gone.
- The review that led to this boundary is `docs/PAYMENT-CHECKUP.md`.

## Block 6 Gate 1 — approval and change requests

- Buyer can request changes on a submitted milestone with a written reason
  (1–2000 characters). The order stays `in_progress`; the milestone returns to
  `in_progress`; evidence history stays.
- A milestone allows three change requests, counted from append-only audit
  entries. The fourth is rejected with `CHANGES_LIMIT_REACHED`.
- Buyer approval runs the state machine, requests release through
  `paymentProvider.releaseFunds`, and saves the approval only after release
  succeeds. A failed save is retried idempotently without a second release.
- The detail page shows every evidence submission oldest first, the latest
  change request prominently, and the change-request count.
- Instrumentation fix committed separately.

## Block 6 Gate 2 — delivery, completion and ledger UI

- Seller can mark a fully approved order delivered; buyer can then confirm
  delivery, which moves the order to `completed`.
- Confirming delivery asks the payment boundary for the remaining held balance.
  If it is above zero, it releases through `paymentProvider.releaseFunds` before
  saving completion. If it is zero, no release is needed.
- `GET /api/payments/ledger?orderId=…` returns the derived summary and ledger
  entries with 401/400/404/403 checks.
- The order page shows held, released, refunded and funded amounts, per-milestone
  release status, and a ledger table. The simulated-payment label stays.
- Approval, change requests, mark delivered and confirm delivery are enabled.
  Disputes stay disabled with “Coming in Block 7”.
- Completion is retry-safe: if the remaining release succeeds but saving fails,
  retrying finds held at zero and completes without releasing twice.
- Proof: the full journey and every break-it case run through real route
  handlers in `src/server/__tests__/block6Journey.test.ts`; delivery and remaining
  balance are covered in `src/server/__tests__/deliveryCompletion.test.ts`.

## Block 7 — Disputes

Gate 7a (dispute model, state machine, whole-order disputes, evidence, freeze,
boundary decision paths and tests) was committed before Gate 7b and was not
redone. Gate 7b completed the money side and the UI.

### Checklist

- [x] Derive dispute held from the ledger (`funded − released − refunded`), not
      from order total minus approved milestones. Red/green tests show the old
      calculation failing.
- [x] Refund through the payment boundary: `refund.succeeded` event, signed and
      routed through the same webhook; only the verified event writes the
      `refunded` ledger entry.
- [x] `POST /api/disputes/[id]/decide` (release, refund, split) with a required
      1–2000 character explanation.
- [x] `POST /api/disputes/[id]/withdraw` for the opener.
- [x] Decision amounts are fixed and stored in `pendingDecision` before any
      money moves. Each leg has its own idempotency key
      (`dispute:<id>:release`, `dispute:<id>:refund`).
- [x] Money moves first; the order is saved next; the dispute is marked resolved
      last. A retry finishes only the missing legs and the save.
- [x] Only the assigned reviewer who is not a party can decide. A second
      decision returns “This dispute was already decided on {date}. Decisions
      are final.”
- [x] A dispute with a pending decision cannot be withdrawn.
- [x] `allowPartial` is bound to the stored pending decision leg (amount,
      reference and idempotency key). It cannot be used on ordinary releases, a
      refund with no dispute, or a decision-path amount that differs from the
      stored decision.
- [x] Split `release + refund` must equal the ledger held balance before any
      money moves.

### Dispute UI

- The order page has an “Open dispute” form with a required reason category and
  description (both start empty; no defaults) and action/problem/fix errors.
- The dispute section shows status, reason, held at opening, response deadline,
  both parties' evidence in time order labelled by role, the shared disclaimer
  “Evidence is a claim by the person who submitted it, not proof.”, and the
  reviewer's decision and explanation once resolved.
- Both parties can add evidence while a dispute is open or under review; the
  reviewer cannot. The opener can withdraw while no decision is in progress.
- A disputed order shows a frozen-money banner explaining what happens next.
- `closed_by_dispute` milestones show “Closed by dispute”.
- Every “Coming in Block 7” label was removed; dispute events are handled by the
  dispute section instead of the generic available-actions list.
- Reviewers get `/disputes` (open cases first, then resolved) and
  `/disputes/[id]` with both sides, agreement, milestones, ledger, audit trail,
  “Take case”, and a decision form with a live “released + refunded = held” sum.
- Buyers and sellers only see their own disputes in the list, detail route and
  order page.

### Block 7 proof

Real route-handler journeys in `src/server/__tests__/block7Journey.test.ts`:

- Buyer opens, both sides add evidence, reviewer takes the case and releases:
  order completed; funded ₦95,000, released ₦95,000, held ₦0.
- Seller opens and the reviewer refunds in full: order cancelled; funded
  ₦95,000, earlier release ₦35,000, refund ₦60,000, held ₦0.
- A split of ₦40,000 release + ₦20,000 refund: order completed; ledger balanced.
- Dispute lists and detail are visible to parties/reviewers only.

Break-it proof in `src/server/__tests__/block7BreakIt.test.ts`: split mismatch,
refund above held, decision before the responder rule, buyer/seller decision
attempts, a party assigned to decide their own dispute, unrelated user opening,
second open dispute, approving and confirming delivery during a dispute,
deciding twice, forged refund event, and the money-moved-but-save-failed retry.

Additional focused suites: `disputeHeldFromLedger.test.ts`,
`disputeRefundBoundary.test.ts`, `disputeDecisionFlow.test.ts`,
`disputePendingDecisionRetry.test.ts`, `disputeWithdrawPending.test.ts`,
`disputeAllowPartialGuard.test.ts`, `disputeFreeze.test.ts`,
`disputeLabels.test.ts` and `disputeComponents.test.tsx`.

Appeals are **out of scope** for Block 7. The first reviewer decision is final.

### MOVE TO BACKEND

- Re-run every dispute decision, ownership and responder check server-side; the
  UI is not authoritative (already enforced in the demo routes).
- Persist `pendingDecision` and the ledger append-only in the real database.
- Simulated refund and release events are demo-only; a real provider must map
  its refund events to `refund.succeeded` and keep webhook verification.
- The demo response window is a fixed 7 days; a production policy needs a
  configurable window and a real clock.
- Keep the 3-dispute-per-order limit and the three-change-request limit in the
  database layer.

### Block 9 transaction note

Recheck double-open, double-decision and approval-versus-dispute protection with
real database transactions. The mock store is not transactional: the current
code is retry-safe and order-of-save safe, but concurrent requests need database
constraints or transactions (unique open-dispute key, decision idempotency key,
and conditional updates) in Block 9.

### Block 9 must

- [ ] Add unique constraints on ledger idempotency keys and payment references.
- [ ] Make each money leg plus the payment, order and dispute saves
      transactional.
- [ ] Validate ledger invariants on load, not only on new entries.
- [ ] Reconcile payments against the ledger and report mismatches.
- [ ] Provide a way to expire or resolve a stuck `pendingDecision`.
- [ ] Re-test double-open, double-decision and approval-versus-dispute
      protection with real concurrency.

## Block 8 Gate 8a — Seller trust events

Gate 8a stops before the public trust profile. No public route or UI was added.
Gate 8b (public profile by business, verification badge presentation and rate
limiting) remains.

### Checklist

- [x] Replace the old performance-event types with append-only trust event
      types and simulated verification types.
- [x] Add `businesses`, `verifications` and `performanceEvents` to the demo
      store; bump the store schema to version 6.
- [x] Record completed, cancelled and dispute-outcome events through
      idempotent source keys (`order:<id>:completed`, `order:<id>:cancelled`,
      `dispute:<id>:outcome`).
- [x] Backfill missing events from order and dispute history, and seed the
      initial events from the seed data.
- [x] Add six consistent historical completed orders and their funding/release
      payments and ledger entries.
- [x] Add a third seller, Ngozi Atelier, with no orders and no trust events.
      Exactly one of her three verification checks is `demo_verified`.
- [x] Shift every seeded date by the injected `seedNow`, so the demo ages
      honestly instead of staying frozen in the past.
- [x] Compute statistics with an injected clock and the Lagos calendar window.
- [x] Format public-facing summaries with counts, percentages only for three or
      more completed orders, resolved dispute totals and the approved largest
      order bands.

### Rules

- Completed means the buyer confirmed delivery. Reviewer `seller_upheld` and
  `split` decisions set the order to completed but do not count as completed or
  on time.
- A `buyer_upheld` refund is cancelled and records only the dispute outcome; it
  creates no cancellation event.
- Cancelling before funding records a neutral cancellation for the seller track
  record. No public text implies it was the seller's fault.
- On-time uses the first seller `mark_delivered` audit entry, converted to a
  Lagos date, compared with the agreement deadline date. Later duplicate marks
  cannot extend the deadline.
- The 12-month window is inclusive: `today − 12 calendar months` through
  `today`, where `today` is the Lagos date of the injected clock.
- Withdrawn disputes are stored and visible privately but are excluded from
  public statistics. Open disputes do not count.
- Verification is simulated and always labelled as a demo check. It is not a
  claim that a real identity or business check happened.

### Seed aging

The seed is anchored at `FIXTURE_SEED_NOW = 2026-11-06T12:00:00.000Z`.
`buildSeedData(seedNow)` shifts every seeded timestamp by the difference. The
oldest completed order is 11 months old at the fixture anchor, so it stays in
the 12-month window at first and leaves it about one month later. Tests record
the window at the anchor, +2 months and +6 months instead of assuming the seed
looks fresh forever.

### Deferred decisions

- Tiers and order limits are deferred. No seller tier or limit is displayed or
  enforced yet.
- A buyer who never confirms delivery leaves the order in `awaiting_delivery`.
  There is no automatic confirmation or timeout. Do not add one without a
  product decision.
- Public profile routes must be rate-limited in Block 10. None exist in Gate 8a.
- A future public profile is keyed by `businessId` (`biz_...`), never by a user
  id. Public responses must not include buyer or seller user ids.
- Trust-event writes must join the order/dispute save in a database transaction
  in Block 9. The current append is retry-safe but not transactional with the
  state change.
- Appeals and seller responses to reviews are out of scope.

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

## Tech stack and decisions

- **Framework:** Next.js 16.4.5, App Router, React 19.3, TypeScript 5.9 with
  `strict: true`, npm. No new app scaffold.
- **Styling:** Tailwind CSS 4.3.5. Tailwind v4 is configured in CSS; there is no
  `tailwind.config.js`. Design tokens (colors, fonts) live in
  `src/app/globals.css` under `@theme`. Use the components in
  `src/components/ui/` for common elements instead of repeating raw classes.
- **No UI libraries** and no extra state libraries. Use `useState`,
  `useReducer` and Context only.
- **Backend:** Next.js route handlers in `src/app/api/`. They return mock data
  from `src/data/` for Blocks 1–8. No database until Block 9 (then Prisma +
  SQLite).
- **Data flow:** page/component → `src/api/*` client function → route handler in
  `src/app/api/*` → `src/server/*` store (`src/server/store.ts`). Components must
  never import mock data directly.
- **API client scope:** the API layer uses relative URLs and is intended for
  client components. It sets `cache: "no-store"` for future mutations.
- **API errors:** `src/api/client.ts` exports `ApiError` with `status`,
  `fetchJson` and `postJson`. A `401` from the orders API redirects the client to
  `/demo-login`.
- **Demo session:** `src/lib/demoSession.ts` owns the `demoUserId` cookie.
  `GET /api/session`, `POST /api/demo-login` and `POST /api/demo-logout` are the
  only auth routes. `CurrentUserProvider` loads the session once for the header
  and guards. This is temporary until Block 10.
- **Order visibility:** enforced server-side in `/api/orders` and
  `/api/orders/[id]`: buyers and sellers see their own orders, reviewers see all.
  `RoleGuard` and hidden navigation are UX only.
- **Money:** integer amounts in kobo (`amountKobo`, `totalAmountKobo`) with
  currency `NGN`. Use `formatCurrency` in `src/lib/format.ts` for display.
- **Dates:** ISO 8601 strings in data and types; use `formatDate` or
  `formatDateTime` from `src/lib/format.ts` for display.
- **Display labels:** shared order, milestone and event labels live in
  `src/lib/orderLabels.ts`; status badges live in `src/components/ui/`.
- **IDs:** readable string IDs with prefixes (`usr_`, `biz_`, `ord_`, `agr_`,
  `ms_`, etc.).
- **Order statuses:** `draft`, `awaiting_acceptance`, `awaiting_funding`,
  `in_progress`, `awaiting_delivery`, `completed`, `disputed`, `cancelled`.
  Milestone statuses: `pending`, `in_progress`, `submitted`, `approved`,
  `disputed`.
- **Domain state machine:** `src/domain/orderStateMachine.ts` exports the pure
  `transition()` function. Event and state types are string unions, not enums.
  `now` is injected; audit IDs are deterministic.
- **Audit log:** `src/domain/auditLog.ts` exports `appendAuditEntry()`, which
  copies the order and appends to a copied array. `Order.auditLog` is optional;
  `AuditLogEntry` carries `actorRole` and `event`. Seeded timelines for the five
  orders live in `src/data/auditLogs.ts` and are merged by the detail API.
- **Available actions:** `src/domain/availableEvents.ts` exports
  `getAvailableEvents(order, actor)`. It calls `transition` at a fixed evaluation
  time to list legal actions without mutating the order.
- **Testing:** Vitest 4.1.12 with the Node environment by default
  (`vitest.config.mts`). Component tests use jsdom and
  `@testing-library/react` via a per-file `// @vitest-environment jsdom`
  comment. `npm test` runs `vitest run`. Tests live in `src/**/__tests__/`.
  `jsdom`, `@testing-library/react` and `@testing-library/dom` are approved
  dev dependencies for component tests. Vitest 5 was not used because it
  requires a newer `@types/node` than this project has.
- **Server/client split:** the root layout, detail server page and route handlers
  are server components. The header, home, demo login, orders list and order
  detail view are client components. With `cacheComponents`, runtime URL data
  (`usePathname`, `useParams`) must be inside `<Suspense>`.
- **Browser rules:** `getAvailableEvents()` calls `transition` read-only to list
  legal actions; it never mutates. The actions stay disabled until Blocks 4–7,
  when they must be server-enforced. Mark client-side checks with
  `// MOVE TO BACKEND`.
- **Next config watch item:** `cacheComponents` and `partialPrefetching` remain
  enabled and unchanged. Cookie-reading routes are dynamic: `/api/orders`,
  `/api/orders/[id]`, `/api/session`, `/api/demo-login` and `/api/demo-logout`.
  `/api/users` remains static. `/orders/[id]` is a partial prerender. Before
  Blocks 4–7 mutate mock data, revisit persistence and **ask the user before
  changing the config flags**.
- **Persistence:** the Block 4 mock store persists to `.data/db.json` (versioned,
  stale or malformed files are reseeded) and can be reset via
  `POST /api/dev/reset`. Replace with the real database (Prisma + SQLite) in
  Block 9.

## Mock data

- Businesses: Amara Threads (Lagos, womenswear), Tunde Studio (Abuja, bespoke
  menswear) and Ngozi Atelier (Enugu, new womenswear). Category `fashion` only.
- Users: sellers Amara Okafor, Tunde Balogun and Ngozi Nwosu; buyers Chiamaka
  Eze and David Adeyemi; reviewer Kemi Lawal.
- Ngozi is the trust cold-start case: no orders and no trust events, with one
  `demo_verified` identity check and two unverified checks.
- Orders:
  1. `TB-2026-1001` — awaiting buyer acceptance.
  2. `TB-2026-1002` — awaiting simulated funding.
  3. `TB-2026-1003` — in progress; one milestone approved, one submitted.
  4. `TB-2026-1004` — awaiting delivery confirmation; all milestones approved.
  5. `TB-2026-1005` — disputed; second milestone disputed.
  6. `TB-2026-1006` — cancelled after a resolved buyer dispute; one milestone
     approved and released, one closed by dispute and refunded.
- Disputes are seeded in `src/data/disputes.ts` for `TB-2026-1005` (open) and
  `TB-2026-1006` (resolved for the buyer).
- Audit timelines for the six live orders are seeded in `src/data/auditLogs.ts`,
  keyed by order ID. The detail API merges them; they are not embedded in
  `src/data/orders.ts`.
- Six historical completed orders (`TB-2025-0901` through `TB-2026-0906`, with
  the year matching each creation date) live in
  `src/data/historicalOrders.ts`, each with a full agreement, one approved
  milestone, matching funding/release payments and ledger entries, and a
  complete audit timeline. Their numeric parts stay below 1000 so the next
  created order remains `ord_1007` / `TB-2026-1007`.
- Verifications live in `src/data/verifications.ts`, keyed by business id.
  Amara has all three checks `demo_verified`; Tunde has none; Ngozi has only
  identity.

## Project structure

```text
src/
  app/                 Next.js App Router pages and route handlers
    api/demo-login/    POST /api/demo-login
    api/demo-logout/   POST /api/demo-logout
    api/session/       GET /api/session
    api/orders/        GET /api/orders, GET /api/orders/[id],
                       order disputes, actions, funding and evidence
    api/disputes/      List/detail, take, evidence, decide, withdraw
    api/payments/      Funding, events, simulate and ledger
    api/users/         GET /api/users
    demo-login/        Demo account picker
    orders/            Role-aware list, [id] detail server wrapper,
                       new/ seller placeholder
    disputes/          Reviewer list and [id] case page
  api/                 Client-side API layer (auth.ts, orders.ts, payments.ts,
                       disputes.ts, users.ts, client.ts)
  components/
    auth/              RoleGuard
    disputes/          DisputeCaseView, DisputeAgreementCard,
                       DisputeDecisionForm
    layout/            AppHeader, AppHeaderFallback, AppFooter
    orders/            OrderDetailView and its cards, dispute section,
                       evidence/decision forms
    providers/         CurrentUserProvider
    ui/                Button, Card, Badge, status badges, Input, Select,
                       Textarea, PageContainer, shared field styles
  data/                Mock users, businesses, orders, historicalOrders,
                       disputes, auditLogs, verifications and seed shifting
  domain/              orderStateMachine.ts, auditLog.ts, availableEvents.ts,
                       __tests__/
  lib/                 cn(), format helpers, demoSession, orderLabels,
                       disputeLabels, disputeText, sellerTrustText, format
  server/              store, sellerTrust (record/derive/reconcile),
                       sellerTrustStats, payments, disputes, order access
  types/               Core domain types
```

## How to run

```bash
npm install
npm run dev
```

Open http://localhost:3000. Useful demo routes:

### Opening the app from your phone

`next dev` blocks dev-only resources from origins that are not `localhost`
unless they are listed in `allowedDevOrigins`. Opened over the LAN (for example
`http://192.168.100.9:3000`), the app cannot hydrate until that host is allowed,
so it stays on “Checking session…” even though the API routes work. This repo
allows the common home-LAN range with whole-label wildcards:
`allowedDevOrigins: ["192.168.*.*"]`. The installed Next.js docs support `*` as
exactly one hostname label, and `192.168.*.*` covers `192.168.x.y`. This setting
is **development-only** and is ignored by production builds. Restart
`npm run dev` after changing it. If your router uses another range, such as
`10.0.0.x`, update the pattern to match.

- `/` — placeholder home page.
- `/demo-login` — choose a buyer, seller or reviewer demo account.
- `/orders` — role-aware order list loaded through the API layer.
- `/orders/[id]` — order detail, dispute section, evidence, ledger, audit
  timeline and available actions.
- `/orders/new` — seller placeholder for Block 4.
- `/disputes` — reviewer dispute list, open cases first.
- `/disputes/[id]` — reviewer case page with both sides, agreement, milestones,
  ledger, audit trail, take-case and decision controls.
- `/api/session` — current demo user.
- `/api/demo-login` and `/api/demo-logout` — set/clear the demo cookie.
- `/api/orders` — role-filtered JSON list; `401` without a session.
- `/api/orders/[id]` — role-checked JSON detail; `401`/`404`/`403`.
- `/api/orders/[id]/disputes` — `GET` order disputes, `POST` open a dispute.
- `/api/disputes` and `/api/disputes/[id]` — role-filtered dispute list/detail.
- `/api/disputes/[id]/take`, `/evidence`, `/decide`, `/withdraw` — reviewer and
  party dispute actions.
- `/api/users` — JSON list of users.
- `/api/dev/reset` — dev-only reset of the mock store (returns `404` in production).

Checks:

```bash
npm run lint
npm test
npx tsc --noEmit
npm run build
```

## Verification recorded for Block 1

- `npm run lint` — passes.
- `npx tsc --noEmit` — passes.
- `npm run build` — passes; routes `/`, `/orders`, `/api/orders`, `/api/users`
  build successfully.
- Production server smoke test: all four routes return HTTP 200; `/api/orders`
  returns 5 records and `/api/users` returns 5 records; the simulated-payment
  label is present on the home page.

## Verification recorded for Block 2

- `npm test` — 2 test files, 49 tests pass.
- `npx tsc --noEmit` — passes.
- `npm run lint` — passes.
- `npm run build` — passes; existing routes unchanged.
- `block-1-foundation` merged into `main` with `--no-ff`; merge commit
  `4505cd3`. `block-2-state-machine` branched from `main`.
- `block-2-state-machine` merged into `main` with `--no-ff`; merge commit
  `f8375dc`.

## Verification recorded for Block 3

- `npm test` — 3 test files, 62 tests pass (13 new `getAvailableEvents` tests).
- `npx tsc --noEmit` — passes.
- `npm run lint` — passes.
- `npm run build` — passes; `/orders/[id]` is a partial prerender and the
  cookie-reading API routes are dynamic.
- Runtime API checks: anonymous `/api/orders` → `401`; Chiamaka (buyer) sees 3
  orders; Tunde (seller) sees 2; Kemi (reviewer) sees 5. Detail API: anonymous →
  `401`, wrong buyer → `403`, unknown ID → `404`, party/reviewer → `200` with
  audit entries.
- `block-3-accounts-and-orders` was created from `main` after merge commit
  `f8375dc`; Block 3 is committed on that branch and is not pushed.

## Verification recorded for Block 4

- `npm run build` — passes; new routes `/api/orders`, `/api/orders/[id]`,
  `/api/orders/[id]/actions`, `/api/dev/reset` exist; `/orders/[id]` and
  `/orders/[id]/edit` are partial prerenders.
- `npm run lint` — passes.
- `npm test` — 103 tests pass (new validation and store suites).
- `npx tsc --noEmit` — passes.
- Live walkthrough: seller created and sent a draft, buyer accepted it; illegal
  decline → `409`, invalid draft → `400` with field errors.

## Verification recorded for Block 5

- `npm run build` — passes; new routes `/api/orders/[id]/fund`,
  `/api/payments/events` and `/api/orders/[id]/evidence` exist.
- `npm run lint` — passes.
- `npm test` — 109 tests pass (6 files; new payment-event and store suites).
- `npx tsc --noEmit` — passes.

## Verification recorded for the dev-origin/session fix

- `npm test` — 7 test files, 113 tests pass (4 new session, timeout and
  redirect UI tests).
- `npm run lint` — passes.
- `npx tsc --noEmit` — passes.
- `npm run build` — passes. `allowedDevOrigins` is development-only and has no
  effect on the production build.
- Dev server check: `/_next/hmr` and dev chunks from `192.168.100.9` are no
  longer blocked; the page hydrates, logs `[HMR] connected`, and calls
  `/api/session`.

## Verification recorded for the payments/detail fix

- `npm test` — 9 test files, 128 tests pass (new payment-route, funding-response
  and order-detail tests).
- `npm run lint` — passes.
- `npx tsc --noEmit` — passes.
- `npm run build` — passes.
- Route checks: payments list for a party `200`, wrong seller `403`, anonymous
  `401`, missing order `404`; order detail for the seller `200`; checkout page
  loads a created payment.
- End-to-end funding walkthrough on `ord_1002` (buyer David):
  - fund created a pending payment (`201`, bare `PaymentRecord`, no wrapper);
  - `GET /api/payments/:id` and `/checkout/:id` loaded it (`200`);
  - successful event moved the order to `in_progress`;
  - the same event again returned `duplicate` and changed nothing;
  - a failed event left the order `awaiting_funding`;
  - a wrong-amount event was rejected with `400 PAYMENT_AMOUNT_MISMATCH` and
    left the order `awaiting_funding`.

## Verification recorded for the evidence shape fix

- `npm test` — 10 test files, 131 tests pass (3 new evidence round-trip tests).
- `npm run lint` — passes.
- `npx tsc --noEmit` — passes.
- `npm run build` — passes.
- Round trip with the real route handlers: the seller submits evidence on
  `ord_1003`; `GET /api/orders/ord_1003/evidence` returns an array; the detail
  view renders the note and link under “Sewing and finishing” with “Evidence is
  a claim by the seller, not proof.” The buyer gets `200`; an unrelated seller
  gets `403`.

## Verification recorded for Block 6

- `npm test` — 21 test files, 210 tests pass.
- `npm run lint` — passes.
- `npx tsc --noEmit` — passes.
- `npm run build` — passes with no warnings; `/api/payments/ledger` exists.
- Production start without `PAYMENT_WEBHOOK_SECRET` — prints the required-secret
  message and exits `1`.

Full journey through real route handlers
(`src/server/__tests__/block6Journey.test.ts`):

1. Seller created a draft and sent the agreement — `201`, then `200`.
2. Buyer accepted — `200`, order `awaiting_funding`.
3. Buyer funded through `/api/orders/[id]/fund` and simulated success —
   `201`, then `200`, order `in_progress`.
4. Seller submitted evidence for milestone 1 — `200`.
5. Buyer approved milestone 1 — `200`; one release entry.
6. The same submit/approve pair passed for milestone 2 — `200`; second release.
7. Seller marked delivered — `200`, order `awaiting_delivery`.
8. Buyer confirmed delivery — `200`, order `completed`.
9. Ledger: funded ₦1,000, released ₦1,000, refunded ₦0, held ₦0; three entries.

Break-it results:

- Approve before evidence — `409 GUARD_FAILED` / `MILESTONE_WRONG_STATUS`.
- Approve as the seller — `403 NOT_ALLOWED_FOR_ROLE`.
- Approve twice — first `200`, second `409 GUARD_FAILED` /
  `MILESTONE_WRONG_STATUS`; one release.
- Release twice — second signed release event returned `200` but wrote no second
  ledger entry.
- Confirm delivery before all milestones approved — `409 INVALID_TRANSITION`
  from `in_progress`; the awaiting-delivery with unapproved milestones case also
  returns `GUARD_FAILED` / `MILESTONES_NOT_APPROVED`.
- Unrelated buyer approving — `403 ACTOR_NOT_PARTY`.
- Forged release event — `401 INVALID_SIGNATURE`, no ledger entry.

No Block 6 deliverable is missing. Remaining-balance release is covered with a
fully approved `awaiting_delivery` order that still has held funds.

## Verification recorded for Block 7

- `npm test` — **34 test files, 345 tests pass**.
- `npx tsc --noEmit` — passes.
- `npm run lint` — passes.
- `npm run build` — passes; `/disputes/[id]` is a partial prerender and the new
  dispute routes are dynamic.
- Red/green proof for the ledger-held fix: `disputeHeldFromLedger.test.ts`
  failed all 4 tests before the fix and passes after.
- Route journeys and break-it cases: `block7Journey.test.ts` (5 tests) and
  `block7BreakIt.test.ts` (12 tests), all listed in the Block 7 section above.
- Checkpoint guards: `disputePendingDecisionRetry.test.ts` (3),
  `disputeWithdrawPending.test.ts` (1), `disputeAllowPartialGuard.test.ts` (6).
- Gate 7b commits:
  - `092615c` derive dispute held from the ledger
  - `568d470` refund through signed webhook events
  - `4798959` decide and withdraw routes with retry-safe money legs
  - `1dd6fa4`, `f035f31`, `9d9f37f` checkpoint guards
  - `540c6c9` move-only order detail split
  - `da50b6f` dispute UI
  - `138cce6` journey and break-it proof

## Verification recorded for Block 8 Gate 8a

- `npm test` — **37 test files, 378 tests pass**.
- `npx tsc --noEmit` — passes.
- `npm run lint` — passes.
- `npm run build` — passes; no new route was added.
- Named proof:
  - `sellerTrustRecording.test.ts` covers the first seller delivery mark,
    late timing, idempotent recording, cancellation attribution, withdrawal
    recording, backfill, and the rule that reviewer-released disputes do not
    count as completed.
  - `sellerTrustStats.test.ts` covers the Lagos window boundary, inclusive
    endpoints, timing counts, dispute outcomes excluding withdrawals, sample
    size, seed aging at the anchor/+2/+6 months, public wording and the largest
    order bands.
  - `store.test.ts` covers the new collections, version 6 reseeding, the
    third-seller cold start, injected-date shifting and ledger/order counts.
  - `paymentLedger.test.ts` extends the seeded consistency loop to all six
    historical orders.
- Gate 8a commits:
  - `679358d` replace performance types with trust and verification types
  - `094fd2c` relative seed data and trust store collections
  - `0e4aa26` completion, cancellation and dispute recording hooks
  - `61eb4a9` derive and reconcile trust events from history
  - `9f35241` derived statistics and public wording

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

## Money-path review: funding → release → refund → disputes

Scope: in-process demo store, simulated provider, signed events and the real
route handlers.

### What is guaranteed today

- `held = funded − released − refunded` is derived from the ledger, so the
  displayed equation always holds.
- Ledger appends validate amount, payment match, succeeded status and
  `released + refunded <= funded`; the idempotency key is checked first.
- The same money leg cannot be recorded twice: references and idempotency keys
  are stable (`pay_release_<order>_<milestone>`,
  `pay_release_<order>_remaining`, `pay_refund_<dispute>`,
  `dispute:<id>:release`, `dispute:<id>:refund`). Duplicate events return
  `duplicate`.
- `handlePaymentEvent` runs without an internal `await`, so its ledger
  read + append is atomic within one Node process.
- Funding cannot be applied twice: after the first `fund_order` transition the
  order is `in_progress`, so a second `funding.succeeded` event returns
  `INVALID_TRANSITION` and writes no ledger entry.
- A release or refund decision requires `amount == held`; splits require
  `release + refund == held`. `allowPartial` must match the stored decision
  leg's amount, reference and idempotency key.
- Dispute decisions store fixed amounts before moving money, use per-leg keys,
  save the order before the dispute, and mark legs done. Retries finish only
  missing work.
- The state machine blocks approval, delivery marking and delivery confirmation
  while the order is `disputed`, and blocks a second open or a withdrawn
  decision.

### Valid sequences that leave records inconsistent (but do not overdraw)

1. **Simulate failure after success.** `/api/payments/simulate` accepts
   `status: "failed"` for an already-succeeded funding payment. The event
   handler flips the payment to `failed` while the `funded` ledger entry stays.
   The ledger is still balanced, but the payment record contradicts it and the
   order stays `in_progress`. Demo-only route; Block 10 must remove it or reject
   a status regression.
2. **Double-click or double fund.** `POST /api/orders/[id]/fund` does not check
   for an existing pending funding payment, so two calls before success create
   two pending payments. Only one can ever write a `funded` entry because the
   second success event is rejected by the order transition. Stray pending
   payments remain. The UI disables the button after a state update, but direct
   HTTP calls can still do this.
3. **Crash between ledger write and payment update.** `handlePaymentEvent`
   appends the ledger entry (persisted) and then updates the payment (persisted)
   as two separate writes. A process kill between them leaves a succeeded ledger
   entry with a pending payment. A retry can then fail the amount-vs-held check
   and leave the `pendingDecision` stuck. The window is tiny but real; a
   database transaction removes it.
4. **Concurrent conflicting decisions.** Two decisions can both read “no
   pendingDecision” before either saves. The ledger cumulative check and the
   shared per-leg references mean at most one set of money legs can be recorded,
   but the loser can overwrite `pendingDecision` before failing, and the winner
   can overwrite it again. In the single-process mock the final state normally
   matches the winner; it is not a database guarantee. This is the main reason
   for the Block 9 transaction note.
5. **Store file tampering.** `isStoreData` checks only the version and that the
   collections are arrays. Any shape-valid edit is trusted: forged funded
   entries, duplicate idempotency keys, negative amounts, or
   `released + refunded > funded` are loaded as-is. Malformed JSON or a wrong
   shape reseeds the entire store and loses all demo data. There is no file lock
   across processes, so two server instances can overwrite each other’s writes.

### Can money move twice?

- **Same leg:** no. Duplicate events, double-clicks and concurrent same-leg
  calls converge on one ledger entry because the reference, idempotency key and
  synchronous append are shared.
- **Different legs or conflicting decisions:** no full double movement through
  valid API calls. Full release/refund decisions require the entire held
  balance; split legs share fixed references and must match the stored decision;
  the ledger rejects `released + refunded > funded`. A release and a refund can
  race, but only one can satisfy the cumulative cap.
- **Ledger balance:** valid calls cannot create a negative ledger or exceed the
  funded amount for new entries. The remaining risks are crash windows, store
  tampering and multiple processes, not the normal request sequence.

### Stale `pendingDecision` cases

- Handled: different action or amounts are rejected with “decision already in
  progress”; withdrawal is rejected; a matching retry finishes missing legs; a
  leg already recorded is returned as a duplicate and not moved twice.
- Not handled: a crash between ledger append and payment status update; a
  manually edited order or ledger; a changed order status outside the decision
  (the retry returns `INVALID_TRANSITION` and the pending decision stays).
  There is no expiry or reconciliation job for an abandoned decision.

### Hardening required in Block 9/10

- Add database constraints: one open dispute per order, one decision per
  dispute, unique payment reference, unique ledger idempotency key, and one
  funding payment per order.
- Put each money leg, payment update, order save and dispute save in a
  transaction, or use conditional/versioned updates so concurrent requests
  cannot overwrite the winner.
- Validate ledger invariants on load and in the database; do not trust the JSON
  file.
- Reject a failed event for an already-succeeded payment (or model voids and
  refunds explicitly) and restrict simulation routes to the simulated provider.
- Add a reconciliation command/test that finds pending payments, stuck
  `pendingDecision` records and ledger/payment mismatches.

## Leftovers and notes for the next session

- Block 6 is on `block-6-approval-and-release` and Block 7 is complete on
  `block-7-disputes`. Neither branch is pushed. Merge them into `main` only when
  asked.
- The generic `PaymentProvider.refund` is still a deliberate stub; dispute
  refunds go through `refundDispute` with a signed `refund.succeeded` event and
  a valid reviewer decision. Do not expose an arbitrary refund path.
- Disputes are enabled in the UI. Appeals are out of scope; the first reviewer
  decision is final.
- The request-changes limit counts append-only audit entries. Evidence history
  and all ledger entries are append-only.
- Payment release, remaining-balance release and the ledger are implemented.
  Replacing the simulated provider still has the pre-real-provider gaps listed
  above.
- Demo authentication is passwordless and temporary. Every demo-session and
  role check is marked `MOVE TO BACKEND`.
- Order actions are enforced through the demo state machine; approval, change
  requests, delivery, completion and every dispute action are server-enforced.
- `cacheComponents` and `partialPrefetching` are unchanged. Keep `usePathname`
  and `useParams` inside `<Suspense>`.
- Vitest is installed and available through `npm test`.
- The starter `README.md` and unused starter SVGs are still present; the README
  will be replaced in Block 10.
- **Start Block 8 by reading this file.** Block 8 is the seller trust profile,
  track record, public profile and simulated verification badge.
