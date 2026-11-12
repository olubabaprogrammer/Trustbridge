# TrustBridge

> **This is a portfolio project: all payments are simulated. No real money
> moves, and no escrow, insurance or fund protection is implied.**

TrustBridge is a verified commerce and protected-payments prototype for small
fashion businesses. It explores how a small business can earn trust with
customers through a shared record of the agreed work, staged simulated funding,
evidence, delivery and independent dispute review.

## The problem

Bespoke fashion orders often live in chat messages, bank transfers and memory.
The buyer and seller can disagree about what was agreed, what was paid, what was
delivered and what happens when something goes wrong. TrustBridge puts those
steps into one order record with a visible history and a neutral reviewer for
disputes.

## How an order works

1. **Agreement.** A seller creates an order with milestones, amounts, due dates,
   acceptance criteria, cancellation terms and refund terms. The buyer accepts.
2. **Simulated funding.** The buyer funds the order through the simulated
   payment provider. The ledger records the funding; no real money moves.
3. **Milestones and evidence.** The seller starts a milestone and submits a note
   or link as evidence. The buyer approves it or asks for changes.
4. **Approval and release.** Approval records a simulated release for that
   milestone. Every release is a ledger entry.
5. **Delivery.** The seller marks the order delivered. The buyer confirms
   delivery, which completes the order and releases any remaining simulated
   balance.
6. **Disputes.** The buyer or seller can open a dispute. The other party can add
   evidence. A reviewer takes the case and decides release, refund or split.
   Decisions are final and go through the same simulated payment boundary.
7. **Seller track record.** Completed orders, on-time delivery and resolved
   disputes feed public seller statistics and a private event-by-event track
   record.

## Main features

- Real buyer and seller accounts with email/password login and scrypt hashing.
- Passwordless demo login with a separate demo reviewer.
- A hard wall between demo and real data, enforced by routes and database
  triggers.
- Seller-created agreements, milestone evidence, approval and change requests.
- Simulated funding, release and refund with an append-only ledger.
- Disputes with evidence, reviewer assignment and final decisions.
- Public seller directory and trust profiles with simulated verification.
- Pre-added real admin created from environment variables at startup.
- Same-origin checks, basic security headers and in-memory login/signup limits.
- Demo-only reset with a ten-minute global cooldown.

## Stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS, Prisma 7 and SQLite.
Tests use Vitest and Playwright. There is no real payment provider and no file
upload service.

## Run it locally

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create `.env.local` from `.env.example` and fill in the values. The important
   ones are:

   - `DATABASE_URL` — SQLite file. Default: `file:./.data/trustbridge.db`.
   - `PAYMENT_WEBHOOK_SECRET` — required in production; development falls back
     to a logged dev-only secret.
   - `PAYMENT_PROVIDER=simulated` — required for `/api/payments/simulate`.
   - `ADMIN_EMAIL` and `ADMIN_PASSWORD` — create the real admin at startup if no
     real reviewer exists. If either is missing, no admin is created and a
     warning is logged.
   - `APP_ORIGIN` — required in production for same-origin checks.
   - `TRUST_PROXY` — required in production; `1` if the host sends
     `X-Forwarded-For`, otherwise `0`.
   - `PORT` and `NODE_ENV` — usually supplied by the host.

3. Prepare the database and demo data:

   ```bash
   npm run db:prepare
   ```

4. Start the app:

   ```bash
   npm run dev
   ```

5. Open http://localhost:3000. Use `/demo-login` for the demo or `/signup` for a
   real account.

The admin is created on startup, not by a signup form. There is no admin
password recovery script; change `ADMIN_PASSWORD` in the environment and update
the stored hash manually.

## Demo and real modes

- **Demo:** pick a seeded buyer, seller or reviewer at `/demo-login`. No
  password. Demo data can be reset from the demo page. Resetting keeps demo
  sessions and never touches real rows.
- **Real:** sign up as a buyer or seller at `/signup`. Real sellers can send an
  order to a real buyer by email. Real sellers must provide public business
  name, category, location and a short description.

The two modes share the same schema but never mix. Private API routes use the
session realm, and database triggers reject cross-realm links. Public seller
pages are anonymous and session-independent.

## Tests

```bash
npm run lint
npx tsc --noEmit
npm run build
npm test              # unit tests
npm run test:e2e      # Playwright browser flow
npm run db:reconcile  # ledger/payment/trust reconcile check
```

The browser suite starts its own server on port 3210 with a fresh e2e database.
Production-mode browser checks can be run with `E2E_MODE=prod npm run test:e2e`.

## Architecture notes

- **Order state machine:** transitions, guards and audit entries live in
  `src/domain/`. The server applies them; client guards are only UX.
- **Payment boundary:** payment logic is isolated in `src/server/payments/`.
  Simulated provider events are signed and handled through the same event path
  as a future provider webhook.
- **Append-only ledger:** money movements are ledger entries. Real rows cannot
  be updated or deleted; demo rows can be replaced only by the demo reset.
- **Trust statistics:** public seller statistics are derived from orders and
  disputes, with stored trust events validated against their source records.
- **Realm separation:** `User`, `Business`, `Order`, `Dispute`, `Payment` and
  `Session` carry a realm. Database triggers reject cross-realm orders,
  payments, disputes and sessions.

## Known limitations

- No email verification, password reset, OAuth or MFA.
- No account deletion or data export.
- In-memory rate limiting works with one app process only.
- Signup reveals whether an email is already registered.
- No per-seller order limit.
- No admin password recovery script; update the stored hash manually.
- A real seller's public listing rule is not enforced beyond the signup notice.
- Load-time ledger validation, a stuck-decision resolver, a multi-process
  concurrency test, extended direct-tamper coverage and startup reconciliation
  were deliberately skipped.
- Dispute appeals and seller responses are out of scope; the first decision is
  final.
- No automatic delivery confirmation or timeout.
- No file uploads; evidence is text or a link.
- Verification badges are simulated and labelled as such.
- Real payments, escrow and fund protection are not implemented.

## What a production version would still need

- A licensed payment partner and legal advice.
- Real identity and business verification.
- Email verification and password reset.
- Edge-level rate limiting and abuse controls.
- Multi-process concurrency testing and a server database with backups.
- Account deletion, data export and admin recovery tooling.

## Screenshots

Placeholders for the design pass:

- `docs/screenshots/home.png` — landing page
- `docs/screenshots/seller-profile.png` — public trust profile
- `docs/screenshots/order-detail.png` — order milestones and ledger
- `docs/screenshots/dispute.png` — dispute case and decision

See [DEPLOY.md](DEPLOY.md) for host-agnostic deployment notes.
