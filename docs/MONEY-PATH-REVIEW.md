# Money-path review

> Moved from `PROGRESS.md` to keep the root file readable. See [PROGRESS.md](../../PROGRESS.md) for the roadmap and standing rules.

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
