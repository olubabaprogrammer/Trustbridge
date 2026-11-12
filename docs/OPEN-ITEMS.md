# Open items and handoff notes

> Moved from `PROGRESS.md` to keep the root file readable. See [PROGRESS.md](../../PROGRESS.md) for the roadmap and standing rules.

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
- **Retained for the Block 10 real provider:** the pending-decision withdrawal
  guard in `disputeWithdrawPending.test.ts` and the `allowPartial` stored-leg
  guard in `disputeAllowPartialGuard.test.ts` stay in place. A real provider may
  leave an attempt pending while an external payment finishes; withdrawal must
  remain blocked, and a partial leg must still match the attempt's own amount,
  reference and idempotency key.
- **Block 9 known limitations:** load-time ledger validation, a stuck-decision
  resolver, a true multi-process concurrency test, extended direct-tamper
  coverage and startup reconcile were deliberately skipped for this portfolio
  build. Each is listed with its production requirement in `PROGRESS.md`.
