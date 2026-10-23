# ARC LIB MANAGER — Architecture

## Stack decision

| Concern | Choice |
| --- | --- |
| Runtime | Cloudflare Worker (ES modules), JavaScript only |
| API | Worker routes under `/api/*` |
| Frontend | Static single-page app (vanilla JS) served by Workers Static Assets |
| Styling | Tailwind CSS compiled to a static stylesheet |
| Database | Cloudflare D1 (`DB` binding, database `crack`) |
| Sessions | Server-side sessions in D1 + HttpOnly cookie |
| Password hashing | PBKDF2-HMAC-SHA256 via WebCrypto |
| Deployment | Wrangler, D1 migrations |

### Why not Next.js

Next.js on Cloudflare requires OpenNext or `@cloudflare/next-on-pages`, a Node
build toolchain and Workers-specific adapters. The target development
environment is Android Termux; minimising native/Node dependencies keeps the
project deployable there. The specification allows a compatible JavaScript
implementation if the reason is documented. This repository uses the native
Workers runtime plus static assets, which is the most Cloudflare-compatible
architecture and keeps the API and UI in one deployable unit.

`wrangler dev` and Miniflare need the `workerd` binary, which has no Android
arm64 build. On Termux, build the CSS and run the Node test suite locally, then
deploy from a supported machine (or use the Cloudflare dashboard/API). The
in-memory Worker test under `test/worker.test.mjs` exercises the real fetch
handler and routes against a D1-compatible SQLite adapter.

## Runtime layout

```
Browser ──> Worker (Assets binding + API router)
                │
                ├─ /api/*        Worker handlers
                ├─ /{key}|pkg=   .so compatibility route
                └─ everything    env.ASSETS (SPA fallback: index.html)
                                   │
                                   └─ D1 (DB)
```

`wrangler.toml` uses `run_worker_first = true` so the Worker can intercept the
legacy `.so` path before the SPA fallback. Static responses are returned by
`env.ASSETS.fetch(request)` with security headers added.

## Backend modules

```
src/index.js            entry, API router, assets proxy, scheduled cleanup
src/routes/*.js         auth, setup, me, apps, keys, professor, resolve
src/lib/crypto.js       random tokens, PBKDF2, SHA-256, constant-time compare
src/lib/validate.js     username/password/package/URL/lib/app-name validation
src/lib/http.js         JSON responses, body parsing, cookies, errors
src/lib/session.js      session creation/loading/destruction, CSRF, RBAC
src/lib/rate-limit.js   D1 fixed-window limiter
src/lib/audit.js        safe audit-log writer
src/lib/referrals.js    code generation, atomic reservation
src/lib/keys.js         key generation, hashing, format checks
```

### Request pipeline

1. `handleApi` normalises the path and finds a route.
2. Body size is limited; JSON/form bodies are parsed safely.
3. Public routes may apply a rate limit.
4. Protected routes load the session by hashing the cookie token and joining the
   user row. Suspended users are rejected.
5. Mutations require `X-CSRF-Token` equal to the session's CSRF token and a
   same-origin `Origin` when the header is present.
6. Role checks run before the handler (`professor` routes require that role).
7. Handlers use parameterised D1 queries and return JSON; `ApiError` maps to a
   stable error code and HTTP status.
8. Audit entries are written for security-sensitive actions.

## Atomicity

- **Referral reservation** is a single conditional `UPDATE ... RETURNING`. If
  the insert of the user fails, the reservation is released by a compensating
  update.
- **Key limit** is a conditional `INSERT ... SELECT ... WHERE (count < 2)`;
  `meta.changes === 0` means the limit was reached.
- **Default referral** clearing and setting run in a D1 `batch` (transaction).
- Sessions and rate limits are independent rows with unique keys.

## Security model

- The native client never supplies a user id. The key hash is the only lookup
  path.
- Cross-user access to apps/keys/sessions is prevented by `user_id` predicates
  and 404 responses (no existence oracle).
- Professor endpoints require `role = 'professor'` server-side.
- Login and registration always hash passwords; only hashes are stored.
- Raw keys are returned only once (on generation). The DB stores hashes.
- Audit metadata is explicitly constructed; secrets never enter it.
- Resolve responses are `Cache-Control: no-store`.
- No permissive CORS is configured.

## Time handling

All timestamps are stored as UTC ISO-8601 strings. The dashboard formats them
with `Intl.DateTimeFormat` using `Asia/Kolkata` (IST).

## Error model

```json
{"success":false,"error":"STABLE_CODE","message":"Human readable"}
```

Unexpected exceptions return `INTERNAL_ERROR` (500) without stack traces.
