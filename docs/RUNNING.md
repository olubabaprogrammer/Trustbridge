# Running TrustBridge

> Moved from `PROGRESS.md` to keep the root file readable. See [PROGRESS.md](../../PROGRESS.md) for the roadmap and standing rules.

## How to run

```bash
npm install
npm run dev
```

Open http://localhost:3000. Useful demo routes:

### Opening the app from your phone

`next dev` blocks dev-only resources from origins that are not `localhost`
unless they are listed in `allowedDevOrigins`. Opened over the LAN (for example
`http://192.168.100.9:3000`), the app cannot hydrate until that host is allowed,
so it stays on “Checking session…” even though the API routes work. This repo
allows the common home-LAN range with whole-label wildcards:
`allowedDevOrigins: ["192.168.*.*"]`. The installed Next.js docs support `*` as
exactly one hostname label, and `192.168.*.*` covers `192.168.x.y`. This setting
is **development-only** and is ignored by production builds. Restart
`npm run dev` after changing it. If your router uses another range, such as
`10.0.0.x`, update the pattern to match.

- `/` — placeholder home page.
- `/demo-login` — choose a buyer, seller or reviewer demo account.
- `/orders` — role-aware order list loaded through the API layer.
- `/orders/[id]` — order detail, dispute section, evidence, ledger, audit
  timeline and available actions.
- `/orders/new` — seller placeholder for Block 4.
- `/disputes` — reviewer dispute list, open cases first.
- `/disputes/[id]` — reviewer case page with both sides, agreement, milestones,
  ledger, audit trail, take-case and decision controls.
- `/api/session` — current demo user.
- `/api/demo-login` and `/api/demo-logout` — set/clear the demo cookie.
- `/api/orders` — role-filtered JSON list; `401` without a session.
- `/api/orders/[id]` — role-checked JSON detail; `401`/`404`/`403`.
- `/api/orders/[id]/disputes` — `GET` order disputes, `POST` open a dispute.
- `/api/disputes` and `/api/disputes/[id]` — role-filtered dispute list/detail.
- `/api/disputes/[id]/take`, `/evidence`, `/decide`, `/withdraw` — reviewer and
  party dispute actions.
- `/api/users` — JSON list of users.
- `/api/dev/reset` — dev-only reset of the mock store (returns `404` in production).

Checks:

```bash
npm run lint
npm test
npx tsc --noEmit
npm run build
```
