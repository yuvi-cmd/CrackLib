# CrackLib · Premium Panel

A single-file Cloudflare Worker website with a hand-written premium UI, a small JSON backend and **automatic D1 schema creation**. No framework, no build step required to deploy (the built `worker.js` is committed).

## What is inside

- `worker.js` — the complete deployable Worker: UI, API and auto-SQL in one file.
- `src/backend.js` — backend source (routes, auth, D1 schema, resolve API).
- `src/app.css` — premium dark UI, fully hand-written.
- `src/app.js` — frontend SPA (hash routing, modals, toasts, no dependencies).
- `src/index.html` — app shell.
- `build.mjs` — embeds the three frontend files into `worker.js`.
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

- creates `referral_codes`, `users`, `sessions`, `user_keys`, `apps`, `audit_logs`, `rate_limits` with `CREATE TABLE IF NOT EXISTS`;
- adds the `key_value` column to older `user_keys` tables when missing;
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

## Native client API

| Method | Path | Notes |
| --- | --- | --- |
| `POST` | `/api/v1/resolve` | `Authorization: Bearer ARC-...` + `{ "pkg": "com.example.game" }` |
| `POST` | `/api/v1/resolve/:key` | key in the path |
| `POST` | `/api/v1/compat/:key` | compatibility route |
| `POST` | `/:key\|pkg=com.example.game` | legacy inline path |

Successful response:

```json
{ "success": true, "libname": "libarc.so", "url": "https://example.com/libarc.so" }
```

Errors use `{ "success": false, "error": "CODE", "message": "..." }`.

## App validation

- Package: at least two dot-separated segments, each starting with a letter (`com.example.game`).
- Library: a filename ending in `.so`; `.so` is added automatically.
- URL: HTTPS by default; HTTP and private/LAN hosts are allowed because the native client may use them. Set `ALLOW_HTTP_URLS=false` / `ALLOW_PRIVATE_URLS=false` to lock this down.

## Security notes

- Passwords use PBKDF2-SHA256 (100,000 iterations by default).
- Sessions are HttpOnly, SameSite=Lax cookies; CSRF tokens are required for writes.
- Set `KEY_VAULT_SECRET` (or reuse the old `KEY_PEPPER`) before generating production keys.
- Change `admin/admin123` immediately. Set `ALLOW_DEFAULT_PROFESSOR=false` after creating your own professor to stop bootstrap creation.
- Set `PROFESSOR_SETUP_TOKEN` if you want the one-time `/api/setup/professor` endpoint instead of the default account.

## Tests

From the repository root:

```bash
node test-local.mjs   # backend + auto SQL (in-memory D1)
node test-ui.mjs      # DOM rendering (linkedom)
node test-compat.mjs  # existing legacy schema/data compatibility
```

Run `npm install --ignore-scripts --no-bin-links` once for `linkedom`, then `npm test`. `test-ui.mjs` uses `linkedom` from `node_modules`;
`test-compat.mjs` embeds a legacy schema and hash helper so it proves the
Worker can run against an existing database without any old source files.

## Rebuild

After editing the files in `src/`:

```bash
node build.mjs
```

Then deploy `worker.js` again. The source files are kept separate for readability; the deployed file stays a single self-contained script.
