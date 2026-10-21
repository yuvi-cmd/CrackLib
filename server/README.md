# CRACK Panel Server (Cloudflare Worker + D1)

Panel-first multi-tenant system for the universal Android lib (`libarc.so`).
One website: **Professor** (owner, auto-seeded login `admin` / `admin123`)
creates tenants; users register into a tenant with its **code**, add **apps**
(pkg + replace URL + optional lib name) and paste their device **UUID**;
the universal `.so` then resolves everything itself via one check call.

## Deploy (one database, auto-run SQL)

Database already provisioned: binding `DB`, database `crack`,
id `73b1cbfa-de78-4cef-bade-f1a781786581` (see `wrangler.toml`).

```bash
cd server
npm i -g wrangler
wrangler d1 migrations apply crack --remote   # 0001_init.sql auto-run (drops old tables, creates new schema)
wrangler deploy                               # worker + panel (GET /)
```

After deploy, first `GET /api/v1/health` seeds the Professor account
(`admin` / `admin123`) together with the system tenant
(`Professor (system)`, limit 50, cannot be deleted).

## Roles

- **Professor** — owns every tenant, full panel: Overview / Tenants / Users /
  Apps / Devices / Settings, plus the user-level tabs (Home / Apps / Devices /
  Settings). Can reset any user's password, delete users, change a tenant's
  register limit / read-only switch, delete tenants (cascade).
- **User** — self-registers via `Register` using a **tenant code** (read-only;
  codes are generated only inside the Professor's Tenants tab). Blocked with
  `TENANT_READ_ONLY` or `LIMIT_REACHED` when applicable. Owns own Apps +
  Devices + password.

## Device → app mapping flow

1. Put `libarc.so` in an APK and run it once:
   - the lib writes `arc_state.json` (app-private) with a fixed 32-hex
     `installation_id`,
   - publishes `Download/serial.txt` containing `installation_id=<uuid>`.
2. The user pastes that UUID in the panel (`Devices` tab → Add Device).
3. The lib then POSTs:

```
POST /api/v1/check            {"installation_id": "<32 hex>", "package_name": "com.user.app"}
-> 200 {"success":true,"found":true,"enabled":true,
        "replace_url":"https://...","lib_name":"libnative.so"}
```

Rules: UUID ownership = **last syncer wins**; when the app exists but is
disabled the answer is `found:false (`no-app-match`)`; unknown UUID →
`device-not-registered`; the record flips `pending` → `active` on first hit;
`last_pkg` is recorded. **lib_name comes from the server** — the hook engine
takes its curl target lib from this field.

Override the built-in main-server URL by shipping
`Download/arc_config.json` with `{"main_server_url": "https://<your-worker>"
}` (https only in production).

## Endpoints

- `GET /` panel (blue/white, mobile-first), `GET /panel.css`, `GET /panel.js`
- `GET /api/v1/health`
- `POST /api/v1/check` (device, no auth)
- `POST /api/v1/auth/register | login | logout` (cookie `aris_session`)
- Session: `GET /api/v1/me`, password change `POST /api/v1/settings/password`
- Personal: `/api/v1/apps` GET/POST, `/api/v1/apps/:id` PATCH/DELETE,
  `/api/v1/devices` GET/POST (multi-UUID ok), `/api/v1/devices/:id` DELETE,
  `GET /api/v1/audit/mine`
- Professor: `GET /api/v1/prof/overview`,
  `/api/v1/prof/tenants` GET/POST, `PATCH|DELETE /api/v1/prof/tenants/:id`,
  `GET /api/v1/prof/tenants/:id/details`, `GET /api/v1/prof/users`,
  `PATCH /api/v1/prof/users/:id/password`, `DELETE /api/v1/prof/users/:id`,
  `GET /api/v1/prof/apps|devices|audit`

## Structure (minimal)

- `worker.js` — ONE file = API + panel (HTML/CSS/JS embedded). Ye hi website hai.
- `wrangler.toml` — deploy config (binding `DB` → database `crack`).
- `migrations/0001_init.sql` — schema; `wrangler d1 migrations apply crack --remote` auto-run karta hai.

## Security notes

- Passwords: PBKDF2-SHA256 (210k iters), session tokens stored as SHA-256,
  HttpOnly SameSite=Lax cookie. Usernames lowercase `^[a-z0-9_]{3,32}$`,
  `admin` reserved.
- `/api/v1/check` is intentionally public (like the app store): it only leaks
  "is this device+pkg allowed on this tenant", rate-limited 240/min/IP.
- All replace URLs are https-only enforced server-side **and** in the lib.
