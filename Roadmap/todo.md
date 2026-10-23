# ARC LIB MANAGER — Roadmap

Status legend: `[ ]` pending, `[~]` in progress, `[x]` done and verified.

## Phase 0 — Discovery

- [x] Inspect the existing repository (Android JNI project + legacy untracked portal)
- [x] Preserve legacy portal outside the repository for reference
- [x] Write requirements, architecture, database and API docs

## Phase 1 — Setup and migrations

- [x] package.json / wrangler.toml / Tailwind setup
- [x] `.env.example`, `.dev.vars.example`, `.gitignore`
- [x] Forward-only D1 migration `0002_arc_lib_manager.sql`

## Phase 2 — Auth and RBAC

- [x] PBKDF2 password hashing + verification
- [x] Sessions (hashed tokens, cookies, CSRF, origin check)
- [x] Setup-token professor provisioning
- [x] Login/register/logout/me/password change
- [x] Role enforcement middleware

## Phase 3 — Referrals

- [x] Secure code generation
- [x] Atomic registration reservation + release on failure
- [x] Limits, expiry, status, default (single default enforced by index)
- [x] Professor referral CRUD + users-per-code

## Phase 4 — Dashboard and apps

- [x] Overview stats and recent activity
- [x] Apps CRUD with ownership checks, validation, duplicate prevention
- [x] UI: app table, create/edit modal, delete confirmation

## Phase 5 — Keys

- [x] CSPRNG key generation, hash verification, copyable key vault
- [x] Atomic max-2-active enforcement
- [x] Revoke, delete + last-used tracking
- [x] UI: keys tab, repeat copy, revoke/delete confirmation

## Phase 6 — Professor panels

- [x] Users search/pagination/detail/counts
- [x] Suspend/reactivate/revoke keys/session invalidation
- [x] Referral panel UI
- [x] Audit inspection per user

## Phase 7 — Native integration

- [x] `POST /api/v1/resolve/:code`
- [x] Bearer variant and compatibility routes (including `/{key}|pkg=`)
- [x] Rate limits, no-store, safe errors
- [x] Document `key.txt` workflow and limitations
- [ ] On-device verification with the merged native client

## Phase 8 — Security and tests

- [x] Unit tests (validation, crypto, keys, referrals)
- [x] In-memory D1-compatible Worker end-to-end test
- [x] Automated live API integration test script
- [x] Input size limits, security headers, audit redaction
- [x] Fix issues found by tests
- [ ] Run the live integration test against the deployment

## Phase 9 — UI polish

- [x] Premium light responsive dashboard, sidebar + mobile bottom nav
- [x] Cards, tables, search, pagination, toasts, modals, empty/loading states
- [x] IST date rendering
- [x] DOM smoke test (login, apps, keys, professor panels) via `linkedom`
- [ ] Real-browser smoke test against the deployed Worker

## Phase 10 — Docs and deployment

- [x] README with Termux steps
- [x] API/database/architecture docs
- [x] Deployment commands and environment variables
- [ ] Back up the live D1 database
- [ ] Apply D1 migration `0002` to production
- [ ] Set Worker secrets and deploy
- [ ] Create the production professor account
- [ ] Commit and push (pending user confirmation/token rotation)
