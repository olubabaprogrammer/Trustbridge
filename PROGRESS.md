# TrustBridge — Progress

**Current block:** Block 1 complete → next is **Block 2: Order state machine and audit log**.
**Last updated:** 2026-11-06
**Working branch:** `block-1-foundation` (branched from the `main` baseline; not pushed or merged)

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
- [ ] **Block 2 — Order state machine and audit log:** pure TypeScript state
      transitions and audit entries, with tests (Vitest to be approved).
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
- **Order statuses reserved for Block 2:** `draft`, `awaiting_acceptance`,
  `awaiting_funding`, `in_progress`, `awaiting_delivery`, `completed`,
  `disputed`, `cancelled`. Milestone statuses: `pending`, `in_progress`,
  `submitted`, `approved`, `disputed`.
- **Server/client split:** root layout and route handlers are server components
  by default. The header, home page and orders page are client components
  because they use browser hooks/fetch. A future session should keep explaining
  each `"use client"` choice.
- **Browser rules:** no business rules are enforced in the browser yet. When
  they are added, mark rules that must move to the backend with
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
  domain/              Reserved for the Block 2 state machine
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

## Leftovers and notes for the next session

- Nothing from Block 1 is unfinished.
- The starter `README.md` and unused starter SVGs are still present; the README
  will be replaced in Block 10.
- No Vitest yet; Block 2 tests need the user's approval before adding it.
- Start Block 2 by reading this file, then confirm the Vitest dependency before
  installing anything.
