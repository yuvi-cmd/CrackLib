-- CrackLib panel schema (D1). NOTE: worker khud auto-apply karta hai
-- (ensureSchemaOnce) — manual run OPTIONAL hai. Apply: wrangler d1 execute crack --file=schema.sql

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  username TEXT NOT NULL UNIQUE,
  pass_hash TEXT NOT NULL,
  pass_salt TEXT NOT NULL,
  ref_code TEXT NOT NULL UNIQUE,
  referred_by INTEGER,
  blocked INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS user_urls (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  panel_url TEXT NOT NULL DEFAULT '',
  endpoints TEXT NOT NULL DEFAULT '["/connect","/server","/api/verify","/api.php","/api/license"]',
  target TEXT NOT NULL DEFAULT '',
  refresh INTEGER NOT NULL DEFAULT 300,
  updated_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS pkgs (
  pkg TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS hits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  pkg TEXT NOT NULL DEFAULT '',
  ip TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS keys (
  k TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT 'key',
  created_at INTEGER NOT NULL
);

-- Per-user loaders: jitne chahe (loader/lib name + pkg + url each).
-- pkg UNIQUE sirf per-user hai: same APK par alag users apne loaders rakh
-- sakte hain (clash-proof). Bina-key request par pkg multi-match ho to
-- server DENY karta hai (galat URL kabhi serve nahi hota).
CREATE TABLE IF NOT EXISTS loaders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT 'Default',
  pkg TEXT NOT NULL,
  url TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  UNIQUE(user_id, pkg)
);

-- Admin referral codes (duration + default). owner NULL = admin code.
CREATE TABLE IF NOT EXISTS refcodes (
  code TEXT PRIMARY KEY,
  owner_user_id INTEGER,
  duration_days INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER NOT NULL DEFAULT 0,
  is_default INTEGER NOT NULL DEFAULT 0,
  max_uses INTEGER NOT NULL DEFAULT 0,
  uses INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

-- One-time migration: purane pkgs + panel_url -> loaders (safe re-run).
INSERT INTO loaders (user_id,name,pkg,url,created_at)
  SELECT p.user_id, p.pkg, p.pkg, IFNULL(u.panel_url,''), strftime('%s','now')
  FROM pkgs p LEFT JOIN user_urls u ON u.user_id=p.user_id
  WHERE NOT EXISTS (SELECT 1 FROM loaders l WHERE l.pkg=p.pkg);
DROP TABLE IF EXISTS pkgs;

CREATE INDEX IF NOT EXISTS idx_hits_user ON hits(user_id, id DESC);
CREATE INDEX IF NOT EXISTS idx_hits_time ON hits(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_loaders_user ON loaders(user_id);
CREATE INDEX IF NOT EXISTS idx_loaders_pkg ON loaders(pkg);
