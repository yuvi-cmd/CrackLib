# ARC LIB MANAGER — Database

Cloudflare D1 (SQLite). Binding: `DB`. Database name: `crack`.

## Migration notes

`migrations/0001_init.sql` is the legacy portal migration. It is kept in place
because D1 records applied migration filenames. `migrations/0002_arc_lib_manager.sql`
is forward-only: it removes the legacy tables and creates the ARC LIB MANAGER
schema, so it works both on a fresh database (after 0001) and on a database
where 0001 was already applied.

Back up a live database first, because `0002` drops the legacy tables:

```bash
npm run wrangler -- d1 export crack --remote --output backup-before-0002.sql
npm run db:migrate:local
npm run db:migrate:remote
```

On Termux, use `npm run test:worker` instead of local D1; `workerd` is not
available for Android arm64.

## Tables

### users

| Column | Type | Notes |
| --- | --- | --- |
| id | INTEGER PK | Auto increment |
| username | TEXT | `COLLATE NOCASE`, unique index |
| password_hash | TEXT | PBKDF2 string, never plaintext |
| role | TEXT | `user` / `professor` |
| status | TEXT | `active` / `suspended` |
| referral_code_id | INTEGER FK | `referral_codes(id)` `ON DELETE SET NULL` |
| created_at, updated_at | TEXT | UTC ISO-8601 |

Indexes: `idx_users_username` unique on `username COLLATE NOCASE`; `idx_users_one_professor` unique partial index on `role = 'professor'` (one professor account).

### referral_codes

| Column | Type | Notes |
| --- | --- | --- |
| id | INTEGER PK | |
| code | TEXT | unique, case-insensitive, displayed to professor |
| description | TEXT | optional |
| account_limit | INTEGER | >= 1 |
| registrations_used | INTEGER | >= 0, <= account_limit |
| expires_at | TEXT | nullable UTC ISO |
| status | TEXT | `active` / `disabled` / `revoked` |
| is_default | INTEGER | 0/1 |
| created_by | INTEGER FK | professor id |
| created_at, updated_at | TEXT | |

Indexes: unique `code`, unique partial index on `is_default = 1` (one default).

Referral codes are not secrets: the professor shares them and the registration
page prefills the default. Only the professor can create/modify them.

### sessions

| Column | Type | Notes |
| --- | --- | --- |
| id | TEXT PK | SHA-256 of the session token |
| user_id | INTEGER FK | `ON DELETE CASCADE` |
| csrf_token | TEXT | double-submit token |
| created_at, expires_at | TEXT | |
| user_agent | TEXT | truncated |
| ip_hash | TEXT | SHA-256 of IP + optional pepper |

Indexes: `user_id`, `expires_at`.

### user_keys

| Column | Type | Notes |
| --- | --- | --- |
| id | INTEGER PK | |
| user_id | INTEGER FK | `ON DELETE CASCADE` |
| key_hash | TEXT | unique SHA-256 + optional pepper |
| key_prefix | TEXT | display only |
| key_value | TEXT | copyable key, AES-GCM sealed when a vault/pepper secret is set |
| status | TEXT | `active` / `revoked` |
| created_at, revoked_at, last_used_at | TEXT | |

Index: `(user_id, status)`.

### apps

| Column | Type | Notes |
| --- | --- | --- |
| id | INTEGER PK | |
| user_id | INTEGER FK | `ON DELETE CASCADE` |
| app_name | TEXT | optional display label |
| package_name | TEXT | `COLLATE NOCASE` |
| url | TEXT | validated https URL |
| lib_name | TEXT | e.g. `libarc.so` |
| status | TEXT | `active` / `disabled` |
| created_at, updated_at | TEXT | |

Unique index: `(user_id, package_name)` case-insensitive.

### audit_logs

| Column | Type | Notes |
| --- | --- | --- |
| id | INTEGER PK | |
| actor_user_id | INTEGER FK | `ON DELETE SET NULL` |
| action | TEXT | e.g. `app.create` |
| target_type, target_id | TEXT | |
| created_at | TEXT | |
| safe_metadata | TEXT | JSON, no secrets |

Indexes: `(actor_user_id, created_at DESC)`, `(created_at DESC)`.

### rate_limits

| Column | Type | Notes |
| --- | --- | --- |
| bucket | TEXT PK | e.g. `login:ip:<hash>` |
| count | INTEGER | |
| window_start | INTEGER | Unix seconds |

A scheduled Worker trigger prunes rate-limit rows older than 24 hours,
expired sessions, and audit entries older than one year.

## Deletion rules

- Deleting a user (not exposed in the UI) cascades keys, apps, sessions;
  audit actor becomes NULL.
- Users/apps/keys are normally soft-managed: apps can be deleted, keys revoked
  or deleted, users suspended.
- Referral codes are never hard-deleted; they are disabled/revoked to preserve
  registration history.

## Transactions / atomic operations

- `UPDATE referral_codes SET registrations_used = registrations_used + 1
  WHERE ... AND registrations_used < account_limit RETURNING ...`
- `INSERT INTO user_keys ... SELECT ... WHERE (SELECT COUNT(*) ...) < 2`
- `env.DB.batch()` for clearing/setting the single default referral code.

## Hashing choices

- Passwords: `pbkdf2_sha256$<iterations>$<salt_b64url>$<hash_b64url>`.
- Session tokens: 32 random bytes, stored as SHA-256 hex.
- API keys: `ARC-` + 32 base64url chars, verified with SHA-256 hex of
  `KEY_PEPPER + key` when a pepper is configured. A copy for the owner's
  "copy key" action is stored in `key_value`, sealed with AES-GCM when
  `KEY_VAULT_SECRET` (or `KEY_PEPPER`) is configured.

## Automatic initialization

A fresh/empty D1 database is initialized by the Worker on the first API
request. The initializer uses only `CREATE TABLE/INDEX IF NOT EXISTS`, so it
does not delete data. If legacy tables exist, conflicting tables (`users`,
`sessions`, `apps`, `audit_logs`) are renamed to `legacy_*` and preserved
before the new schema is created. Existing databases also get the
`user_keys.key_value` column automatically. The destructive `0002` migration is
only for an intentional clean reset.
