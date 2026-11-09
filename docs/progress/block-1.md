# Block 1 — Foundation

> Moved from `PROGRESS.md` to keep the root file readable. See [PROGRESS.md](../../PROGRESS.md) for the roadmap and standing rules.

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

## Verification recorded for Block 1

- `npm run lint` — passes.
- `npx tsc --noEmit` — passes.
- `npm run build` — passes; routes `/`, `/orders`, `/api/orders`, `/api/users`
  build successfully.
- Production server smoke test: all four routes return HTTP 200; `/api/orders`
  returns 5 records and `/api/users` returns 5 records; the simulated-payment
  label is present on the home page.
