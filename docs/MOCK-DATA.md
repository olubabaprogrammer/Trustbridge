# Mock data

> Moved from `PROGRESS.md` to keep the root file readable. See [PROGRESS.md](../../PROGRESS.md) for the roadmap and standing rules.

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
