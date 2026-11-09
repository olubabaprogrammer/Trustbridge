# Block 8 — Seller trust profile

> Moved from `PROGRESS.md` to keep the root file readable. See [PROGRESS.md](../../PROGRESS.md) for the roadmap and standing rules.

## Block 8 Gate 8a — Seller trust events

Gate 8a stops before the public trust profile. No public route or UI was added
in Gate 8a. Gate 8b (public profile by business, verification badge
presentation and rate limiting) follows after the confirmation fixes below.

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

## Gate 8a confirmation fixes

- Fix 1 (`5357a5d`) replaced the on-time copy with the approved sentences:
  - 3 or more:
    `On time for {onTime} of {n} completed orders in the last 12 months ({pct}%)`
  - 1 or 2:
    `On-time delivery: {onTime} of {n} completed orders so far — too few to show a rate.`
    with singular `1 completed order`
  - 0: `No completed orders yet, so there is no on-time rate.`
- The exact-sentence test is
  `sellerTrustStats.test.ts` → `matches the approved on-time sentences exactly`.
- Fix 2 split the old 1195-line `PROGRESS.md` into this block file, the other
  block files, and the docs under `docs/`. No information was deleted.
- Current proof before Gate 8b: `npm test` passes 38 files / 409 tests;
  `npx tsc --noEmit`, `npm run lint` and `npm run build` pass.
