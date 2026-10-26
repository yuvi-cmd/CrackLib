# CrackLib · Premium Panel

A single-file Cloudflare Worker website with a hand-written premium light UI, a small JSON backend and **automatic D1 schema creation**. No framework, no build step required to deploy (the built `worker.js` is committed).

## Project structure

- `worker.js` — the built, single deployable Worker (commit this file).
- `src/backend/` — backend split by responsibility:
  - `config.js` — limits, defaults and shared constants.
  - `lib/` — errors, HTTP, crypto, cookies, validation, sessions, audit, rate limit, views, settings and the encrypted envelope helper.
  - `db/schema.js` — D1 schema and automatic migrations.
  - `routes/` — `public`, `auth`, `profile`, `apps`, `keys`, `professor` and `resolve`.
  - `router.js` — API route table and dispatcher.
  - `index.js` — Worker `fetch` and `scheduled` entrypoints.
- `src/frontend/` — frontend split page by page:
  - `index.html` — app shell.
  - `js/core/` — DOM, icons, state, formatting, API client, UI primitives and bootstrap.
  - `js/components/` — shell/navigation and badges.
  - `js/pages/` — `auth`, `dashboard`, `apps`, `keys`, `premium`, `profile`, `admin` and `online`.
  - `styles/` — `base`, `auth`, `layout`, `components`, `pages`, `responsive` and `theme-light`.
  - All pages live in a sticky top navbar with a mobile scroll row; there is no sidebar.
- `build.mjs` — concatenates the source in the right order, embeds the frontend and writes `worker.js`.
- `dist/` — generated `app.js` / `app.css` for debugging (gitignored; the tests read `dist/app.js`).
- `wrangler.toml` — deploy config for the `crack` D1 database.

## Deploy from the Cloudflare dashboard (phone-friendly)

1. Open **Workers & Pages → Create → Worker**.
2. Name it `cracklib` (or anything you like).
3. Open **Edit code**, delete the starter code, paste the whole contents of `worker.js`, then **Deploy**.
4. Go to **Settings → Bindings → Add → D1 database**:
   - Variable name: `DB`
   - Database: `crack` (or create a new one).
5. Add the environment variables from `wrangler.toml` under **Settings → Variables** (or use the defaults built into the Worker).
6. Open the Worker URL. The first request automatically creates every table, index, the default professor and the default referral code.

The default login is **`admin` / `admin123`**. Change the password immediately from Profile.

## Deploy with Wrangler

```bash
npm install
npm run deploy
```

Alternatively run `npx wrangler deploy`; the root `wrangler.toml` is detected automatically. The config already points at the `crack` D1 database and the `cracklib` worker name. If you want a separate database, change `database_name` and `database_id`.

On Termux use `npm install --ignore-scripts --no-bin-links`; the dashboard method above needs no local install. `wrangler dev` is not supported on Android arm64.

## Auto SQL

`ensureSchema()` runs once per Worker isolate:

- creates `referral_codes`, `users`, `sessions`, `user_keys`, `apps`, `resolve_usage`, `audit_logs`, `rate_limits`, `settings` with `CREATE TABLE IF NOT EXISTS`;
- adds the `key_value` column to older `user_keys` tables when missing;
- adds the `premium_until` column to older `users` tables when missing;
- creates the default professor (`admin` / `admin123`) only when no professor exists;
- creates the default referral (`ARC-2026`, 1000 accounts) only when no default exists.

It is safe to run against the existing `crack` database: existing users, apps, keys and sessions keep working. No manual SQL is needed.

## Migrating from the old panel

This Worker is schema-compatible with the existing `crack` D1 database.
To keep existing logins and keys working:

1. Deploy it under the **same Worker name** (`cracklib`) so the `DB` binding and secrets remain attached.
2. If the old Worker had `PASSWORD_PEPPER` set, set the identical value here; otherwise leave it unset.
3. If it had `KEY_PEPPER` and/or `KEY_VAULT_SECRET` set, set the identical values so existing key hashes and encrypted key copies keep working.
4. Open the site and sign in with an existing account. The first request auto-runs the SQL.
5. Existing sessions and keys continue to work; verify one resolve call.

## Registration and referrals

Registration requires a referral code. The auto-created default is **`ARC-2026`** and is prefilled on the register form. Professors can create, edit, disable, revoke and set default codes from **Admin → Referrals**.

## Keys

- Every account can hold **2 active keys**.
- Keys can be copied again later (encrypted at rest when `KEY_VAULT_SECRET` or `KEY_PEPPER` is set).
- Old keys created before the `key_value` column existed cannot be copied; delete and regenerate them.

## Plans and limits

- **Free plan:** up to **3 apps** and **3 `.so` resolves per IST day**. The resolve counter resets at midnight IST and old counters are pruned after 30 days.
- **Premium:** **₹199 / 15 days** or **₹399 / 45 days**, with unlimited apps and unlimited resolves.
- **Purchase:** open **Premium → Choose plan → Contact Admin**. The contact modal links to Telegram **@Yuvicodes** and includes the signed-in username. Activation is manual.
- **Professor:** unlimited by role. Grant or extend Premium from **Admin → Users → Access premium**, choose a preset or enter **1–3650 days**, and use **Remove Premium** to revoke it. Extending an active pass adds days after the current expiry.
- Free app creation returns `403 FREE_APP_LIMIT`; exhausted daily resolves return `429 FREE_DAILY_LIMIT` (sealed with the same error for encrypted requests). Resolve responses include `premium`, `daily_limit`, `daily_used` and `daily_remaining`.

## Native client API

Plaintext compatibility endpoints remain available:

| Method | Path | Notes |
| --- | --- | --- |
| `POST` | `/api/v1/resolve` | `Authorization: Bearer ARC-...` + `{ "pkg": "com.example.game" }` |
| `POST` | `/api/v1/resolve/:key` | key in the path |
| `POST` | `/api/v1/compat/:key` | compatibility route |
| `POST` | `/:key\|pkg=com.example.game` | legacy inline path |

Successful response:

```json
{ "success": true, "libname": "libarc.so", "url": "https://example.com/libarc.so", "premium": false, "daily_limit": 3, "daily_used": 1, "daily_remaining": 2 }
```

Premium responses use `null` for `daily_limit`, `daily_used` and `daily_remaining`.

Errors use `{ "success": false, "error": "CODE", "message": "..." }`.

### Encrypted v2 protocol

The current native client uses AES-256-GCM envelopes for both resolve and the deadhand control channel. The key is `SHA-256("arc-resolve-v2:" + RESOLVE_CRYPTO_SECRET)`; the Worker falls back to the built-in secret when the binding is absent. Requests and responses are `{ "v": 2, "id": "...", "iv": "...", "data": "..." }` with base64url fields and the AAD `arcresolve:v2:{scope}:{req|res}:{id}`. Request plaintext contains `{ id, ts, key, pkg }`; timestamps older than ten minutes are rejected.

| Method | Path | Scope | Notes |
| --- | --- | --- | --- |
| `POST` | `/api/v1/resolve` | `resolve` | Encrypted resolve. Returns the same fields inside the sealed envelope. |
| `POST` | `/api/v1/control` | `control` | Encrypted status poll: `{ success, deadhand, logs_enabled, reason, server_time }`. |

The native client polls `/api/v1/control` every five seconds (fifteen on failure). When deadhand is armed it bypasses its hooks, clears the resolved URL and refuses to resolve; when released it resolves again immediately. `logs_enabled` is true only for active keys owned by a professor account, and controls whether that client writes `Download/logs.txt`. Set or rotate the shared value with `wrangler secret put RESOLVE_CRYPTO_SECRET` and rebuild the `.so` with the same value.

## App validation

- Package: at least two dot-separated segments, each starting with a letter (`com.example.game`).
- Library: a filename ending in `.so`; `.so` is added automatically.
- URL: HTTPS by default; HTTP and private/LAN hosts are allowed because the native client may use them. Set `ALLOW_HTTP_URLS=false` / `ALLOW_PRIVATE_URLS=false` to lock this down.

## Online Manage

**Online Manage** is a professor-only page in the top navigation. It holds both remote controls:

- **Deadhand** — arm the global kill switch. While armed, every native client stops working within about five seconds and all resolve requests (plaintext and encrypted) are blocked. The state is stored in the `settings` table and audited as `deadhand.enable` / `deadhand.disable`.
- **Remote logs** — enable or disable client logging. The state is stored as the `logs_enabled` setting, audited as `logs.enable` / `logs.disable`, and sent in the encrypted control response. When enabled, clients using a key owned by a professor account write runtime logs to `Download/logs.txt` on the device. Member-owned keys never log. Logs are enabled by default; disable them when they are not needed.

Both endpoints are guarded by `requireProfessor`, the session cookie, CSRF token and same-origin checks. Member accounts receive `403 FORBIDDEN`. The API routes are `GET/POST /api/professor/deadhand` and `GET/POST /api/professor/logs`.

## Security notes

- Passwords use PBKDF2-SHA256 (100,000 iterations by default).
- Sessions are HttpOnly, SameSite=Lax cookies; CSRF tokens are required for writes.
- Set `KEY_VAULT_SECRET` (or reuse the old `KEY_PEPPER`) before generating production keys.
- Change `admin/admin123` immediately. Set `ALLOW_DEFAULT_PROFESSOR=false` after creating your own professor to stop bootstrap creation.
- Set `PROFESSOR_SETUP_TOKEN` if you want the one-time `/api/setup/professor` endpoint instead of the default account.
- Keep `RESOLVE_CRYPTO_SECRET` private. Rotating it requires rebuilding the native `.so`; old clients will be rejected with `INVALID_ENVELOPE` until they update.

## Tests

From the repository root:

```bash
node build.mjs        # writes worker.js and dist/app.js first
node test-local.mjs   # backend + auto SQL (in-memory D1)
node test-ui.mjs      # DOM rendering (linkedom, reads dist/app.js)
node test-compat.mjs  # existing legacy schema/data compatibility
```

Run `npm install --ignore-scripts --no-bin-links` once for `linkedom`, then `npm test` (its pretest builds automatically). `test-ui.mjs` uses `linkedom` from `node_modules`;
`test-compat.mjs` embeds a legacy schema and hash helper so it proves the
Worker can run against an existing database without any old source files.

## Rebuild

After editing the files in `src/`:

```bash
node build.mjs
```

`build.mjs` concatenates `src/backend/` in dependency order, wraps `src/frontend/js/` in one IIFE, concatenates `src/frontend/styles/` in cascade order, and embeds everything into `worker.js`. It also writes `dist/app.js` and `dist/app.css` and syntax-checks the frontend bundle. Deploy `worker.js` again afterwards; the deployed file stays a single self-contained script.
