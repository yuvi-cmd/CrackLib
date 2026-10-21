-- ============================================================================
-- 0001_init.sql — CRACK portal schema (automation: wrangler d1 migrations)
-- Applied BEFORE worker deploy (tenant dir has no IDOR).
-- NOTE: easily re-runnable; drops the earlier portal set + stale tables.
-- ============================================================================

DROP TABLE IF EXISTS audit_logs;
DROP TABLE IF EXISTS used_nonces;
DROP TABLE IF EXISTS enrollment_challenges;
DROP TABLE IF EXISTS installation_credentials;
DROP TABLE IF EXISTS installations;
DROP TABLE IF EXISTS app_settings;
DROP TABLE IF EXISTS panel_sessions;
DROP TABLE IF EXISTS panel_users;
DROP TABLE IF EXISTS devices;
DROP TABLE IF EXISTS sessions;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS tenants;
DROP TABLE IF EXISTS apps;

-- Professor (role professor) has a personal 'system' tenant so that all app /
-- device flows run identically; users (role user) join a tenant via code.
CREATE TABLE tenants (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  register_limit INTEGER NOT NULL DEFAULT 25,
  read_only INTEGER NOT NULL DEFAULT 0,
  is_default INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  tenant_id TEXT,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('professor','user')),
  active INTEGER NOT NULL DEFAULT 1,
  is_enabled INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_users_tenant ON users(tenant_id);

CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX idx_sessions_user ON sessions(user_id);

CREATE TABLE apps (
  id TEXT PRIMARY KEY,
  tenant_id TEXT,
  user_id TEXT NOT NULL,
  pkg_name TEXT NOT NULL,
  lib_name TEXT DEFAULT '',
  replace_url TEXT NOT NULL,
  is_enabled INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (user_id, pkg_name)
);
CREATE INDEX idx_apps_user ON apps(user_id);
CREATE INDEX idx_apps_tenant ON apps(tenant_id);

-- Device registry: installation_id == UUID written to Download/serial.txt.
-- Ownership = the user who last synced this UUID (later sync wins).
CREATE TABLE devices (
  id TEXT PRIMARY KEY,
  installation_id TEXT NOT NULL UNIQUE,
  tenant_id TEXT,
  user_id TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  last_pkg TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_devices_tenant ON devices(tenant_id);
CREATE INDEX idx_devices_user ON devices(user_id);

CREATE TABLE audit_logs (
  id TEXT PRIMARY KEY,
  tenant_id TEXT,
  user_id TEXT,
  event_type TEXT NOT NULL,
  event_status TEXT NOT NULL,
  detail TEXT DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX idx_audit_tenant ON audit_logs(tenant_id);

-- auto-schema bookkeeping (worker stamps this on boot)
CREATE TABLE IF NOT EXISTS worker_meta (
  k TEXT PRIMARY KEY,
  v TEXT NOT NULL
);
INSERT OR REPLACE INTO worker_meta VALUES ('schema_v','5');
