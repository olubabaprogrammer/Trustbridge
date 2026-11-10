# Block 8 — Seller trust profile

> Moved from `PROGRESS.md` to keep the root file readable. See [PROGRESS.md](../../PROGRESS.md) for the roadmap and standing rules.

## Block 8 Gate 8a — Seller trust events

Gate 8a stopped before the public trust profile. Gate 8b added the public
directory and profile, private track-record views, proof and break-it coverage.
Block 8 is complete; rate limiting remains a Block 10 item.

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
- Gate 8b proof at completion: `npm test` passes 45 files / 449 tests;
  `npx tsc --noEmit`, `npm run lint` and `npm run build` pass.

## Block 8 Gate 8b — public and private trust profile

### Public API

- `GET /api/sellers` returns the directory of all three businesses, no session
  required.
- `GET /api/sellers/[businessId]/profile` returns one profile, keyed by
  `biz_...`, no session required.
- Responses are mapped field by field from explicit allowlists, never by
  spreading a business, user, verification, event or statistics object.
- Public fields: business id, name, category, location, member since and its
  month-year label, simulated verification checks with dates and explanations,
  statistics with sample size and period, on-time/completed/dispute summaries,
  largest-order band, labelled all-time total, small-sample message and
  explanatory text.
- Unknown business returns `404 BUSINESS_NOT_FOUND` with an action and fix.
- A user id used as the profile key returns `404`.

### Public privacy rule

Public responses must not contain user ids, owner personal names, emails, buyer
ids or names, order ids or titles, per-order amounts, dispute text, evidence,
reviewer explanations, audit logs or milestones. The privacy test walks the
whole JSON recursively and checks keys, strings and numbers.

### Public pages

- `/sellers` is the directory. It shows each business, verification summary,
  completed/on-time summaries and the small-sample message.
- `/sellers/[businessId]` shows the profile, verification checks, statistics,
  sample size and period, small-sample message, account age and the explanation
  of what the figures do and do not prove.
- Both pages need no session. They render while the header session check is
  slow, pending or failed. The profile route uses `<Suspense>` for route params.

### Member since and small sample

- Member since renders as `Member since {Month Year}` and is labelled
  "Account age, not a performance measure."
- Below three completions: `New seller, {n} completed orders so far`, with
  singular `New seller, 1 completed order so far`.
- Zero: `New seller, no completed orders yet`.
- The approved on-time sentences remain unchanged.

### Private API and pages

- `GET /api/seller/track-record` requires a session. A seller reads their own
  record; a reviewer must pass `?sellerId=usr_...`.
- Anonymous gets `401`, buyer gets `403`, a seller asking for another seller
  gets `403`, a reviewer without a seller id gets `400`, unknown seller gets
  `404`.
- Each event includes the order reference/title, order value, event and
  recorded dates, `countedInPublicStats`, `countsToward` and a plain-language
  reason.
- `/seller/track-record` is the seller's private "My track record" page.
- `/reviewer/sellers/[sellerId]/track-record` is the reviewer view.
- The buyer sees a public-profile link on the order page. The seller sees
  track-record and public-profile links on the order page and orders dashboard.
  Reviewers see a seller track-record link on the order page.

### Proof and break-it tests

- `sellerTrustProfileCompletion.test.ts`:
  - `shows an on-time completion on the public profile and private view`
  - `shows a late completion as late, not on time`
  - `shows the small-sample message for a new seller`
  - `counts the same completion only once`
- `sellerTrustProfileDisputes.test.ts`:
  - `shows a buyer-upheld dispute in the public count and private view`
  - `changes nothing public when a dispute is withdrawn`
- `sellerTrustProfileOutcomes.test.ts`:
  - `shows seller-upheld and split only in resolved disputes`
  - `reports what happens when shape-valid store events are tampered`
- `sellerPublicApi.test.ts` covers the directory, anonymous access, privacy,
  cold start, unverified checks, derivation equality, unknown business and a
  user id used as the key.
- `sellerTrackRecordApi.test.ts` covers anonymous `401`, buyer `403`, another
  seller `403`, reviewer access, missing seller id and unknown seller.
- `publicSellerViews.test.tsx` covers slow/pending session, failed session,
  exact member-since and small-sample sentences, simulated labels, error
  wording and the directory.
- `trackRecordView.test.tsx` covers the private order amount, reason and
  reviewer request.
- `OrderDetailView.test.tsx` covers the buyer public-profile link.
- `ordersPage.test.tsx` covers the seller dashboard links.
- `homePage.test.tsx` covers current home links and the absence of stale
  foundation/coming-in-Block text.

### MOVE TO BACKEND

- Keep the public allowlist when the database replaces the mock store; never
  serialize a full business, seller, event or verification row.
- Rate-limit the public seller directory and profile routes in Block 10.
- Keep private track-record authorization server-side; replace the demo session
  with real auth in Block 10.
- Make trust-event writes transactional with the order or dispute outcome in
  Block 9.
- Real verification is still out of scope; the simulated label must stay.
- Tiers and order limits remain a later product decision. Appeals and seller
  responses to reviews remain out of scope.

### Verification recorded for Block 8 Gate 8b

- `npm test` — 45 test files, 449 tests pass.
- `npx tsc --noEmit` — passes.
- `npm run lint` — passes.
- `npm run build` — passes. `/sellers`, `/seller/track-record` and the new API
  routes build; `/sellers/[businessId]` and the reviewer track-record page are
  partial prerenders with Suspense around route params.
- No browser visual/responsive test is installed; responsive layout is
  implemented with Tailwind breakpoints. Adding Playwright would require a new
  dev dependency and is deferred under the no-new-packages rule.
