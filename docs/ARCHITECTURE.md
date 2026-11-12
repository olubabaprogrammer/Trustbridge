# Architecture and technical decisions

> Moved from `PROGRESS.md` to keep the root file readable. See [PROGRESS.md](../../PROGRESS.md) for the roadmap and standing rules.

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
  `src/app/api/*` → `src/server/*` store (`src/server/store.ts`). Components must
  never import mock data directly.
- **API client scope:** the API layer uses relative URLs and is intended for
  client components. It sets `cache: "no-store"` for future mutations.
- **API errors:** `src/api/client.ts` exports `ApiError` with `status`,
  `fetchJson` and `postJson`. A `401` from the orders API redirects the client to
  `/demo-login`.
- **Session:** `src/lib/session.ts` owns the `tb_session` cookie. Tokens are stored hashed in the `Session` table; demo and real accounts share the same mechanism.
  `GET /api/session`, `POST /api/demo-login` and `POST /api/demo-logout` are the
  only auth routes. `CurrentUserProvider` loads the session once for the header
  and guards. This is temporary until Block 10.
- **Order visibility:** enforced server-side in `/api/orders` and
  `/api/orders/[id]`: buyers and sellers see their own orders, reviewers see all.
  `RoleGuard` and hidden navigation are UX only.
- **Money:** integer amounts in kobo (`amountKobo`, `totalAmountKobo`) with
  currency `NGN`. Use `formatCurrency` in `src/lib/format.ts` for display.
- **Dates:** ISO 8601 strings in data and types; use `formatDate` or
  `formatDateTime` from `src/lib/format.ts` for display.
- **Display labels:** shared order, milestone and event labels live in
  `src/lib/orderLabels.ts`; status badges live in `src/components/ui/`.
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
  `AuditLogEntry` carries `actorRole` and `event`. Seeded timelines for the five
  orders live in `src/data/auditLogs.ts` and are merged by the detail API.
- **Available actions:** `src/domain/availableEvents.ts` exports
  `getAvailableEvents(order, actor)`. It calls `transition` at a fixed evaluation
  time to list legal actions without mutating the order.
- **Testing:** Vitest 4.1.12 with the Node environment by default
  (`vitest.config.mts`). Component tests use jsdom and
  `@testing-library/react` via a per-file `// @vitest-environment jsdom`
  comment. `npm test` runs `vitest run`. Tests live in `src/**/__tests__/`.
  `jsdom`, `@testing-library/react` and `@testing-library/dom` are approved
  dev dependencies for component tests. Vitest 5 was not used because it
  requires a newer `@types/node` than this project has.
- **Server/client split:** the root layout, detail server page and route handlers
  are server components. The header, home, demo login, orders list and order
  detail view are client components. With `cacheComponents`, runtime URL data
  (`usePathname`, `useParams`) must be inside `<Suspense>`.
- **Browser rules:** `getAvailableEvents()` calls `transition` read-only to list
  legal actions; it never mutates. The actions stay disabled until Blocks 4–7,
  when they must be server-enforced. Mark client-side checks with
  `// MOVE TO BACKEND`.
- **Next config watch item:** `cacheComponents` and `partialPrefetching` remain
  enabled and unchanged. Cookie-reading routes are dynamic: `/api/orders`,
  `/api/orders/[id]`, `/api/session`, `/api/demo-login` and `/api/demo-logout`.
  `/api/users` remains static. `/orders/[id]` is a partial prerender. Before
  Blocks 4–7 mutate mock data, revisit persistence and **ask the user before
  changing the config flags**.
- **Persistence:** the Block 4 mock store persists to `.data/db.json` (versioned,
  stale or malformed files are reseeded) and can be reset via
  `POST /api/dev/reset`. Replace with the real database (Prisma + SQLite) in
  Block 9.
- **Reconciliation is read-only:** `npm run db:reconcile` checks the money and
  trust records against each other and prints `PASS` or violations. It exits
  nonzero on violations and never repairs data. Load-time ledger validation and
  startup reconciliation are deliberately left for production.
- **Dispute decisions are atomic:** `decideDispute` runs one transaction that
  re-reads and revalidates the dispute and order, saves the attempt and each
  finished leg, moves the money, appends the audit and trust event, and writes
  the final order and dispute. A failed leg rolls all of it back, so a retry
  starts from a clean state. The in-memory `pendingDecision` snapshot and the
  `DisputeDecisionAttempt` / `DisputeDecisionLeg` tables are retained for
  compatibility with an asynchronous real provider in Block 10: an external
  provider may finish one leg after the request returns, so the stored
  attempt and legs remain the source of truth for resuming that work.

## Project structure

```text
src/
  app/                 Next.js App Router pages and route handlers
    api/demo-login/    POST /api/demo-login
    api/demo-logout/   POST /api/demo-logout
    api/session/       GET /api/session
    api/orders/        GET /api/orders, GET /api/orders/[id],
                       order disputes, actions, funding and evidence
    api/disputes/      List/detail, take, evidence, decide, withdraw
    api/payments/      Funding, events, simulate and ledger
    api/users/         GET /api/users
    demo-login/        Demo account picker
    orders/            Role-aware list, [id] detail server wrapper,
                       new/ seller placeholder
    disputes/          Reviewer list and [id] case page
  api/                 Client-side API layer (auth.ts, orders.ts, payments.ts,
                       disputes.ts, users.ts, client.ts)
  components/
    auth/              RoleGuard
    disputes/          DisputeCaseView, DisputeAgreementCard,
                       DisputeDecisionForm
    layout/            AppHeader, AppHeaderFallback, AppFooter
    orders/            OrderDetailView and its cards, dispute section,
                       evidence/decision forms
    providers/         CurrentUserProvider
    ui/                Button, Card, Badge, status badges, Input, Select,
                       Textarea, PageContainer, shared field styles
  data/                Mock users, businesses, orders, historicalOrders,
                       disputes, auditLogs, verifications and seed shifting
  domain/              orderStateMachine.ts, auditLog.ts, availableEvents.ts,
                       __tests__/
  lib/                 cn(), format helpers, session, orderLabels,
                       disputeLabels, disputeText, sellerTrustText, format
  server/              store, sellerTrust (record/derive/reconcile),
                       sellerTrustStats, payments, disputes, order access
  types/               Core domain types
```
