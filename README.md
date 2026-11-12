# TrustBridge

TrustBridge is a portfolio project exploring verified commerce and protected
payments for small fashion businesses. It follows an order from agreement
through simulated funding, milestone evidence, delivery confirmation, disputes
and a seller track record.

**All payments are simulated. No real money moves and no escrow or fund
protection is implied.**

## The problem

Small fashion businesses often take bespoke orders without a shared record of
the agreed work, payment stages, evidence or delivery. TrustBridge explores one
structured flow: agree the work, fund it in stages, submit evidence, confirm
delivery, and resolve disputes with an independent reviewer.

## How it works

- A seller creates an order agreement with milestones and due dates.
- The buyer accepts it, then funding is simulated.
- The seller submits evidence; the buyer approves milestones or requests changes.
- The buyer confirms delivery to complete the order, or opens a dispute.
- A reviewer decides real disputes; the demo reviewer handles demo disputes.
- Public seller profiles show simulated verification and buyer-confirmed
  completion statistics.

## Stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS, Prisma 7 with
SQLite, Vitest and Playwright. No payment provider is connected.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000. Choose a demo account at `/demo-login`, or create a
real account at `/signup`.

Checks:

```bash
npm run lint
npx tsc --noEmit
npm run build
npm test
npm run test:e2e
npm run db:reconcile
```

## Demo and real modes

- **Demo:** pick a seeded buyer, seller or reviewer. No password. Demo data is
  separate from real data and can be reset from `/demo-login`.
- **Real:** sign up as a buyer or seller with an email and password. Real
  sellers can send an order to a real buyer by email. The admin account is
  created at startup from `ADMIN_EMAIL` and `ADMIN_PASSWORD`.

Real and demo data do not mix. Every private API route is scoped by the session
realm, and database triggers reject cross-realm links.

## Known limitations

- No email verification, password reset, OAuth or MFA.
- No account deletion or data export.
- Rate limiting is in-memory and only works with one app process.
- Signup reveals whether an email is already registered.
- No per-seller order limit.
- No admin password recovery script. Change `ADMIN_PASSWORD` in the environment
  and update the stored hash manually.
- A real seller's public listing rule is not enforced beyond the signup notice.
- Load-time ledger validation, a stuck-decision resolver, a multi-process
  concurrency test, extended direct-tamper coverage and startup reconciliation
  were deliberately skipped (see `PROGRESS.md`).

## What a production version would still need

A licensed payment partner, real identity and business checks, email
verification, edge-level rate limiting, multi-process concurrency testing,
backups and restore drills, and a deployment plan with a persistent SQLite
disk. None of those are built here.
