# Deploy TrustBridge

This is a host-agnostic guide for a Node host with a persistent disk. No
deployment is performed by the repository.

SQLite needs a writable directory that survives restarts and deploys. The
in-memory rate limiter, demo-reset cooldown and SQLite file also mean **only one
app instance may run**. Do not scale horizontally.

## Required environment variables

| Variable | Description | Secret? |
| --- | --- | --- |
| `DATABASE_URL` | SQLite file on the persistent disk, for example `file:/data/trustbridge.db`. Create the directory and make it writable. | No (configuration) |
| `PAYMENT_WEBHOOK_SECRET` | Shared secret used to sign simulated payment events. Required in production; startup exits if missing. | Yes |
| `PAYMENT_PROVIDER` | Set to `simulated`. `/api/payments/simulate` refuses when this is anything else. | No |
| `ADMIN_EMAIL` | Email for the pre-added real admin. If either admin variable is missing, no admin is created and a warning is logged. | Sensitive |
| `ADMIN_PASSWORD` | Password for the pre-added real admin. Hashed with scrypt; never logged. | Yes |
| `APP_ORIGIN` | Absolute public origin, for example `https://trustbridge.example.com`. Required in production for same-origin checks. | No |
| `TRUST_PROXY` | `1` if the host sends `X-Forwarded-For`, otherwise `0`. Required in production. | No |
| `PORT` | Port supplied by the host. Optional locally. | No |
| `NODE_ENV` | Set to `production` by the host for `next start`. | No |

Generate a webhook secret:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

No real secret belongs in git. `.env.example` contains placeholders only.

## Build and start

1. Install dependencies with `npm ci`.
2. Make sure `DATABASE_URL` points at the persistent disk before any database
   command.
3. Generate the Prisma client and build:

   ```bash
   npm run db:generate
   npx next build
   ```

   The repository's `npm run build` also runs `db:prepare` (generate, migrate,
   seed) before `next build`. If the build environment cannot see the
   persistent disk, use the split commands above and run migrations and seeding
   in a release step.

4. Run migrations once per deploy:

   ```bash
   npm run db:migrate
   ```

   This is `prisma migrate deploy`. It applies pending migrations; it does not
   reset the database.

5. Seed demo data only when the database is empty:

   ```bash
   npm run db:seed
   ```

   The seed skips when any user already exists. It never deletes or alters real
   rows. It does not create the admin; the admin is created at startup.

6. Start the app:

   ```bash
   npm run start
   ```

Do not run more than one app process against the same SQLite file.

## Production startup checks

On startup the app:

- Refuses to start without `PAYMENT_WEBHOOK_SECRET`.
- Refuses to start in production without a valid `APP_ORIGIN`.
- Refuses to start in production without `TRUST_PROXY` set to `0` or `1`.
- Cleans up expired sessions.
- Creates the real admin from `ADMIN_EMAIL` and `ADMIN_PASSWORD` if no real
  reviewer exists. It never overwrites an existing admin and never logs the
  password.
- Logs a loud warning and creates no admin if either admin variable is missing.
- Leaves `/api/payments/simulate` disabled unless
  `PAYMENT_PROVIDER=simulated`.

## Backups and restore

Use host volume snapshots or a SQLite backup. For a manual backup:

```bash
sqlite3 /data/trustbridge.db ".backup '/backups/trustbridge-$(date +%F).db'"
```

Keep the backup outside the app directory. Test a restore before relying on it:

1. Stop the app.
2. Copy the backup to the `DATABASE_URL` path.
3. Remove stale `-wal` and `-shm` files next to the database if present.
4. Start the app.
5. Run `npm run db:reconcile` and confirm it prints `PASS`.

Restore drills should use a separate temporary database first.

## Verify a deployment

- `/` loads and the session check does not stay stuck.
- `/sellers` shows the labelled demo and real sections.
- Demo login works and the header shows a demo session.
- A demo seller can create and fund an order; the simulated-payment label is
  visible.
- A real seller can sign up, log out and log in again.
- A real user opening a demo order address sees “Order not found”.
- The admin can log in and sees real disputes only.
- `npm run db:reconcile` prints `PASS`.
- `curl -I https://your-origin/` shows the security headers.
- A second demo reset inside the cooldown returns the cooldown message.

## Host comparison

| Host | Persistence | Setup effort | Backups |
| --- | --- | --- | --- |
| Railway | Persistent volume | Low | Volume snapshots or manual backups; check the host's current terms |
| Render | Persistent disk | Low | Disk snapshots or manual backups; check the host's current terms |
| Fly.io | Volume attached to one machine | Medium | Volume snapshots, manual backup or Litestream; check the host's current terms |

Vercel does not fit this setup without changing the database: it does not
provide a persistent writable disk for SQLite. A Vercel deployment would need a
server database such as Postgres and a different Prisma adapter.
