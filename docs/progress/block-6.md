# Block 6 — Approval, release and the payment boundary

> Moved from `PROGRESS.md` to keep the root file readable. See [PROGRESS.md](../../PROGRESS.md) for the roadmap and standing rules.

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
