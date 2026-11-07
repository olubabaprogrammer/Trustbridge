# Payment boundary check-up

- **Date:** 2026-11-07
- **Phase:** 1 (read-only report; no app code changed)
- **Repo state:** `main` at merge commit `07d827d`
- **Current block:** PROGRESS.md says Block 5 (funding and evidence) is complete
  and Block 6 (approval and release) is next (`PROGRESS.md:3`, `:29-32`).
  The working-branch line (`PROGRESS.md:5-6`) and the “not pushed” note
  (`PROGRESS.md:607-609`) are stale after the recent merges.
- **Scope:** Is the simulated payment platform cleanly separated from TrustBridge
  order logic, and what must change before a real escrow provider replaces it?

## Terms used

- **Webhook signature:** a cryptographic proof that an incoming event really came
  from the payment provider. The provider computes a hash (usually HMAC) over the
  raw request body using a shared secret; TrustBridge recomputes it and rejects
  the request if the values differ. Example: `HMAC_SHA256(secret, rawBody)` must
  equal the `X-Signature` header.
- **Ledger:** an append-only record of money movements rather than a single
  status. Instead of “succeeded”, it records “held ₦95,000”, “released ₦35,000”
  and “refunded ₦60,000”, so the current balance is derived from entries.
- **Idempotency key:** a unique ID attached to a request or event so repeating it
  has no additional effect. Example: the same `eventId` delivered twice by a
  provider must be stored/processed only once; this code uses
  `payment.eventId === event.eventId` as a simple form of this.

---

## 1. Isolation

### Finding 1.1 — There is no provider boundary module

- **Rating:** High
- **Files:** `src/app/api/orders/[id]/fund/route.ts:56-74`;
  `src/app/api/payments/events/route.ts:16-96`; `src/server/paymentEvents.ts:15-68`
- **Evidence:** Payment creation is implemented inside an **orders** route
  (`fund/route.ts`), while event parsing and application live in
  `payments/events/route.ts` plus `paymentEvents.ts`. There is no
  `PaymentProvider` interface, adapter, transport client, or `src/server/payments/`
  module. The “platform” is the same in-process store, not an external system.
- **Impact:** A real provider cannot be swapped in by changing one module. At
  minimum the creation route, event route, event processor and client would
  change.

### Finding 1.2 — The simulated checkout is the browser posting provider events

- **Rating:** Critical (also a safety finding, see 4.1)
- **Files:** `src/components/orders/CheckoutView.tsx:57-82`;
  `src/api/payments.ts:28-31`
- **Evidence:** The checkout page constructs its own event ID
  (`evt_${payment.id}_${Date.now()}`), payment reference and amount, then calls
  `submitPaymentEvent`. This is provider-side behaviour running in the buyer’s
  browser. A real provider must own this step and send the event server-to-server.
- **Impact:** The boundary is inverted: TrustBridge is both merchant and
  provider, and the client can trigger money events.

### Finding 1.3 — Order API creates payment records and generates references

- **Rating:** High
- **File:** `src/app/api/orders/[id]/fund/route.ts:56-74`
- **Evidence:** The orders route generates
  `pay_${order.id}_${Date.now()}`, decides `type: "funding"`, copies the order
  amount, sets `status: "pending"` and persists the payment.
- **Impact:** Order routing knows payment reference format and payment lifecycle.
  This belongs behind a payment service/provider port.

### Finding 1.4 — Order state machine knows a funding event

- **Rating:** Medium
- **Files:** `src/domain/orderStateMachine.ts:61`, `:77`, `:407-436`;
  `src/domain/availableEvents.ts:10`;
  `src/lib/orderLabels.ts:41`
- **Evidence:** `fund_order` is an `OrderEventType`, allowed from
  `awaiting_funding`, and produces `payment.funded`; the UI also lists
  “Fund order (simulated)”.
- **Impact:** This is acceptable as a **domain** event, but today the provider
  event (`succeeded`) is translated directly into this order transition by
  `paymentEvents.ts`. There is no domain-outcome layer between provider payloads
  and the state machine. The state machine itself could remain unchanged if the
  boundary preserves the same domain outcomes.

### Finding 1.5 — Payment types and store are shared, not boundary-owned

- **Rating:** Medium
- **Files:** `src/types/index.ts:106-131`; `src/server/store.ts:131-158`
- **Evidence:** `PaymentRecord`, `PaymentEvent`, `PaymentType` and `PaymentStatus`
  live in the global type barrel; payment CRUD lives in the general demo store.
- **Impact:** The payload shape is global and easy to couple to provider details.
  A dedicated payments module should own the provider-neutral records and the
  ledger, even if the store is still shared in Blocks 6–8.

### Finding 1.6 — Payment status is derived from order status in the UI

- **Rating:** Medium
- **File:** `src/components/orders/OrderDetailView.tsx:48-95`, `:530`,
  `:863-913`
- **Evidence:** `paymentStatuses[order.status]` decides the displayed hold/release
  label when no payment record exists. The payment card is driven by both
  `order.status` and `orderPayment`.
- **Impact:** The UI treats order state as money state. A real ledger should be
  the source of truth for held/released/refunded amounts.

### Finding 1.7 — Files outside a payment boundary that know how payments work

- **Rating:** High (aggregate)
- `src/components/orders/CheckoutView.tsx:57-82` — constructs provider events.
- `src/api/payments.ts:22-31` — exposes create-payment and event-submission to
  the browser.
- `src/app/api/orders/[id]/fund/route.ts:56-74` — creates payments and references.
- `src/app/api/payments/events/route.ts:16-96` — webhook payload shape and
  application.
- `src/server/paymentEvents.ts:15-68` — money event → order transition.
- `src/server/store.ts:131-158` — payment persistence.
- `src/types/index.ts:106-131` — payment/event contract.
- `src/domain/orderStateMachine.ts:61`, `:77`, `:407-436` — funding event.
- `src/domain/availableEvents.ts:10` — funding action.
- `src/lib/orderLabels.ts:41` — “Fund order (simulated)”.
- `src/data/auditLogs.ts:156-157`, `:252-253`, `:358-359` — seeded
  `payment.funded` audit entries.
- `src/components/orders/OrderStatusTimeline.tsx:27-30` — “Funded” step.
- Labels only (not logic): `AppHeader`, `AppFooter`, `AppHeaderFallback`,
  `orders/page.tsx`, `home/page.tsx`, `disputes/page.tsx`.

### Finding 1.8 — `simulated: true` is hard-coded into the domain record

- **Rating:** Medium
- **Files:** `src/types/index.ts:129`; `src/app/api/orders/[id]/fund/route.ts:68`
- **Evidence:** `PaymentRecord.simulated` is the literal type `true`, not a
  provider/mode flag.
- **Impact:** The core record cannot represent a real provider without a type
  change.

**Can a real provider replace the simulated one without touching order logic or
the state machine?** No. The state machine could stay if the same domain outcomes
are preserved, but the creation route, event handler, event processor, client
checkout, payment types and possibly store must change. Today there is no
provider port to swap.

---

## 2. Money model

### Finding 2.1 — The payment record is status-only, not a ledger

- **Rating:** High
- **File:** `src/types/index.ts:119-131`
- **Evidence:** `PaymentRecord` has one `amountKobo`, one `status`
  (`pending | succeeded | failed`), `type`, `reference`, one `eventId`, and
  `createdAt`. There are no held, released or refunded amounts, no balance, and
  no transaction entries. `src/server/store.ts:131-158` merely stores/updates the
  record.
- **Impact:** The system cannot answer “how much is still held?” or “how much was
  released/refunded?” from payment data. It derives display state from the order
  status instead.

### Finding 2.2 — The type vocabulary anticipates releases and refunds, but no
code creates them

- **Rating:** High
- **Files:** `src/types/index.ts:106`; `src/domain/orderStateMachine.ts:647-748`
- **Evidence:** `PaymentType = "funding" | "milestone_release" | "refund"` exists,
  but the only creation site is funding
  (`src/app/api/orders/[id]/fund/route.ts:58-70`). `approve_milestone`,
  `mark_delivered`, `confirm_delivery`, `resolve_dispute_release` and
  `resolve_dispute_refund` only change order status/audit; they create no payment
  or release/refund amount.
- **Impact:** Block 6/7 cannot record money movements with the current model.

### Finding 2.3 — Amounts are integer kobo (good)

- **Rating:** Low (positive finding)
- **Files:** `src/types/index.ts:124`; `src/app/api/orders/[id]/fund/route.ts:63`;
  `PROGRESS.md:356-357`
- **Evidence:** `amountKobo: number`; funding copies
  `order.totalAmountKobo`; PROGRESS states integer kobo with `NGN`.
- **Impact:** No decimal-money risk found. Currency is stored per payment.

### Finding 2.4 — Multiple payments are possible, but only funding attempts

- **Rating:** Medium
- **Files:** `src/server/store.ts:131`; `src/app/api/orders/[id]/fund/route.ts:49-54`;
  `src/server/paymentEvents.ts:53-54`
- **Evidence:** The store holds a `payments` array, and failed events leave the
  order `awaiting_funding`, so the buyer can create more than one pending/failed
  funding payment for the same order.
- **Impact:** Partial support for multiple records, but no release/refund records,
  no per-milestone allocation, and no constraint preventing duplicate active
  funding payments.

### Finding 2.5 — No partial release/refund capability

- **Rating:** High
- **Files:** `src/types/index.ts:106`, `:122`; `src/domain/orderStateMachine.ts:647-748`
- **Evidence:** `milestoneId` is nullable and `milestone_release`/`refund` types
  exist, but there is no amount-to-release/refund operation, no endpoint, no
  ledger entry, and no test. The state machine only sets `approved` or
  `cancelled`.
- **Impact:** Block 6/7 will require a real allocation and ledger model.

---

## 3. The contract as it exists today

**Reality check:** TrustBridge does not currently call an external payment
platform. “Create payment” writes a record to the local demo store, and the
checkout page simulates the provider by posting an event to TrustBridge. The
contract below is therefore an internal HTTP contract, not an external provider
API.

### Requests TrustBridge sends

| Operation | Exists? | Evidence | What is missing |
| --- | --- | --- | --- |
| Create funding payment | Yes | `POST /api/orders/[id]/fund` (`src/app/api/orders/[id]/fund/route.ts:12-74`); returns `PaymentRecord` | Idempotency key, provider payment ID, hosted checkout URL, provider acknowledgement |
| Read payments | Yes | `GET /api/payments(?orderId=)` and `GET /api/payments/[id]` (`src/app/api/payments/route.ts`, `[id]/route.ts`) | Pagination/reconciliation; read routes are internal only |
| Release funds | **Missing** | No route or client function exists; `PaymentType` includes `milestone_release` (`src/types/index.ts:106`) but nothing creates it | Endpoint, amount, milestone/order reference, idempotency key, provider call, event type |
| Refund | **Missing** | No route or client function exists; `PaymentType` includes `refund` but nothing creates it | Endpoint, amount, reason, idempotency key, provider call, event type |
| Query provider status | **Missing** | No provider client/transport exists | Reconciliation endpoint and retry policy |

### Events TrustBridge receives

| Field | Exists? | Evidence | Gap |
| --- | --- | --- | --- |
| `eventId` | Yes | `src/types/index.ts:113`; events route `:38-43` | No separate idempotency-key store; only last event id per payment |
| `paymentReference` | Yes | `src/types/index.ts:114`; events route `:50` | Reference is predictable: `pay_${order.id}_${Date.now()}` (`fund/route.ts:57`) |
| `status` | Yes | `src/types/index.ts:110`; events route `:41` | Only `succeeded | failed`; no event type such as release/refund |
| `amountKobo` | Yes | `src/types/index.ts:116`; events route `:42` | No currency check; no released/refunded amount semantics |
| Event type / operation | **Missing** | `PaymentEvent` has no `type` (`src/types/index.ts:112-117`) | Cannot distinguish funding, release or refund |
| Timestamp | **Missing** | `PaymentEvent` has no timestamp | No ordering or replay window |
| Signature | **Missing** | No signature field or verification in `src/` | A real provider cannot be trusted (see 4.1) |
| `orderId` / `milestoneId` context | **Missing** | Event only carries `paymentReference`; route looks up the payment | Harder to reconcile, especially for release/refund |
| Currency | **Missing** | Not in `PaymentEvent` | Cannot reject cross-currency events |
| Event response | Yes | `src/api/payments.ts:4-8`; events route `:70-95` | No event receipt/id for provider retry |

---

## 4. Safety

### Finding 4.1 — Webhook events can be forged by any client

- **Rating:** Critical
- **Files:** `src/app/api/payments/events/route.ts:16-48`;
  `src/components/orders/CheckoutView.tsx:57-82`; `src/api/payments.ts:28-31`
- **Evidence:** The event route has no demo-session check, no signature check, no
  shared secret and no origin check. It accepts any valid JSON with a known
  reference, any `eventId`, `status: "succeeded"` and the matching amount. The
  browser itself posts these events from the checkout page. Payment references
  are predictable from the order ID plus a timestamp (`fund/route.ts:57`), and
  the amount is visible in the checkout UI.
- **Impact:** Anyone who can reach the app can fund an order without paying, or
  mark a payment failed. This is the highest-priority boundary defect. There is
  **no** webhook signature or shared-secret equivalent today. A production
  provider must never expose this route unauthenticated.

### Finding 4.2 — The event handler does verify reference and amount

- **Rating:** Low (positive finding)
- **Files:** `src/server/paymentEvents.ts:20-26`, `:45-51`;
  `src/app/api/payments/events/route.ts:50-66`
- **Evidence:** Unknown reference → `PAYMENT_NOT_FOUND` → `404`; amount mismatch →
  `PAYMENT_AMOUNT_MISMATCH` → `400`.
- **Impact:** Basic integrity checks exist, but they are not a substitute for
  authenticity.

### Finding 4.3 — Duplicate handling is partial

- **Rating:** Medium
- **Files:** `src/server/paymentEvents.ts:28-35`; `src/app/api/payments/events/route.ts:74-81`
- **Evidence:** Duplicate detection compares `payment.eventId` with the incoming
  `eventId`. It only remembers the **last** event id per payment, is not atomic
  across concurrent requests, and is not a dedicated idempotency-key record.
- **Impact:** Same-event retries are ignored in the normal single-process demo,
  but a second event with a new id can still change the payment (for example a
  late `failed` after a `succeeded`, see 4.5). Multi-process/concurrent
  behaviour is **not verified**.

### Finding 4.4 — No event timestamp, type or replay window

- **Rating:** High
- **Files:** `src/types/index.ts:112-117`; `src/app/api/payments/events/route.ts:28-48`
- **Evidence:** The event payload contains only `eventId`, `paymentReference`,
  `status` and `amountKobo`.
- **Impact:** Out-of-order or replayed events cannot be rejected reliably, and
  release/refund events have no way to describe what they are.

### Finding 4.5 — A late `failed` event can mark a funded payment failed

- **Rating:** Medium
- **Files:** `src/server/paymentEvents.ts:53-54`;
  `src/app/api/payments/events/route.ts:76-84`
- **Evidence:** For any non-duplicate event, a `failed` status returns
  `result: "failed"` and the route writes `payment.status = "failed"` even if the
  order is already `in_progress`. The order is not rolled back, so order and
  payment status can disagree.
- **Impact:** Data integrity is attacker-controllable today because the event
  route is unauthenticated.

### Finding 4.6 — `ORDER_NOT_FOUND` maps to 400 instead of 404

- **Rating:** Low
- **Files:** `src/server/paymentEvents.ts:37-42`;
  `src/app/api/payments/events/route.ts:7-14`, `:63-67`
- **Evidence:** `statusByErrorCode` has `PAYMENT_NOT_FOUND` but not
  `ORDER_NOT_FOUND`, so a payment whose order is missing falls through to `400`.
- **Impact:** Minor contract inconsistency.

### Finding 4.7 — No shared secret or signature equivalent

- **Rating:** Critical
- **Files:** entire `src/` tree; specifically
  `src/app/api/payments/events/route.ts:4-5`
- **Evidence:** The only “webhook” reference is the comment on line 5. Searches
  for `signature`, `secret`, `HMAC` and `verify` found no implementation or env
  configuration.
- **Impact:** There is no way to distinguish a real provider event from a forged
  one. **Not verified:** production env/secrets (none are present in this repo).

---

## 5. What Blocks 6 and 7 will need

### Block 6 — approval and release

- A per-milestone **allocation/ledger**: how much of the funded amount belongs to
  each milestone, how much is held, released, or still pending.
- A release **request** to the provider (payment ID, milestone/order, amount,
  idempotency key) and a signed `release.succeeded` / `release.failed` event.
- Handling partial releases after milestone approval and a final release on
  delivery confirmation.
- Idempotent duplicate/replay handling for release events.
- A provider-neutral domain outcome that the state machine can consume without
  importing provider payloads.
- Reconciliation: what happens if the release request succeeds but the webhook
  is delayed or lost.

### Block 7 — disputes and refunds

- Refund records and ledger entries for full, partial, milestone and split
  outcomes (`DisputeStatus` includes `resolved_split`, but no split money logic
  exists).
- A refund **request** and signed `refund.succeeded` / `refund.failed` events.
- `PaymentType: "refund"` is only a type today; there is no creation path
  (`src/types/index.ts:106`).
- Audit support for refunds: `AuditAction` has `funds.released` but no
  `payment.refunded` (`src/types/index.ts:180`).
- Dispute state currently only changes order status
  (`src/domain/orderStateMachine.ts:647-748`); it does not touch money.
- Provider reconciliation and retry rules for partial refunds.

---

## 6. Proposed payment contract for PROGRESS.md

```md
## Payment boundary contract

From Block 6 onward, all payment logic goes through the payment boundary.
Order logic never knows how money is held.

- All provider code lives in `src/server/payments/` behind a `PaymentProvider`
  port. The simulated adapter is the only implementation until the escrow
  project replaces it.
- TrustBridge sends provider-neutral requests:
  - `createFundingPayment({ orderId, buyerId, amountKobo, currency, idempotencyKey })`
    → `{ providerPaymentId, reference, status, checkoutUrl? }`
  - `releaseFunds({ paymentId, orderId, milestoneId?, amountKobo, idempotencyKey })`
    → `{ providerReleaseId, status }`
  - `refund({ paymentId, orderId, milestoneId?, amountKobo, reason, idempotencyKey })`
    → `{ providerRefundId, status }`
- The provider sends signed events:
  - `eventId`, `type` (`funding.succeeded|failed`, `release.succeeded|failed`,
    `refund.succeeded|failed`), `reference`/`providerPaymentId`, `orderId`,
    `milestoneId?`, `amountKobo`, `currency`, `occurredAt`, `signature`.
- The boundary verifies the webhook signature over the raw body, rejects unknown
  payments/references/types/amounts/currencies, deduplicates by `eventId`, and
  records every money movement in a ledger. Amounts stay integer kobo.
- Order transitions receive only domain outcomes (funding confirmed, funds
  released, refund completed). The UI reads the ledger, not `order.status`.
```

### Smallest refactor, ordered by priority

1. **Critical — close the forgery hole.** Add webhook authentication/signature
   (even for the simulator), remove `submitPaymentEvent` from the browser client,
   and make event simulation a server-only/dev-only tool. This is the minimum
   safe boundary.
2. **High — create the boundary module.** Add `src/server/payments/` with a
   `PaymentProvider` interface and `SimulatedPaymentProvider`; move payment
   creation out of `orders/[id]/fund/route.ts` and event parsing/application out
   of `payments/events/route.ts`/`paymentEvents.ts`. Keep HTTP routes thin.
3. **High — add a ledger and idempotency keys.** Replace status-only state with
   append-only money entries or explicit held/released/refunded fields, plus a
   dedicated `idempotencyKey`/event receipt. Keep all amounts integer kobo.
4. **Medium — make order logic consume domain outcomes.** Move provider-event →
   order-transition mapping into the boundary; make the UI read payment records
   instead of deriving money state from `order.status`.
5. **Low — clean the shared surface.** Move payment types into the boundary,
   remove `simulated: true`, add timestamps/currency to events, add
   `payment.refunded` audit support, and fix the `ORDER_NOT_FOUND` status map.

## Not verified

- Real provider API, signature algorithm, secret rotation and production
  environment: no provider or secret exists in the repo.
- Multi-process/concurrent duplicate handling: the demo store is in-memory, and
  no database transaction/locking exists yet.
- Provider retry/backoff, reconciliation and webhook replay windows: not
  implemented.
- TLS/origin enforcement for the event endpoint: not implemented.
```
