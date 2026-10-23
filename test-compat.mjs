import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import worker from "./worker.js";

const encoder = new TextEncoder();

function bytesToHex(bytes) {
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function sha256Hex(value) {
  return bytesToHex(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
}

function base64Url(bytes) {
  let binary = "";
  for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hashPassword(password, env = {}) {
  const iterations = 10000;
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const pepper = env.PASSWORD_PEPPER ? `:${env.PASSWORD_PEPPER}` : "";
  const key = await crypto.subtle.importKey("raw", encoder.encode(password + pepper), "PBKDF2", false, ["deriveBits"]);
  const derived = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256);
  return `pbkdf2_sha256$${iterations}$${base64Url(salt)}$${base64Url(derived)}`;
}

const legacySql = "-- ============================================================================\n-- 0002_arc_lib_manager.sql\n-- ARC LIB MANAGER schema.\n--\n-- 0001_init.sql is the legacy portal migration and is intentionally kept so the\n-- D1 migration ledger stays valid for databases where it was already applied.\n-- This migration is forward-only: it removes the legacy tables and creates the\n-- ARC LIB MANAGER schema.\n-- ============================================================================\n\n\nCREATE TABLE users (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  username TEXT NOT NULL COLLATE NOCASE,\n  password_hash TEXT NOT NULL,\n  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'professor')),\n  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),\n  referral_code_id INTEGER REFERENCES referral_codes(id) ON DELETE SET NULL,\n  created_at TEXT NOT NULL,\n  updated_at TEXT NOT NULL\n);\n\nCREATE UNIQUE INDEX idx_users_username ON users(username COLLATE NOCASE);\nCREATE UNIQUE INDEX idx_users_one_professor ON users(role) WHERE role = 'professor';\nCREATE INDEX idx_users_created ON users(created_at DESC);\n\nCREATE TABLE referral_codes (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  code TEXT NOT NULL COLLATE NOCASE,\n  description TEXT,\n  account_limit INTEGER NOT NULL CHECK (account_limit >= 1),\n  registrations_used INTEGER NOT NULL DEFAULT 0 CHECK (registrations_used >= 0),\n  expires_at TEXT,\n  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled', 'revoked')),\n  is_default INTEGER NOT NULL DEFAULT 0 CHECK (is_default IN (0, 1)),\n  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,\n  created_at TEXT NOT NULL,\n  updated_at TEXT NOT NULL,\n  CHECK (registrations_used <= account_limit)\n);\n\nCREATE UNIQUE INDEX idx_referrals_code ON referral_codes(code COLLATE NOCASE);\nCREATE UNIQUE INDEX idx_referrals_one_default ON referral_codes(is_default) WHERE is_default = 1;\nCREATE INDEX idx_referrals_created ON referral_codes(created_at DESC);\n\nCREATE TABLE sessions (\n  id TEXT PRIMARY KEY,\n  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,\n  csrf_token TEXT NOT NULL,\n  created_at TEXT NOT NULL,\n  expires_at TEXT NOT NULL,\n  user_agent TEXT,\n  ip_hash TEXT\n);\n\nCREATE INDEX idx_sessions_user ON sessions(user_id);\nCREATE INDEX idx_sessions_expires ON sessions(expires_at);\n\nCREATE TABLE user_keys (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,\n  key_hash TEXT NOT NULL UNIQUE,\n  key_prefix TEXT NOT NULL,\n  key_value TEXT,\n  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),\n  created_at TEXT NOT NULL,\n  revoked_at TEXT,\n  last_used_at TEXT\n);\n\nCREATE INDEX idx_keys_user_status ON user_keys(user_id, status);\nCREATE INDEX idx_keys_last_used ON user_keys(last_used_at DESC);\n\nCREATE TABLE apps (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,\n  app_name TEXT,\n  package_name TEXT NOT NULL COLLATE NOCASE,\n  url TEXT NOT NULL,\n  lib_name TEXT NOT NULL,\n  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),\n  created_at TEXT NOT NULL,\n  updated_at TEXT NOT NULL\n);\n\nCREATE UNIQUE INDEX idx_apps_user_pkg ON apps(user_id, package_name COLLATE NOCASE);\nCREATE INDEX idx_apps_user ON apps(user_id);\n\nCREATE TABLE audit_logs (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  actor_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,\n  action TEXT NOT NULL,\n  target_type TEXT,\n  target_id TEXT,\n  created_at TEXT NOT NULL,\n  safe_metadata TEXT\n);\n\nCREATE INDEX idx_audit_actor_time ON audit_logs(actor_user_id, created_at DESC);\nCREATE INDEX idx_audit_time ON audit_logs(created_at DESC);\n\nCREATE TABLE rate_limits (\n  bucket TEXT PRIMARY KEY,\n  count INTEGER NOT NULL,\n  window_start INTEGER NOT NULL\n);\n\nCREATE INDEX idx_rate_window ON rate_limits(window_start);";

class Statement {
  constructor(db, sql, params = []) {
    this.db = db;
    this.sql = sql;
    this.params = params;
  }
  bind(...params) { return new Statement(this.db, this.sql, params); }
  async first() { return this.db.prepare(this.sql).get(...this.params) ?? null; }
  async all() { return { success: true, results: this.db.prepare(this.sql).all(...this.params), meta: {} }; }
  async run() {
    const result = this.db.prepare(this.sql).run(...this.params);
    return { success: true, meta: { changes: Number(result.changes || 0), last_row_id: Number(result.lastInsertRowid || 0) } };
  }
}

class D1 {
  constructor() { this.db = new DatabaseSync(":memory:"); }
  prepare(sql) { return new Statement(this.db, sql); }
  async batch(statements) {
    const out = [];
    for (const statement of statements) out.push(await statement.run());
    return out;
  }
  async exec(sql) { this.db.exec(sql); return { count: 0, duration: 0 }; }
}

class Jar {
  constructor() { this.values = new Map(); }
  absorb(response) {
    const list = typeof response.headers.getSetCookie === "function"
      ? response.headers.getSetCookie()
      : (response.headers.raw?.()["set-cookie"] || []);
    for (const cookie of list) {
      const pair = cookie.split(";")[0];
      const idx = pair.indexOf("=");
      if (idx > 0) this.values.set(pair.slice(0, idx), pair.slice(idx + 1));
    }
  }
  header() { return [...this.values.entries()].map(([k, v]) => `${k}=${v}`).join("; "); }
  get(name) { return this.values.get(name); }
}

const origin = "https://cracklib.test";
const db = new D1();
db.db.exec(legacySql);

const now = new Date().toISOString();
const existingPassword = "existingpass1";
const passwordHash = await hashPassword(existingPassword, { PBKDF2_ITERATIONS: "10000" });
db.db.prepare(
  `INSERT INTO users (username, password_hash, role, status, referral_code_id, created_at, updated_at)
   VALUES (?, ?, 'user', 'active', NULL, ?, ?)`,
).run("legacyuser", passwordHash, now, now);

const userId = Number(db.db.prepare("SELECT id FROM users WHERE username = 'legacyuser'").get().id);
db.db.prepare(
  `INSERT INTO apps (user_id, app_name, package_name, url, lib_name, status, created_at, updated_at)
   VALUES (?, 'Legacy App', 'com.legacy.app', 'https://example.com/liblegacy.so', 'liblegacy.so', 'active', ?, ?)`,
).run(userId, now, now);

const existingKey = "ARC-legacykeyvalue1234567890";
const keyHash = await sha256Hex(existingKey);
db.db.prepare(
  `INSERT INTO user_keys (user_id, key_hash, key_prefix, key_value, status, created_at)
   VALUES (?, ?, ?, ?, 'active', ?)`,
).run(userId, keyHash, existingKey.slice(0, 8), existingKey, now);

db.db.prepare(
  `INSERT INTO referral_codes (code, description, account_limit, registrations_used, expires_at, status, is_default, created_by, created_at, updated_at)
   VALUES ('ARC-2026', 'Legacy default', 1000, 0, NULL, 'active', 1, NULL, ?, ?)`,
).run(now, now);

const env = {
  DB: db,
  PBKDF2_ITERATIONS: "10000",
  SESSION_TTL_SECONDS: "3600",
  ALLOW_HTTP_URLS: "true",
  ALLOW_PRIVATE_URLS: "true",
  ALLOW_DEFAULT_PROFESSOR: "true",
};

async function call(path, { method = "GET", body, jar, csrf, headers = {} } = {}) {
  const h = new Headers(headers);
  if (body !== undefined) h.set("content-type", "application/json");
  if (jar) h.set("cookie", jar.header());
  if (csrf) h.set("x-csrf-token", csrf);
  if (method !== "GET" && method !== "HEAD") h.set("origin", origin);
  const response = await worker.fetch(
    new Request(origin + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) }),
    env,
  );
  if (jar) jar.absorb(response);
  const text = await response.text();
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text }; }
  return { status: response.status, data };
}

const jar = new Jar();

const config = await call("/api/public/config");
assert.equal(config.status, 200);
assert.equal(config.data.default_referral_code, "ARC-2026");

const login = await call("/api/auth/login", {
  method: "POST",
  body: { username: "legacyuser", password: existingPassword },
  jar,
});
assert.equal(login.status, 200);
assert.equal(login.data.user.username, "legacyuser");

const apps = await call("/api/apps", { jar });
assert.equal(apps.status, 200);
assert.equal(apps.data.total, 1);
assert.equal(apps.data.items[0].package_name, "com.legacy.app");

const resolve = await call("/api/v1/resolve", {
  method: "POST",
  headers: { authorization: `Bearer ${existingKey}` },
  body: { pkg: "com.legacy.app" },
});
assert.equal(resolve.status, 200);
assert.equal(resolve.data.libname, "liblegacy.so");
assert.equal(resolve.data.url, "https://example.com/liblegacy.so");

const keys = await call("/api/keys", { jar });
assert.equal(keys.status, 200);
assert.equal(keys.data.items.length, 1);
assert.equal(keys.data.items[0].key_prefix, existingKey.slice(0, 8));

const admin = new Jar();
const adminLogin = await call("/api/auth/login", {
  method: "POST",
  body: { username: "admin", password: "admin123" },
  jar: admin,
});
assert.equal(adminLogin.status, 200);

const adminUsers = await call("/api/professor/users", { jar: admin });
assert.equal(adminUsers.status, 200);
assert.ok(adminUsers.data.items.some((user) => user.username === "legacyuser"));

const userCount = db.db.prepare("SELECT COUNT(*) AS total FROM users").get().total;
const appCount = db.db.prepare("SELECT COUNT(*) AS total FROM apps").get().total;
const keyCount = db.db.prepare("SELECT COUNT(*) AS total FROM user_keys").get().total;
assert.equal(Number(userCount), 2, "legacy user + bootstrap admin");
assert.equal(Number(appCount), 1);
assert.equal(Number(keyCount), 1);

console.log("All compatibility tests passed.");
