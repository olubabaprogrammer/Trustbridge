# Block 2 — Order state machine and audit log

> Moved from `PROGRESS.md` to keep the root file readable. See [PROGRESS.md](../../PROGRESS.md) for the roadmap and standing rules.

## Block 2 checklist

- [x] Approve the state, event, role and guard design; merge
      `block-1-foundation` into `main` with `--no-ff`; create
      `block-2-state-machine` from `main`.
- [x] Add `OrderEventType` and `OrderEvent` as string unions in
      `src/types/index.ts`.
- [x] Add the pure `transition(order, event, actor, now)` function with
      transition, role, party and guard checks.
- [x] Add typed audit entries with actor role and event, plus the immutable
      `appendAuditEntry` helper.
- [x] Add Vitest, the `npm test` script and tests for legal/illegal transitions,
      roles, guards, immutability and audit entries.
- [x] Verify with `npm test`, `npx tsc --noEmit`, `npm run lint` and
      `npm run build`.

## Block 2 — Order state machine and audit log

The rulebook lives in `src/domain/` and contains no React or Next.js code, so the
server can reuse it unchanged later.

### Final order states

`draft`, `awaiting_acceptance`, `awaiting_funding`, `in_progress`,
`awaiting_delivery`, `disputed`, `completed`, `cancelled`.

There is no separate `funded`, `milestone_submitted` or `delivered` order state:

- simulated funding moves the order straight to `in_progress`;
- milestone submission is tracked by the milestone's `submitted` status;
- `awaiting_delivery` means the seller has marked it delivered and the buyer
  must confirm.

Milestone statuses remain `pending`, `in_progress`, `submitted`, `approved` and
`disputed`.

### Events, roles and transitions

"Party" means the actor ID must match the order's buyer or seller ID.

| From | Event | To | Who | Main guards |
| --- | --- | --- | --- | --- |
| `draft` | `send_agreement` | `awaiting_acceptance` | Seller (party) | Agreement exists; at least one milestone; amounts positive; milestone total equals order total; all milestones pending. |
| `awaiting_acceptance` | `accept_agreement` | `awaiting_funding` | Buyer (party) | Agreement exists and is not already accepted; milestone total is valid. |
| `awaiting_funding` | `fund_order` | `in_progress` | Buyer (party) | Agreement is accepted. Simulated funding only. |
| `in_progress` | `start_milestone` | `in_progress` | Seller (party) | Milestone exists and is pending; milestone becomes `in_progress`. |
| `in_progress` | `submit_milestone` | `in_progress` | Seller (party) | Milestone exists and is pending or in progress; becomes `submitted` with `submittedAt = now`. |
| `in_progress` | `approve_milestone` | `in_progress` | Buyer (party) | Milestone exists and is submitted; becomes `approved` with `approvedAt = now`. |
| `in_progress` | `mark_delivered` | `awaiting_delivery` | Seller (party) | At least one milestone; every milestone approved. |
| `awaiting_delivery` | `confirm_delivery` | `completed` | Buyer (party) | Every milestone approved. |
| `in_progress` or `awaiting_delivery` | `open_dispute` | `disputed` | Buyer (party) | With `milestoneId`: milestone exists and is submitted, then becomes `disputed`. Without it: whole-order dispute. |
| `disputed` | `resolve_dispute_release` | `completed` if all milestones end approved, otherwise `in_progress` | Reviewer | With `milestoneId`: milestone exists and is disputed, then becomes approved. Without it: all milestones must already be approved. |
| `disputed` | `resolve_dispute_refund` | `cancelled` | Reviewer | With `milestoneId`: milestone exists and is disputed. |
| `draft`, `awaiting_acceptance` or `awaiting_funding` | `cancel_order` | `cancelled` | Buyer or seller (party) | Pre-funded states only (implied by the from-state). |

### Errors and audit entries

- Rejections use `INVALID_TRANSITION`, `NOT_ALLOWED_FOR_ROLE`,
  `ACTOR_NOT_PARTY` or `GUARD_FAILED`; guard failures also carry a specific
  guard name such as `MILESTONE_TOTAL_MISMATCH` or `MILESTONES_NOT_APPROVED`.
- A successful transition returns `{ ok: true, order, auditEntry }`; the returned
  order is a copy with the entry appended through `appendAuditEntry`.
- Audit entries record: order, actor ID, actor role, action, event, description,
  milestone (if any), from/to status and `createdAt`.
- Audit entry IDs are deterministic. The transition function never reads the
  clock or random values; `now` is passed in.
- Failed transitions return an error and do not add an audit entry or change the
  order.

### MOVE TO BACKEND

- The domain module is pure and reusable, but **every transition must be re-run
  on the server** before a change is persisted. A client result is not
  authoritative.
- `actor.id` and `actor.role` must come from the authenticated session, never
  from request bodies or browser state.
- The audit log must be **append-only and persisted server-side**; entries must
  never be edited or deleted.
- Re-run all guards and ownership checks server-side when Blocks 4–7 add
  agreement, funding, evidence, approval, delivery and dispute actions.
- Simulated funding, release and refund events must be created server-side and
  made idempotent. No real money moves.
- Pass the server clock as `now` in production; the pure function stays
  clock-free for testability.
- Before Blocks 4–7 mutate mock data, revisit `cacheComponents` and
  `partialPrefetching` (`/api/users` is still static; Block 3 made the order
  routes dynamic). **Ask the user before changing the config flags.**

## Verification recorded for Block 2

- `npm test` — 2 test files, 49 tests pass.
- `npx tsc --noEmit` — passes.
- `npm run lint` — passes.
- `npm run build` — passes; existing routes unchanged.
- `block-1-foundation` merged into `main` with `--no-ff`; merge commit
  `4505cd3`. `block-2-state-machine` branched from `main`.
- `block-2-state-machine` merged into `main` with `--no-ff`; merge commit
  `f8375dc`.
