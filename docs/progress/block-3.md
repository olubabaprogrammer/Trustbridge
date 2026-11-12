# Block 3 — Demo accounts and roles

> Moved from `PROGRESS.md` to keep the root file readable. See [PROGRESS.md](../../PROGRESS.md) for the roadmap and standing rules.

## Block 3 checklist

- [x] Create `block-3-accounts-and-orders` from `main`; approve the demo
      session and role-visibility plan.
- [x] Add the demo session cookie, demo login/logout, `/api/session` and
      `CurrentUserProvider`.
- [x] Add role-aware header navigation, `RoleGuard`, and placeholder
      `/orders/new` and `/disputes` pages.
- [x] Make `/api/orders` filter by the session user server-side: buyer/seller
      see their own orders, reviewer sees all.
- [x] Make the orders list role-aware, status-filterable and responsive, with
      links to order details.
- [x] Add `GET /api/orders/[id]` with 401/404/403 handling and merged audit
      logs.
- [x] Add the read-only order detail page, simulated payment panel, audit
      timeline and disabled available actions.
- [x] Add `getAvailableEvents(order, actor)` and tests; seed audit logs.
- [x] Verify with `npm test`, `npx tsc --noEmit`, `npm run lint` and
      `npm run build`, plus runtime API checks.

## Block 3 — Demo accounts and roles

All Block 3 pages are read-only. The only write is the demo session cookie.

### Demo session

- The original demo cookie was `httpOnly`, `sameSite=lax`, path `/`, and lasted
  7 days.
- `POST /api/demo-login` validates the user ID and sets the cookie;
  `POST /api/demo-logout` clears it; `GET /api/session` returns
  `{ user: User | null }`.
- The original demo cookie helpers lived in `src/lib/`, and `src/api/auth.ts` called the
  routes, and `CurrentUserProvider` caches the session in React context for the
  header and guards.
- Demo login is passwordless and temporary. It is marked `MOVE TO BACKEND`.

### Roles and visibility

- Roles are `buyer`, `seller` and `reviewer`. Buyers and sellers see only their
  own orders; reviewers see all orders.
- Filtering is enforced in `/api/orders`, not just hidden in the UI. No session
  returns `401`; the client redirects that to `/demo-login`.
- `RoleGuard` is UX only. API enforcement remains the authority.
- Navigation: buyer sees “My orders”; seller sees “My orders” and “New order”;
  reviewer sees “All orders” and “Disputes”. Logged-out users see Home and Demo
  login.

### Order list and detail

- `/orders` is role-aware, has a status filter, uses responsive cards on mobile
  and a table on desktop, and handles loading, empty, error and `401` states.
- `/orders/[id]` shows the summary, milestones with amounts and statuses, the
  derived simulated payment status, an audit timeline and an available-actions
  panel.
- Payment status is derived from the order status because there is no
  `PaymentRecord` yet. The “Simulated payment, no real money” label stays
  visible.
- The detail API returns `401` without a session, `404` for an unknown order and
  `403` for a buyer/seller who is not a party; reviewers are allowed. It merges
  the seeded audit log.
- `getAvailableEvents(order, actor)` reuses `transition` at a fixed evaluation
  time to list legal actions without mutating anything. Buttons are disabled and
  labelled “Coming in Block 4/5/6/7”.

### Cache Components decision

- `cacheComponents` and `partialPrefetching` remain unchanged.
- Cookie-reading route handlers are dynamic; `/orders/[id]` is a partial
  prerender.
- Runtime URL data (`usePathname`, `useParams`) must sit inside `<Suspense>`.
  The header is wrapped in the root layout, and the detail client view is wrapped
  by its server page. No config flags were changed.

### MOVE TO BACKEND

- Replace the demo cookie with real authentication and derive the user and role
  from the server session.
- Keep role and ownership checks in every order route, not only in the UI.
- Persist audit logs append-only and never edit or delete entries.
- Replace derived payment status with persisted payment records later. No real
  money moves.
- Wire the available actions to server-enforced mutations in Blocks 4–7.

## Verification recorded for Block 3

- `npm test` — 3 test files, 62 tests pass (13 new `getAvailableEvents` tests).
- `npx tsc --noEmit` — passes.
- `npm run lint` — passes.
- `npm run build` — passes; `/orders/[id]` is a partial prerender and the
  cookie-reading API routes are dynamic.
- Runtime API checks: anonymous `/api/orders` → `401`; Chiamaka (buyer) sees 3
  orders; Tunde (seller) sees 2; Kemi (reviewer) sees 5. Detail API: anonymous →
  `401`, wrong buyer → `403`, unknown ID → `404`, party/reviewer → `200` with
  audit entries.
- `block-3-accounts-and-orders` was created from `main` after merge commit
  `f8375dc`; Block 3 is committed on that branch and is not pushed.

## Verification recorded for the dev-origin/session fix

- `npm test` — 7 test files, 113 tests pass (4 new session, timeout and
  redirect UI tests).
- `npm run lint` — passes.
- `npx tsc --noEmit` — passes.
- `npm run build` — passes. `allowedDevOrigins` is development-only and has no
  effect on the production build.
- Dev server check: `/_next/hmr` and dev chunks from `192.168.100.9` are no
  longer blocked; the page hydrates, logs `[HMR] connected`, and calls
  `/api/session`.
