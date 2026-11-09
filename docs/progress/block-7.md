# Block 7 — Disputes

> Moved from `PROGRESS.md` to keep the root file readable. See [PROGRESS.md](../../PROGRESS.md) for the roadmap and standing rules.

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
