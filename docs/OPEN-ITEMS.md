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
- Demo login is passwordless by design, but it creates a hashed session for a
  demo account. Real login accepts only real-realm accounts with a password.
- Order actions are enforced through the demo state machine; approval, change
  requests, delivery, completion and every dispute action are server-enforced.
- `cacheComponents` and `partialPrefetching` are unchanged. Keep `usePathname`
  and `useParams` inside `<Suspense>`.
- Vitest is installed and available through `npm test`.
- The README and deployment notes are current; unused starter SVGs may still be
  present.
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
