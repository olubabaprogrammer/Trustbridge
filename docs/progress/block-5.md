# Block 5 — Funding and evidence

> Moved from `PROGRESS.md` to keep the root file readable. See [PROGRESS.md](../../PROGRESS.md) for the roadmap and standing rules.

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

## Verification recorded for Block 5

- `npm run build` — passes; new routes `/api/orders/[id]/fund`,
  `/api/payments/events` and `/api/orders/[id]/evidence` exist.
- `npm run lint` — passes.
- `npm test` — 109 tests pass (6 files; new payment-event and store suites).
- `npx tsc --noEmit` — passes.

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
