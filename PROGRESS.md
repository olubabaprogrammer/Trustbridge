# TrustBridge — Progress

**Current block:** Block 2 complete → next is **Block 3: Demo accounts and
roles**.
**Last updated:** 2026-11-06
**Working branch:** `main` (Block 2 merged with `--no-ff` as `f8375dc`; not
pushed)

## Project summary

TrustBridge is a portfolio project: a verified commerce and protected-payment
platform for small fashion businesses. It covers seller verification,
milestone-based payments, evidence submission, delivery confirmation, disputes
and seller track record.

**All payments are simulated. No real money moves and no real escrow or fund
protection is implied.** The UI must always show a clear "Simulated payment, no
real money" label. One category for now: fashion orders.

## Roadmap

- [x] **Block 1 — Foundation:** Tailwind, folder structure, core types, fashion
      mock data, API layer, layout shell.
- [x] **Block 2 — Order state machine and audit log:** pure TypeScript state
      transitions, guards and audit entries, with Vitest tests.
- [ ] **Block 3 — Demo accounts and roles:** buyer, seller and reviewer demo
      accounts, role-based layout, order list and detail pages.
- [ ] **Block 4 — Order agreement:** seller creates an order agreement with
      milestones; buyer accepts it.
- [ ] **Block 5 — Funding and evidence:** simulated funding, status timeline,
      milestone evidence submission.
- [ ] **Block 6 — Approval and release:** milestone approval, delivery
      confirmation, simulated release of funds.
- [ ] **Block 7 — Disputes:** disputes and independent reviewer decisions.
- [ ] **Block 8 — Trust profile:** seller track record, public trust profile,
      simulated verification badge.
- [ ] **Block 9 — Database:** Prisma and SQLite replace the mock data.
- [ ] **Block 10 — Production hardening:** real auth, server-side role and state
      enforcement, idempotent payment events, validation, README, final
      walkthrough.

Design polish happens after Block 10. Styling stays intentionally simple but
responsive for now.

## Block 1 checklist

- [x] Inspect the existing Next.js project, installed packages, git state and
      Next 16 docs.
- [x] Initialise git with an untouched-starter commit on `main`, verify
      `.gitignore` covers `node_modules`, `.next` and `.env*`, then branch to
      `block-1-foundation`.
- [x] Install and configure Tailwind CSS v4 (`tailwindcss` +
      `@tailwindcss/postcss`, `postcss.config.mjs`, `@import "tailwindcss"`).
- [x] Create `src/app`, `src/components/ui`, `src/components/layout`, `src/lib`,
      `src/types`, `src/api`, `src/data`, `src/domain`.
- [x] Define core types in `src/types/index.ts`.
- [x] Add 5 mock fashion orders in different states, plus 2 sellers, 2 buyers,
      1 reviewer and 2 businesses.
- [x] Add `src/api` client functions and GET route handlers for orders and users.
- [x] Add reusable UI components, responsive header/footer, placeholder home and
      an orders page that loads through the API layer.
- [x] Add this `PROGRESS.md`.
- [x] Verify with `npm run lint`, `npx tsc --noEmit`, `npm run build`, and live
      requests to `/`, `/orders`, `/api/orders`, `/api/users`.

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
  `partialPrefetching` (currently `/api/orders` and `/api/users` are prerendered
  static routes). **Ask the user before changing the config flags.**

## Tech stack and decisions

- **Framework:** Next.js 16.4.5, App Router, React 19.3, TypeScript 5.9 with
  `strict: true`, npm. No new app scaffold.
- **Styling:** Tailwind CSS 4.3.5. Tailwind v4 is configured in CSS; there is no
  `tailwind.config.js`. Design tokens (colors, fonts) live in
  `src/app/globals.css` under `@theme`. Use the components in
  `src/components/ui/` for common elements instead of repeating raw classes.
- **No UI libraries** and no extra state libraries. Use `useState`,
  `useReducer` and Context only.
- **Backend:** Next.js route handlers in `src/app/api/`. They return mock data
  from `src/data/` for Blocks 1–8. No database until Block 9 (then Prisma +
  SQLite).
- **Data flow:** page/component → `src/api/*` client function → route handler in
  `src/app/api/*` → `src/data/*`. Components must never import mock data
  directly.
- **API client scope:** the API layer uses relative URLs and is intended for
  client components. It sets `cache: "no-store"` for future mutations.
- **Money:** integer amounts in kobo (`amountKobo`, `totalAmountKobo`) with
  currency `NGN`. Use `formatCurrency` in `src/lib/format.ts` for display.
- **Dates:** ISO 8601 strings in data and types; use `formatDate` for display.
- **IDs:** readable string IDs with prefixes (`usr_`, `biz_`, `ord_`, `agr_`,
  `ms_`, etc.).
- **Order statuses:** `draft`, `awaiting_acceptance`, `awaiting_funding`,
  `in_progress`, `awaiting_delivery`, `completed`, `disputed`, `cancelled`.
  Milestone statuses: `pending`, `in_progress`, `submitted`, `approved`,
  `disputed`.
- **Domain state machine:** `src/domain/orderStateMachine.ts` exports the pure
  `transition()` function. Event and state types are string unions, not enums.
  `now` is injected; audit IDs are deterministic.
- **Audit log:** `src/domain/auditLog.ts` exports `appendAuditEntry()`, which
  copies the order and appends to a copied array. `Order.auditLog` is optional;
  `AuditLogEntry` now carries `actorRole` and `event`.
- **Testing:** Vitest 4.1.12 with the Node environment (`vitest.config.mts`).
  `npm test` runs `vitest run`. Tests live in `src/domain/__tests__/`. Vitest 5
  was not used because it requires a newer `@types/node` than this project has.
- **Server/client split:** root layout and route handlers are server components
  by default. The header, home page and orders page are client components
  because they use browser hooks/fetch. A future session should keep explaining
  each `"use client"` choice.
- **Browser rules:** the state machine exists but is not called from the UI or
  API yet. When it is, mark rules that must move to the backend with
  `// MOVE TO BACKEND`.
- **Next config watch item:** `cacheComponents` and `partialPrefetching` are
  enabled and were intentionally left unchanged. Consequence: `GET /api/orders`
  and `GET /api/users` are currently prerendered as static routes at build time.
  This is fine for read-only mock data. Before Blocks 4–7 mutate mock data,
  revisit this (likely make the routes dynamic or add a server-side store) and
  **ask the user before changing the config flags**.
- **Persistence:** none yet. Refreshing resets everything once mutations exist.

## Mock data

- Businesses: Amara Threads (Lagos, womenswear) and Tunde Studio (Abuja,
  bespoke menswear). Category `fashion` only.
- Users: sellers Amara Okafor and Tunde Balogun; buyers Chiamaka Eze and David
  Adeyemi; reviewer Kemi Lawal.
- Orders:
  1. `TB-2026-1001` — awaiting buyer acceptance.
  2. `TB-2026-1002` — awaiting simulated funding.
  3. `TB-2026-1003` — in progress; one milestone approved, one submitted.
  4. `TB-2026-1004` — awaiting delivery confirmation; all milestones approved.
  5. `TB-2026-1005` — disputed; second milestone disputed.

## Project structure

```text
src/
  app/                 Next.js App Router pages and route handlers
    api/orders/        GET /api/orders
    api/users/         GET /api/users
    orders/            Orders list page
  api/                 Client-side API layer (components call this)
  components/
    layout/            AppHeader, AppFooter
    ui/                Button, Card, Badge, Input, Select, Textarea,
                       PageContainer, shared field styles
  data/                Mock users, businesses and orders
  domain/              orderStateMachine.ts, auditLog.ts, __tests__/
  lib/                 cn(), formatCurrency(), formatDate()
  types/               Core domain types
```

## How to run

```bash
npm install
npm run dev
```

Open http://localhost:3000. Useful demo routes:

- `/` — placeholder home page.
- `/orders` — mock orders loaded through the API layer.
- `/api/orders` — JSON list of orders.
- `/api/users` — JSON list of users.

Checks:

```bash
npm run lint
npm test
npx tsc --noEmit
npm run build
```

## Verification recorded for Block 1

- `npm run lint` — passes.
- `npx tsc --noEmit` — passes.
- `npm run build` — passes; routes `/`, `/orders`, `/api/orders`, `/api/users`
  build successfully.
- Production server smoke test: all four routes return HTTP 200; `/api/orders`
  returns 5 records and `/api/users` returns 5 records; the simulated-payment
  label is present on the home page.

## Verification recorded for Block 2

- `npm test` — 2 test files, 49 tests pass.
- `npx tsc --noEmit` — passes.
- `npm run lint` — passes.
- `npm run build` — passes; existing routes unchanged.
- `block-1-foundation` merged into `main` with `--no-ff`; merge commit
  `4505cd3`. `block-2-state-machine` branched from `main`.
- `block-2-state-machine` merged into `main` with `--no-ff`; merge commit
  `f8375dc`.

## Leftovers and notes for the next session

- Nothing from Block 2 is unfinished.
- `block-2-state-machine` is merged into `main` with `--no-ff` (commit
  `f8375dc`). Start Block 3 from `main`, or ask the user which base to use.
- Nothing has been pushed to a remote.
- Vitest is installed and available through `npm test`.
- The state machine and audit log are not wired to the UI or API yet. Block 3
  adds demo accounts, roles and the order list/detail pages.
- The starter `README.md` and unused starter SVGs are still present; the README
  will be replaced in Block 10.
- Start Block 3 by reading this file.
