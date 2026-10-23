# ARC LIB MANAGER — Requirements

## Purpose

ARC LIB MANAGER is a Cloudflare-hosted control panel for distributing per-user
Android `.so` library configurations to an existing native client.

The native client sends a **unique key** plus an Android **package name** and
receives only the `libname` and `url` belonging to the key owner's matching app
record. Users never choose a user id; the server resolves the user from the key.

## Roles

| Role | Capabilities |
| --- | --- |
| `user` | Own dashboard, own apps (CRUD), max 2 active keys, own password, own activity |
| `professor` | Everything a user can do, plus all users, referrals, suspensions, key revocation, audit inspection |

Authorization is always enforced in the Worker. Hidden frontend controls are
never treated as a security boundary.

## Registration

- Username + password + **required** referral code.
- Usernames are unique (case-insensitive).
- Passwords are never stored in plaintext.
- Referral code must exist, be `active`, not expired, and have remaining slots.
- Referral usage is reserved atomically; a failed registration releases the slot.
- A private user panel is created automatically (the user row itself).
- The professor account is created by the first `admin` / `admin123` login on
  an empty database (unless `ALLOW_DEFAULT_PROFESSOR=false`), or through the
  setup-token endpoint/script. The bootstrap password must be changed
  immediately and the bootstrap flag disabled afterward.

## Apps

Fields: `app_name` (optional), `package_name` (required), `url` (required),
`lib_name` (required). Package names are validated and unique per user.
Only the owner can read or mutate an app. Deleting an app removes it from
resolution immediately.

## Unique keys

- Maximum **2 active** keys per user, enforced atomically in SQLite/D1.
- Keys are generated with the platform CSPRNG.
- A SHA-256 hash (plus optional server pepper) verifies keys; a copyable copy is
  stored separately and sealed with AES-GCM when a vault secret is configured.
- List APIs expose a prefix, a `can_copy` flag, and a reveal endpoint that
  returns the owner's full key.
- Revocation and deletion are immediate; revoked or deleted keys stop resolving.
- `last_used_at` is updated on successful resolution (throttled to once/minute).

## Professor

- User search, pagination, status, app/key counts, referral code, timestamps.
- Suspend/reactivate users (suspension destroys sessions and blocks resolution).
- Revoke every active key for a user.
- Per-user audit history.
- Referral creation, limits, expiry, enable/disable/revoke, default code,
  registrations used/remaining, and the list of users who joined with a code.
- Exactly one default referral code is enforced by a partial unique index.

## Native API

Primary endpoint:

```
POST /api/v1/resolve/{unique_code}
Content-Type: application/json

{"pkg":"com.example.game"}
```

Success (HTTP 200):

```json
{"success":true,"libname":"libarc.so","url":"https://cdn.example.com/libarc.so"}
```

Errors use `{"success":false,"error":"CODE"}` with appropriate status codes:
`INVALID_OR_REVOKED_KEY` (401), `ACCOUNT_SUSPENDED` (403),
`PACKAGE_NOT_REGISTERED` (404), `APP_DISABLED` (403), `RATE_LIMITED` (429),
`BAD_REQUEST` (400).

Additional supported forms:

- `POST /api/v1/resolve` with `Authorization: Bearer <key>` and `{"pkg":...}`
  (keys are not placed in a query string).
- `POST /api/v1/compat/{key}?pkg=...` compatibility route.
- `POST /{key}|pkg=` root compatibility route (original `.so` shape); the
  package may be supplied as `pkg` in the JSON body, a form field, or a query
  parameter.

Legacy `/connect/<code>` panel paths are not part of this API; existing native
hooks must target one of the forms above with an `ARC-...` key.

## Key file (`/sdcard/Download/key.txt`)

The website cannot write to an Android device filesystem or clipboard. The user
copies a generated key from the panel and saves it as `/sdcard/Download/key.txt`
with a file manager, or an Android-side component does it. The server validates
the key on every resolve request regardless of how the native client stored it.

## Security requirements implemented

- PBKDF2-HMAC-SHA256 password hashing (WebCrypto; Argon2id/bcrypt are not
  available natively in Workers) with configurable iterations and optional pepper.
- Random 256-bit session tokens, only hashes stored, HttpOnly/SameSite cookies.
- Double-submit CSRF token required for authenticated mutations.
- Origin check for browser mutations.
- D1-backed fixed-window rate limits for login, registration, setup, and resolve.
- Parameterized SQL everywhere.
- Audit log with safe metadata (no passwords, keys, cookies, or raw IPs).
- URL scheme/credential validation; the server never fetches user URLs.
- Request body limits, generic 500 responses, security headers.
- No secrets in frontend code; all secrets come from Worker env vars.

## Out of scope / limitations

- A copied key can be reused by whoever holds it. Device binding is a separate
  feature and is not implemented.
- The website cannot create or modify `/sdcard/Download/key.txt` directly.
- Email verification/password reset is not part of this specification.
- Referral codes are stored in plaintext because the professor must display and
  share them and the registration page prefills the default code. They are
  invite codes, not secret credentials.
