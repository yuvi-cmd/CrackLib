# ARC LIB MANAGER

A private Cloudflare Worker + D1 control panel for per-user Android `.so`
configurations. Users register with a referral code, register packages and
download URLs, and generate up to two unique resolve keys. The native client
sends a key plus an Android package name and receives only that user's matching
`libname` and `url`.

This folder is the canonical website/server source and the Cloudflare deploy
target. It contains the Worker, D1 migrations, compiled SPA assets, tests, and
deployment configuration in one repository.

## New: standalone premium panel (`standalone/`)

The `standalone/` folder contains a fresh, hand-written premium website and
backend in a **single deployable `worker.js`** — no Tailwind, no asset binding,
no frontend framework and no build step required to deploy. It auto-creates the
D1 schema on first request, uses the same `crack` database (users, apps, keys and
sessions keep working) and includes a one-file UI with dashboard, apps, keys,
profile and professor tools.

- Deploy from the Cloudflare dashboard by pasting `standalone/worker.js`.
- Or run `npx wrangler deploy -c standalone/wrangler.toml`.
- Full guide: [`standalone/README.md`](standalone/README.md).
- Rebuild after editing sources: `cd standalone && node build.mjs`.

## Features

- User dashboard: apps CRUD, unique keys (max 2) with repeat copy and delete,
  password change, recent activity.
- Professor panel: user search/details, suspend/reactivate, revoke all keys,
  per-user audit history, referral creation and lifecycle, one default referral.
- Referral-gated registration with atomic slot reservation.
- Native resolve API keyed by the unique key, never by a user-supplied user id.
- PBKDF2 password hashing, server-side sessions, CSRF, same-origin checks,
  D1-backed rate limits, audit logs, security headers.
- Static SPA served by Workers Assets; no client-side secrets and no external
  CDN dependencies.

## Stack

| Layer | Implementation |
| --- | --- |
| Runtime | Cloudflare Workers (ES modules, JavaScript) |
| API | Worker routes under `/api/*` |
| UI | Vanilla JS SPA in `public/` |
| Styling | Tailwind CSS compiled to `public/assets/styles.css` |
| Database | Cloudflare D1, binding `DB`, database `crack` |
| Tests | Node built-in test runner + in-memory SQLite Worker harness |

Next.js was intentionally not used because it requires OpenNext/Node build
adapters on Cloudflare, which adds friction in Termux. The Worker-native setup
keeps the frontend and API in one deployable unit.

## Requirements

- Node.js 24+ (Node 26 is used here; `node:sqlite` powers the Worker test).
- A Cloudflare account with Workers, D1, and Workers Assets enabled.
- Wrangler (installed as a dev dependency).
- For deployment, either `wrangler login` or a `CLOUDFLARE_API_TOKEN` with
  Workers/D1 permissions.

### Termux / Android notes

`wrangler dev` depends on the `workerd` binary, which is not published for
Android arm64. Install dependencies without lifecycle scripts and without
`.bin` symlinks (shared storage does not permit symlinks):

```bash
npm install --ignore-scripts --no-bin-links
npm run css:build
npm test
```

Package scripts invoke Tailwind and Wrangler through `node`, so missing
`node_modules/.bin` links do not matter. Local `wrangler dev`, local D1
migrations, and Miniflare cannot run on Termux. Deploy to Cloudflare and test
there, or run Wrangler on a Linux/macOS/WSL machine. The Worker logic and SQL
can still be exercised locally by `npm run test:worker`.

## Local setup (Wrangler-supported platforms)

```bash
cp .dev.vars.example .dev.vars
npm install
npm run css:build
npm run db:migrate:local
npm run dev
```

Set real values in `.dev.vars` before starting. `APP_ORIGIN` must match the
browser origin, for example `http://localhost:8787`. Leave it empty only when
the Worker should derive the origin from each request.

Create the first professor account:

```bash
ARC_BASE_URL=http://localhost:8787 \
PROFESSOR_SETUP_TOKEN=dev-setup-token-change-me \
PROFESSOR_USERNAME=professor \
PROFESSOR_PASSWORD='ProfPass123' \
npm run setup:professor
```

Then open `http://localhost:8787/register`. Registration needs a referral code,
so sign in as the professor and create one first.

## Production deployment

The checked-in `wrangler.toml` points at the D1 database `crack`
(`73b1cbfa-de78-4cef-bade-f1a781786581`). Change the worker name, database, or
route to match your account.

1. Back up any existing data. **`0002_arc_lib_manager.sql` drops the legacy
   portal tables.** D1 tracks applied migration filenames, so `0001_init.sql`
   is intentionally kept even though it describes the old schema.

   ```bash
   npm run wrangler -- d1 export crack --remote --output backup-before-0002.sql
   ```

2. A new/empty D1 database initializes itself: the Worker creates missing
   tables and indexes on the first API request. If legacy tables exist, they
   are renamed to `legacy_*` and preserved, then the new schema is created.
   The destructive `0002` migration remains available for a clean manual reset:

   ```bash
   npm run wrangler -- login
   npm run db:migrate:remote
   ```

3. Optional hardening: set pepper secrets (never put these in
   `wrangler.toml` or git):

   ```bash
   printf '%s' "$KEY_PEPPER" | npm run wrangler -- secret put KEY_PEPPER
   printf '%s' "$PASSWORD_PEPPER" | npm run wrangler -- secret put PASSWORD_PEPPER
   printf '%s' "$IP_PEPPER" | npm run wrangler -- secret put IP_PEPPER
   printf '%s' "$KEY_VAULT_SECRET" | npm run wrangler -- secret put KEY_VAULT_SECRET
   ```

   `KEY_VAULT_SECRET` encrypts the copyable key material at rest. It is
   optional; without it (and without `KEY_PEPPER`) new keys are still copyable
   but stored unencrypted.

   Login works without peppers: passwords use salted PBKDF2 and API keys are
   high-entropy SHA-256 hashes. Peppers are defense-in-depth only. If you set
   them, do it before creating users/keys and never change them; changing a
   pepper invalidates existing password hashes or API key hashes.

4. Set `APP_ORIGIN` in `wrangler.toml` to the deployed origin (for example
   `https://arc.example.workers.dev`) and deploy:

   ```bash
   npm run deploy
   ```

   `npm run release` combines CSS build + remote D1 migrations + deploy. Use it
   only after the backup step; migrations are forward-only.

5. Optional: create the professor with the setup script instead of the
   `admin` bootstrap. Set the same token as a Worker secret first:

   ```bash
   printf '%s' "$PROFESSOR_SETUP_TOKEN" | npm run wrangler -- secret put PROFESSOR_SETUP_TOKEN

   ARC_BASE_URL=https://arc.example.workers.dev \
   PROFESSOR_SETUP_TOKEN=... \
   PROFESSOR_USERNAME=professor \
   PROFESSOR_PASSWORD='StrongPass123' \
   npm run setup:professor
   ```

6. Sign in with `admin` / `admin123` on a fresh database. If no professor
   exists, the first login creates the professor account automatically (unless
   `ALLOW_DEFAULT_PROFESSOR=false`). Change the password immediately, then set
   `ALLOW_DEFAULT_PROFESSOR=false` and redeploy. Alternatively, provision a
   professor with `npm run setup:professor`.
7. Create a referral, then verify registration, app creation, key generation,
   and resolve with `curl` or the native client.

### Environment and secrets

| Name | Type | Purpose |
| --- | --- | --- |
| `PROFESSOR_SETUP_TOKEN` | secret, optional | One-time professor provisioning token; not needed for `admin` bootstrap |
| `KEY_PEPPER` | secret, optional | Extra pepper for stored API key hashes |
| `KEY_VAULT_SECRET` | secret, optional | AES-GCM key for the copyable key material (falls back to `KEY_PEPPER`) |
| `PASSWORD_PEPPER` | secret, optional | Extra pepper for PBKDF2 password hashes |
| `IP_PEPPER` | secret, optional | Extra pepper for hashed IP rate-limit buckets |
| `APP_ORIGIN` | var | Expected browser origin for mutation checks |
| `PBKDF2_ITERATIONS` | var | Password KDF work factor, default `100000` |
| `SESSION_TTL_SECONDS` | var | Session lifetime, default 7 days |
| `COOKIE_SECURE` | var | `auto`, `true`, or `false`; use `auto`/`true` in production |
| `ALLOW_HTTP_URLS` | var | Allow `http://` app URLs (default `false`; `wrangler.toml` sets `true` for native clients) |
| `ALLOW_PRIVATE_URLS` | var | Allow private/local URL hosts (default `false`; `wrangler.toml` sets `true` for LAN targets) |
| `ALLOW_DEFAULT_PROFESSOR` | var | Allow first-login `admin` / `admin123` bootstrap (default `true`) |

`APP_ORIGIN` empty means "derive from the request URL". Set it explicitly in
production. A mismatch causes `403 FORBIDDEN` for browser mutations.

Peppers are optional. Without them, passwords still use unique salts and
PBKDF2, and API keys are hashed with SHA-256. If you set peppers, keep them
stable; changing them breaks existing password and key hashes.

An empty database is initialized automatically on the first API request. If
the database contains legacy tables from the old portal, the initializer
renames conflicting tables to `legacy_*` and preserves their data, then creates
the new schema. Run `0002` manually only if you intentionally want a clean
destructive reset.

**Bootstrap warning:** `admin` / `admin123` exists only to get the first
professor session on an empty database. Change it from Settings immediately,
then disable `ALLOW_DEFAULT_PROFESSOR` in `wrangler.toml` and redeploy.

## Native client API

Primary endpoint:

```bash
curl -X POST https://arc.example.workers.dev/api/v1/resolve/ARC-XXXXXXXX \
  -H 'content-type: application/json' \
  -d '{"pkg":"com.example.game"}'
```

Success:

```json
{"success":true,"libname":"libarc.so","url":"https://cdn.example.com/libarc.so"}
```

Bearer form:

```bash
curl -X POST https://arc.example.workers.dev/api/v1/resolve \
  -H 'authorization: Bearer ARC-XXXXXXXX' \
  -H 'content-type: application/json' \
  -d '{"pkg":"com.example.game"}'
```

Universal body form (recommended for a single `.so`): send the package and
unique key together; the server resolves the key owner and that owner's app:

```bash
curl -X POST https://arc.example.workers.dev/api/v1/resolve \
  -H 'content-type: application/json' \
  -d '{"key":"ARC-XXXXXXXX","pkg":"com.example.game"}'
```

`key`, `unique_key`, and `unique_code` are accepted in the JSON/form body. A
path key or `Authorization: Bearer` header takes precedence over the body key.

Compatibility forms for the existing `.so` client:

- `POST /api/v1/compat/ARC-XXXXXXXX` with `pkg` in JSON, form, or query.
- `POST /ARC-XXXXXXXX%7Cpkg=com.example.game` (the `%7C` is `|`; the raw `|`
  form works too). `pkg` can also be sent in the body or query.

Legacy panel paths such as `/connect/<code>` are not implemented by this
Worker. Repoint existing native hooks to one of the forms above; the old panel
protocol and `YUVI_001`-style codes are not compatible.

Errors use stable codes: `INVALID_OR_REVOKED_KEY` (401),
`ACCOUNT_SUSPENDED` (403), `PACKAGE_NOT_REGISTERED` (404), `APP_DISABLED`
(403), `RATE_LIMITED` (429), `BAD_REQUEST` (400). Responses are `no-store`.

### `key.txt`

The website cannot write `/sdcard/Download/key.txt` on the device. The user
copies the generated key from the dashboard and saves it with a file manager,
or the Android-side component writes it. The server validates the key on every
resolve; the file is only local storage. See `docs/requirements.md` for the
workflow and limitations.

## Testing

```bash
npm test              # unit + Worker/D1-compatible integration tests
npm run test:unit     # crypto, validation, referrals, keys
npm run test:worker   # full HTTP flow against in-memory SQLite
npm run test:ui       # linkedom DOM smoke test of auth, user and professor pages
npm run test:api      # live test against ARC_BASE_URL
```

`test:api` needs a reachable Worker and either:

- `ARC_BASE_URL`, `ARC_PROFESSOR_USERNAME`, `ARC_PROFESSOR_PASSWORD` for an
  existing professor, or
- `ARC_BASE_URL` plus `PROFESSOR_SETUP_TOKEN` to create a test professor (only
  works when no professor exists).

Example:

```bash
ARC_BASE_URL=http://localhost:8787 \
ARC_PROFESSOR_USERNAME=professor \
ARC_PROFESSOR_PASSWORD='ProfPass123' \
npm run test:api
```

The live test creates a referral, user, app, keys, and audit events. There is no
account-deletion endpoint, so repeated runs leave uniquely named test data.

## Project layout

```
public/                 SPA shell, JS, compiled CSS, favicon
src/index.js            Worker entry, router, assets proxy, cron cleanup
src/routes/             auth, profile, apps, keys, professor, resolve
src/lib/                crypto, validation, sessions, rate limits, audit, keys
migrations/             0001 legacy (kept for D1 ledger), 0002 current schema
scripts/                professor setup and live integration test
test/                   unit, Worker, and linkedom UI smoke tests
docs/                   requirements, architecture, database, API
Roadmap/todo.md         implementation checklist
```

## Scheduled cleanup

A daily cron (`17 3 * * *`) deletes rate-limit buckets older than one day,
expired sessions, and audit entries older than one year. Audit entries for
recent security-relevant activity remain available to the professor.

## Troubleshooting

- `Unsupported platform: android arm64 LE`: `workerd` does not support Android.
  Build CSS and run Node tests locally, then deploy from another machine or use
  the Cloudflare dashboard/API for deployment tasks.
- `EACCES: permission denied, symlink` on Termux shared storage: use
  `npm install --no-bin-links --ignore-scripts`.
- `wrangler` not found from `npm run`: the scripts call the CLI through `node`;
  ensure `npm install` completed.
- `403 FORBIDDEN` on sign-in/mutations: check `APP_ORIGIN` exactly matches the
  browser origin (scheme + host + port, no trailing slash).
- Cookies do not stick in production: keep `COOKIE_SECURE=auto` or `true` and
  serve the site over HTTPS.
- D1 migration reports an already-applied `0001`: that is expected because the
  legacy migration is retained in the ledger. `0002` is the current schema.

## Security notes

- Never commit `.dev.vars`, `.env`, API tokens, passwords, or key files.
- Referral codes are invite codes, not secrets; one default is enforced in SQL.
- API keys are verified against SHA-256 hashes (optional pepper). A separate
  copy is stored so the owner can copy the key again; set `KEY_VAULT_SECRET` to
  encrypt it at rest. Without a vault or pepper secret, that copy is plaintext.
- A copied key can be reused until revoked or deleted; device binding is out of
  scope.
- Rotate any credential that has been pasted into chat or logs before pushing
  this repository.
