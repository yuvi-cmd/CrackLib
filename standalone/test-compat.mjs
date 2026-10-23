import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { hashPassword, sha256Hex } from "../src/lib/crypto.js";
import worker from "./worker.js";

const root = dirname(fileURLToPath(import.meta.url));
const legacySql = readFileSync(join(root, "../migrations/0002_arc_lib_manager.sql"), "utf8")
  .split("\n")
  .filter((line) => !line.trim().startsWith("DROP "))
  .join("\n");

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
