# ARC LIB MANAGER — API

Base URL: your Worker origin. All JSON responses include
`Content-Type: application/json`. Session APIs use cookies; state-changing
session requests require `X-CSRF-Token` (value from the `arc_csrf` cookie or
the login/register/me response).

## Public

### GET /api/public/config

```json
{
  "success": true,
  "brand": "ARC LIB MANAGER",
  "max_active_keys": 2,
  "default_referral_code": "ARC-ABCD1234",
  "default_referral_valid": true
}
```

`default_referral_code` is `null` when no default is configured. If it is
prefilled but no longer valid, registration returns `INVALID_REFERRAL`.

### POST /api/auth/register

```json
{"username":"neo","password":"Str0ngPass!","referral_code":"ARC-ABCD1234"}
```

Success `201`:

```json
{"success":true,"user":{"id":2,"username":"neo","role":"user"},
 "csrf_token":"...","max_active_keys":2}
```

Also sets `arc_session` (HttpOnly) and `arc_csrf` cookies.

Errors: `400 VALIDATION_ERROR`, `400 INVALID_REFERRAL`, `409 USERNAME_TAKEN`,
`429 RATE_LIMITED`.

### POST /api/auth/login

```json
{"username":"neo","password":"Str0ngPass!"}
```

Sets cookies; returns user + `csrf_token`. Errors:
`401 INVALID_CREDENTIALS`, `403 ACCOUNT_SUSPENDED`, `429 RATE_LIMITED`.

### POST /api/setup/professor

Header: `X-Setup-Token: <PROFESSOR_SETUP_TOKEN>`

```json
{"username":"professor","password":"..."}
```

Only works while no professor exists. Returns `201`. Errors:
`403 SETUP_CLOSED`, `403 INVALID_SETUP_TOKEN`, `503 SETUP_DISABLED`.

## Session (cookie auth)

### POST /api/auth/logout
CSRF required. Destroys the current session and clears cookies.

### GET /api/auth/me
Returns `{success,user:{id,username,role,created_at},csrf_token,
max_active_keys}` or `401`.

### GET /api/me/overview
Returns counts (apps, active/revoked keys), account creation time, and recent
activity entries belonging to the session user.

### POST /api/me/password
CSRF required.

```json
{"current_password":"...","new_password":"..."}
```

Revokes all other sessions and keeps the current one.

### GET /api/me/activity?page=1&limit=20

## Apps (owner only)

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/apps?q=&page=&limit=` | List own apps |
| POST | `/api/apps` | Create |
| GET | `/api/apps/:id` | Detail |
| PUT | `/api/apps/:id` | Update |
| DELETE | `/api/apps/:id` | Delete |

Create/update body:

```json
{"app_name":"My Game","package_name":"com.example.game",
 "url":"https://cdn.example.com/libarc.so","lib_name":"libarc.so"}
```

Validation: package must match Android package syntax; URL must be `https`
unless `ALLOW_HTTP_URLS=true` (the included `wrangler.toml` enables it for
native clients), must not contain credentials, and must not point to a private
IP literal unless `ALLOW_PRIVATE_URLS=true` (also enabled in `wrangler.toml`
for LAN targets). A URL without a scheme gets `https://` automatically. A lib
name may be a path; only the file name is stored, and `.so` is appended if
missing. Duplicate package per user → `409`.

## Keys (owner only)

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/keys` | List keys (prefix/status/timestamps + `can_copy`) |
| POST | `/api/keys` | Generate (returns the full key) |
| POST | `/api/keys/:id/revoke` | Revoke |
| POST | `/api/keys/:id/reveal` | Return the full key for copying |
| DELETE | `/api/keys/:id` | Delete key (active or revoked) |

```json
{"success":true,"key":{"id":1,"key":"ARC-...","key_prefix":"ARC-AbCd","created_at":"..."}}
```

List items include `can_copy: true` when the server has copyable key material.
`reveal` returns `{"success":true,"key":{"id":1,"key":"ARC-..."}}`; keys created
before copy support return `409 KEY_NOT_STORED` and should be deleted and
regenerated. Deleting an active key frees a slot immediately.

Limit: third active key → `409 KEY_LIMIT_REACHED`.

## Professor (`role=professor`, otherwise 403)

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/professor/users?q=&page=&limit=` | List users with counts |
| GET | `/api/professor/users/:id` | User detail, associated apps, and keys |
| GET | `/api/professor/users/:id/audit?page=` | Audit history |
| POST | `/api/professor/users/:id/suspend` | Suspend + kill sessions |
| POST | `/api/professor/users/:id/reactivate` | Reactivate |
| POST | `/api/professor/users/:id/revoke-keys` | Revoke all active keys |
| GET | `/api/professor/referrals?page=` | List referrals |
| POST | `/api/professor/referrals` | Create |
| PATCH | `/api/professor/referrals/:id` | Edit description/limit/expiry |
| POST | `/api/professor/referrals/:id/enable` | Enable |
| POST | `/api/professor/referrals/:id/disable` | Disable |
| POST | `/api/professor/referrals/:id/revoke` | Revoke |
| POST | `/api/professor/referrals/:id/default` | Set as default |
| DELETE | `/api/professor/referrals/default` | Clear default |
| GET | `/api/professor/referrals/:id/users` | Users registered with code |

Create referral body:

```json
{"description":"Batch A","account_limit":10,"expires_at":"2026-12-31T00:00:00.000Z"}
```

## Native client

### POST /api/v1/resolve/:unique_code

```json
{"pkg":"com.example.game"}
```

Success:

```json
{"success":true,"libname":"libarc.so","url":"https://cdn.example.com/libarc.so"}
```

### POST /api/v1/resolve

Header `Authorization: Bearer ARC-...`, body `{"pkg":"..."}`.

Body-key form for a universal `.so` (package + unique key in one request):

```json
{"key":"ARC-...","pkg":"com.example.game"}
```

`key`, `unique_key`, and `unique_code` are accepted. A path key or Bearer
header takes precedence. The server hashes the key, finds its owner, and looks
up the package only for that owner before returning `libname` and `url`.

### Compatibility

- `POST /api/v1/compat/:unique_code` with package in body/form/query.
- `POST /{unique_code}|pkg=` — original `.so` shape. The inline `pkg` value is
  used when no body/query package is present. Package priority: JSON body
  `pkg`, form field `pkg`, query `pkg`, inline path.

The key is looked up by hash, the user must be `active`, the package must exist
for that user, and the app must be `active`. Responses are `no-store`.

### cURL example

```bash
curl -X POST https://your-worker.workers.dev/api/v1/resolve/ARC-XXXX \
  -H 'content-type: application/json' \
  -d '{"pkg":"com.example.game"}'
```

## Error codes

`BAD_REQUEST`, `VALIDATION_ERROR`, `AUTH_REQUIRED`, `INVALID_CREDENTIALS`,
`FORBIDDEN`, `ACCOUNT_SUSPENDED`, `INVALID_OR_REVOKED_KEY`,
`PACKAGE_NOT_REGISTERED`, `APP_DISABLED`, `USERNAME_TAKEN`, `INVALID_REFERRAL`,
`KEY_LIMIT_REACHED`, `DUPLICATE_PACKAGE`, `NOT_FOUND`, `RATE_LIMITED`,
`SETUP_CLOSED`, `SETUP_DISABLED`, `INVALID_CURRENT_PASSWORD`,
`REFERRAL_NOT_USABLE`, `PAYLOAD_TOO_LARGE`, `METHOD_NOT_ALLOWED`,
`INTERNAL_ERROR`. Every error also includes a human-readable `message`; do not
parse the message as an API contract.
