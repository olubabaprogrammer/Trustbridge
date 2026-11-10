# Block 4 — Order agreement

> Moved from `PROGRESS.md` to keep the root file readable. See [PROGRESS.md](../../PROGRESS.md) for the roadmap and standing rules.

## Block 4 checklist

- [x] Create `block-4-order-agreements` from `main` after merging
      `block-3-accounts-and-orders` into `main` with `--no-ff`.
- [x] Add the writable server-side store (`src/server/store.ts`) with users and
      orders in memory, seeded from `src/data/`, persisted to `.data/db.json`, and
      a `globalThis` singleton for dev hot reloads. Add `/.data/` to `.gitignore`.
- [x] Add dev-only reset via `POST /api/dev/reset` (404 in production). Chose the
      route over an npm script because it adds no dependency, works from browser or
      curl, and the server owns the file.
- [x] Route handlers read from the store; components still only call `src/api/`.
- [x] Extend `Order` with `quantity` and `OrderAgreement` with acceptance,
      cancellation, refund terms and delivery deadline; update seeds and fixtures.
- [x] Add pure validation in `src/domain/orderAgreement.ts` and re-validate in
      `POST /api/orders` and `PATCH /api/orders/[id]` (no validation library).
- [x] Add `decline_agreement` (buyer only, `awaiting_acceptance → cancelled`) with
      audit action `agreement.declined`.
- [x] Add create/edit/send/accept/decline/cancel API routes.
- [x] Wire the seller create/edit form and buyer actions into the detail page.
- [x] Add validation and store tests; all existing tests still pass.
- [x] Run `npm run build`, `npm run lint`, `npm test`, `npx tsc --noEmit`; live
      walkthrough completed.

### Block 4 — Order agreement

The first block where the app changes data.

- The seller creates a draft with milestones via the responsive form; the buyer
  reviews it in full and accepts or declines; funding, evidence and delivery come
  in later blocks.

### Decisions made in Block 4

- Dev-only reset is `POST /api/dev/reset`, not an npm script.
- The mock store writes a versioned file (`.data/db.json`, schema version 1);
  stale or malformed files are reseeded.
- `POST /api/orders` creates a draft; `PATCH /api/orders/[id]` edits it while it is
  still a draft and only by its seller.

### MOVE TO BACKEND

- Replace `src/server/store` and `POST /api/dev/reset` with the real database in
  Block 9.
- Replace the demo session cookie with real authentication in Block 10.
- Re-run all guards and ownership checks server-side on every action (already
  noted for later; Block 4 wired them).
- **MOVE TO BACKEND / harden in Block 10:** the order form sends the browser
  time zone (`timeZone`) so local-date validation matches the user's day. The
  server currently trusts it; resolve the time zone from the authenticated user
  profile or a server-validated setting instead.

## Verification recorded for Block 4

- `npm run build` — passes; new routes `/api/orders`, `/api/orders/[id]`,
  `/api/orders/[id]/actions`, `/api/dev/reset` exist; `/orders/[id]` and
  `/orders/[id]/edit` are partial prerenders.
- `npm run lint` — passes.
- `npm test` — 103 tests pass (new validation and store suites).
- `npx tsc --noEmit` — passes.
- Live walkthrough: seller created and sent a draft, buyer accepted it; illegal
  decline → `409`, invalid draft → `400` with field errors.
