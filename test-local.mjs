import assert from "node:assert/strict";
import vm from "node:vm";
import { DatabaseSync } from "node:sqlite";
import worker from "./worker.js";

const CRYPTO_SECRET = "51f46202a1de2cf60e7483272b004187550f5e79dd8f2c59e65a079f91a76508";
const envelopeEncoder = new TextEncoder();
const envelopeDecoder = new TextDecoder();

function base64Url(bytes) {
  let binary = "";
  for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(value) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (value.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; ++i) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function envelopeCipher(secret = CRYPTO_SECRET) {
  const digest = await crypto.subtle.digest("SHA-256", envelopeEncoder.encode(`arc-resolve-v2:${secret}`));
  return crypto.subtle.importKey("raw", digest, "AES-GCM", false, ["encrypt", "decrypt"]);
}

async function sealRequest(scope, payload, secret = CRYPTO_SECRET) {
  const id = base64Url(crypto.getRandomValues(new Uint8Array(16)));
  const plaintext = envelopeEncoder.encode(JSON.stringify({ id, ts: Date.now(), ...payload }));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const aad = envelopeEncoder.encode(`arcresolve:v2:${scope}:req:${id}`);
  const sealed = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: aad, tagLength: 128 },
    await envelopeCipher(secret),
    plaintext,
  );
  return { v: 2, id, iv: base64Url(iv), data: base64Url(new Uint8Array(sealed)) };
}

async function openResponse(scope, id, envelope) {
  const aad = envelopeEncoder.encode(`arcresolve:v2:${scope}:res:${id}`);
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromBase64Url(envelope.iv), additionalData: aad, tagLength: 128 },
    await envelopeCipher(),
    fromBase64Url(envelope.data),
  );
  return JSON.parse(envelopeDecoder.decode(plaintext));
}

class Statement {
  constructor(db, sql, params = []) {
    this.db = db;
    this.sql = sql;
    this.params = params;
  }
  bind(...params) {
    return new Statement(this.db, this.sql, params);
  }
  async first() {
    const row = this.db.prepare(this.sql).get(...this.params);
    return row ?? null;
  }
  async all() {
    const rows = this.db.prepare(this.sql).all(...this.params);
    return { success: true, results: rows, meta: {} };
  }
  async run() {
    const result = this.db.prepare(this.sql).run(...this.params);
    return {
      success: true,
      meta: {
        changes: Number(result.changes || 0),
        last_row_id: Number(result.lastInsertRowid || 0),
      },
    };
  }
}

class D1 {
  constructor() {
    this.db = new DatabaseSync(":memory:");
  }
  prepare(sql) {
    return new Statement(this.db, sql);
  }
  async batch(statements) {
    const results = [];
    for (const statement of statements) results.push(await statement.run());
    return results;
  }
  async exec(sql) {
    this.db.exec(sql);
    return { count: 0, duration: 0 };
  }
}

class Jar {
  constructor() {
    this.values = new Map();
  }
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
  header() {
    return [...this.values.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
  }
  get(name) {
    return this.values.get(name);
  }
}

const origin = "https://cracklib.test";
const env = {
  DB: new D1(),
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
  return { status: response.status, data, response };
}

function test(name, fn) {
  return Promise.resolve()
    .then(fn)
    .then(() => console.log(`PASS ${name}`))
    .catch((err) => {
      console.error(`FAIL ${name}`);
      console.error(err);
      process.exitCode = 1;
    });
}

const admin = new Jar();
const user = new Jar();
let keyValue = "";
let appId = 0;
let userId = 0;
let referralId = 0;

await test("auto schema + public config", async () => {
  const res = await call("/api/public/config");
  assert.equal(res.status, 200);
  assert.equal(res.data.success, true);
  assert.equal(res.data.default_referral_code, "ARC-2026");
  assert.equal(res.data.default_referral_valid, true);
  assert.equal(res.data.free_app_limit, 3);
  assert.equal(res.data.free_daily_resolve_limit, 3);
  assert.equal(res.data.premium_contact, "Yuvicodes");
  assert.equal(res.data.premium_telegram_url, "https://t.me/Yuvicodes");
  assert.deepEqual(res.data.premium_plans.map((plan) => plan.price_inr), [199, 399]);
  assert.deepEqual(res.data.premium_plans.map((plan) => plan.days), [15, 45]);
  const tables = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all();
  const names = tables.results.map((row) => row.name);
  for (const table of ["users", "sessions", "user_keys", "apps", "referral_codes", "audit_logs", "rate_limits", "resolve_usage"]) {
    assert.ok(names.includes(table), `missing table ${table}`);
  }
  const userColumns = await env.DB.prepare("PRAGMA table_info(users)").all();
  assert.ok(userColumns.results.some((column) => column.name === "premium_until"), "missing users.premium_until");
});

await test("admin login", async () => {
  const res = await call("/api/auth/login", { method: "POST", body: { username: "admin", password: "admin123" }, jar: admin });
  assert.equal(res.status, 200);
  assert.equal(res.data.user.role, "professor");
  assert.equal(res.data.user.premium, true);
  assert.ok(res.data.csrf_token);
  assert.ok(admin.get("arc_session"));
  assert.equal(admin.get("arc_csrf"), res.data.csrf_token);
});

await test("session me", async () => {
  const res = await call("/api/auth/me", { jar: admin });
  assert.equal(res.status, 200);
  assert.equal(res.data.user.username, "admin");
  assert.equal(res.data.user.premium, true);
});

await test("register with default referral", async () => {
  const res = await call("/api/auth/register", {
    method: "POST",
    body: { username: "testuser", password: "testpass1", referral_code: "arc-2026" },
    jar: user,
  });
  assert.equal(res.status, 201);
  assert.equal(res.data.user.username, "testuser");
  assert.equal(res.data.user.role, "user");
  assert.equal(res.data.user.premium, false);
  assert.equal(res.data.user.premium_until, null);
  userId = res.data.user.id;
});

await test("create app with HTTP LAN URL", async () => {
  const res = await call("/api/apps", {
    method: "POST",
    jar: user,
    csrf: user.get("arc_csrf"),
    body: {
      app_name: "Test Game",
      package_name: "com.example.game",
      lib_name: "libtest",
      url: "http://192.168.1.5:8080/libtest.so",
    },
  });
  assert.equal(res.status, 201);
  assert.equal(res.data.app.lib_name, "libtest.so");
  assert.equal(res.data.app.url, "http://192.168.1.5:8080/libtest.so");
  appId = res.data.app.id;
});

await test("list apps", async () => {
  const res = await call("/api/apps", { jar: user });
  assert.equal(res.status, 200);
  assert.equal(res.data.total, 1);
  assert.equal(res.data.items[0].package_name, "com.example.game");
});

await test("reject duplicate package", async () => {
  const res = await call("/api/apps", {
    method: "POST",
    jar: user,
    csrf: user.get("arc_csrf"),
    body: { package_name: "com.example.game", lib_name: "libother.so", url: "https://example.com/libother.so" },
  });
  assert.equal(res.status, 409);
  assert.equal(res.data.error, "DUPLICATE_PACKAGE");
});

await test("reject missing CSRF", async () => {
  const res = await call("/api/apps", {
    method: "POST",
    jar: user,
    body: { package_name: "com.example.other", lib_name: "libother.so", url: "https://example.com/libother.so" },
  });
  assert.equal(res.status, 403);
  assert.equal(res.data.error, "FORBIDDEN");
});

await test("generate key", async () => {
  const res = await call("/api/keys", { method: "POST", jar: user, csrf: user.get("arc_csrf") });
  assert.equal(res.status, 201);
  keyValue = res.data.key.key;
  assert.match(keyValue, /^ARC-[A-Za-z0-9_-]{20,64}$/);
});

await test("list and reveal key", async () => {
  const list = await call("/api/keys", { jar: user });
  assert.equal(list.status, 200);
  assert.equal(list.data.active_count, 1);
  assert.equal(list.data.items[0].can_copy, true);
  const reveal = await call(`/api/keys/${list.data.items[0].id}/reveal`, {
    method: "POST",
    jar: user,
    csrf: user.get("arc_csrf"),
  });
  assert.equal(reveal.status, 200);
  assert.equal(reveal.data.key.key, keyValue);
});

await test("resolve with key", async () => {
  const res = await call("/api/v1/resolve", {
    method: "POST",
    headers: { authorization: `Bearer ${keyValue}` },
    body: { pkg: "com.example.game" },
  });
  assert.equal(res.status, 200);
  assert.equal(res.data.success, true);
  assert.equal(res.data.libname, "libtest.so");
  assert.equal(res.data.url, "http://192.168.1.5:8080/libtest.so");
  assert.equal(res.data.premium, false);
  assert.equal(res.data.daily_limit, 3);
  assert.equal(res.data.daily_used, 1);
  assert.equal(res.data.daily_remaining, 2);
});

await test("resolve by path key", async () => {
  const res = await call(`/api/v1/resolve/${keyValue}`, { method: "POST", body: { pkg: "com.example.game" } });
  assert.equal(res.status, 200);
  assert.equal(res.data.success, true);
});

await test("legacy resolve path", async () => {
  const res = await call(`/${keyValue}|pkg=com.example.game`, { method: "POST" });
  assert.equal(res.status, 200);
  assert.equal(res.data.success, true);
});

await test("free daily resolve limit blocks the fourth request", async () => {
  const res = await call("/api/v1/resolve", {
    method: "POST",
    headers: { authorization: `Bearer ${keyValue}` },
    body: { pkg: "com.example.game" },
  });
  assert.equal(res.status, 429);
  assert.equal(res.data.error, "FREE_DAILY_LIMIT");
  assert.equal(res.data.daily_limit, 3);
  assert.equal(res.data.daily_used, 3);
  assert.ok(res.data.reset_at);
});

await test("encrypted free limit returns a sealed error", async () => {
  const request = await sealRequest("resolve", { key: keyValue, pkg: "com.example.game" });
  const res = await call("/api/v1/resolve", { method: "POST", body: request });
  assert.equal(res.status, 200);
  const inner = await openResponse("resolve", request.id, res.data);
  assert.equal(inner.success, false);
  assert.equal(inner.error, "FREE_DAILY_LIMIT");
  assert.equal(inner.daily_limit, 3);
  assert.equal(inner.daily_used, 3);
  assert.ok(inner.reset_at);
});

await test("professor can grant premium", async () => {
  const res = await call(`/api/professor/users/${userId}/premium`, {
    method: "POST",
    jar: admin,
    csrf: admin.get("arc_csrf"),
    body: { days: 15 },
  });
  assert.equal(res.status, 200);
  assert.equal(res.data.premium, true);
  assert.ok(res.data.premium_until);
  const extended = await call(`/api/professor/users/${userId}/premium`, {
    method: "POST",
    jar: admin,
    csrf: admin.get("arc_csrf"),
    body: { days: 15 },
  });
  assert.equal(extended.status, 200);
  assert.equal(
    new Date(extended.data.premium_until).getTime() - new Date(res.data.premium_until).getTime(),
    15 * 86400000,
  );
  const overview = await call("/api/me/overview", { jar: user });
  assert.equal(overview.status, 200);
  assert.equal(overview.data.stats.premium, true);
  assert.equal(overview.data.stats.app_limit, null);
  assert.equal(overview.data.stats.daily_resolve_limit, null);
  assert.equal(overview.data.stats.resolves_remaining, null);
});

await test("encrypted resolve returns a sealed response", async () => {
  const request = await sealRequest("resolve", { key: keyValue, pkg: "com.example.game" });
  const res = await call("/api/v1/resolve", { method: "POST", body: request });
  assert.equal(res.status, 200);
  assert.equal(res.data.v, 2);
  assert.equal(res.data.id, request.id);
  const inner = await openResponse("resolve", request.id, res.data);
  assert.equal(inner.success, true);
  assert.equal(inner.libname, "libtest.so");
  assert.equal(inner.url, "http://192.168.1.5:8080/libtest.so");
  assert.equal(inner.premium, true);
  assert.equal(inner.daily_limit, null);
  assert.equal(inner.daily_remaining, null);
});

await test("encrypted resolve rejects a wrong secret", async () => {
  const request = await sealRequest("resolve", { key: keyValue, pkg: "com.example.game" }, "wrong-secret");
  const res = await call("/api/v1/resolve", { method: "POST", body: request });
  assert.equal(res.status, 400);
  assert.equal(res.data.error, "INVALID_ENVELOPE");
});

await test("encrypted control reports released deadhand and member logs off", async () => {
  const request = await sealRequest("control", { key: keyValue });
  const res = await call("/api/v1/control", { method: "POST", body: request });
  assert.equal(res.status, 200);
  const inner = await openResponse("control", request.id, res.data);
  assert.equal(inner.success, true);
  assert.equal(inner.deadhand, false);
  assert.equal(inner.logs_enabled, false);
});

await test("professor can list users", async () => {
  const res = await call("/api/professor/users", { jar: admin });
  assert.equal(res.status, 200);
  assert.ok(res.data.items.some((item) => item.username === "testuser"));
});

await test("free app limit blocks the fourth app and premium bypasses it", async () => {
  const tempJar = new Jar();
  const registered = await call("/api/auth/register", {
    method: "POST",
    body: { username: "applimit", password: "applimit1", referral_code: "ARC-2026" },
    jar: tempJar,
  });
  assert.equal(registered.status, 201);
  const tempId = registered.data.user.id;
  for (let index = 0; index < 3; index += 1) {
    const created = await call("/api/apps", {
      method: "POST",
      jar: tempJar,
      csrf: tempJar.get("arc_csrf"),
      body: {
        app_name: `Limit App ${index}`,
        package_name: `com.example.limit${index}`,
        lib_name: `liblimit${index}.so`,
        url: `https://example.com/liblimit${index}.so`,
      },
    });
    assert.equal(created.status, 201);
  }
  const blocked = await call("/api/apps", {
    method: "POST",
    jar: tempJar,
    csrf: tempJar.get("arc_csrf"),
    body: {
      app_name: "Limit App 4",
      package_name: "com.example.limit3",
      lib_name: "liblimit3.so",
      url: "https://example.com/liblimit3.so",
    },
  });
  assert.equal(blocked.status, 403);
  assert.equal(blocked.data.error, "FREE_APP_LIMIT");
  const granted = await call(`/api/professor/users/${tempId}/premium`, {
    method: "POST",
    jar: admin,
    csrf: admin.get("arc_csrf"),
    body: { days: 45 },
  });
  assert.equal(granted.status, 200);
  const allowed = await call("/api/apps", {
    method: "POST",
    jar: tempJar,
    csrf: tempJar.get("arc_csrf"),
    body: {
      app_name: "Limit App 4",
      package_name: "com.example.limit3",
      lib_name: "liblimit3.so",
      url: "https://example.com/liblimit3.so",
    },
  });
  assert.equal(allowed.status, 201);
  const deleted = await call(`/api/professor/users/${tempId}`, {
    method: "DELETE",
    jar: admin,
    csrf: admin.get("arc_csrf"),
  });
  assert.equal(deleted.status, 200);
});

await test("suspend user blocks resolve", async () => {
  const suspended = await call(`/api/professor/users/${userId}/suspend`, {
    method: "POST",
    jar: admin,
    csrf: admin.get("arc_csrf"),
  });
  assert.equal(suspended.status, 200);
  const res = await call("/api/v1/resolve", {
    method: "POST",
    headers: { authorization: `Bearer ${keyValue}` },
    body: { pkg: "com.example.game" },
  });
  assert.equal(res.status, 403);
  assert.equal(res.data.error, "ACCOUNT_SUSPENDED");
});

await test("reactivate user restores resolve", async () => {
  const reactivated = await call(`/api/professor/users/${userId}/reactivate`, {
    method: "POST",
    jar: admin,
    csrf: admin.get("arc_csrf"),
  });
  assert.equal(reactivated.status, 200);
  const relogin = await call("/api/auth/login", {
    method: "POST",
    body: { username: "testuser", password: "testpass1" },
    jar: user,
  });
  assert.equal(relogin.status, 200);
  const res = await call("/api/v1/resolve", {
    method: "POST",
    headers: { authorization: `Bearer ${keyValue}` },
    body: { pkg: "com.example.game" },
  });
  assert.equal(res.status, 200);
});

await test("deadhand toggle blocks resolve and control", async () => {
  const initial = await call("/api/professor/deadhand", { jar: admin });
  assert.equal(initial.status, 200);
  assert.equal(initial.data.active, false);

  const armed = await call("/api/professor/deadhand", {
    method: "POST",
    jar: admin,
    csrf: admin.get("arc_csrf"),
    body: { active: true },
  });
  assert.equal(armed.status, 200);
  assert.equal(armed.data.active, true);

  const blocked = await call("/api/v1/resolve", {
    method: "POST",
    headers: { authorization: `Bearer ${keyValue}` },
    body: { pkg: "com.example.game" },
  });
  assert.equal(blocked.status, 423);
  assert.equal(blocked.data.error, "DEADHAND_ACTIVE");

  const encrypted = await sealRequest("resolve", { key: keyValue, pkg: "com.example.game" });
  const sealed = await call("/api/v1/resolve", { method: "POST", body: encrypted });
  assert.equal(sealed.status, 200);
  const inner = await openResponse("resolve", encrypted.id, sealed.data);
  assert.equal(inner.success, false);
  assert.equal(inner.error, "DEADHAND_ACTIVE");

  const controlRequest = await sealRequest("control", { key: keyValue });
  const control = await call("/api/v1/control", { method: "POST", body: controlRequest });
  const controlInner = await openResponse("control", controlRequest.id, control.data);
  assert.equal(controlInner.deadhand, true);
  assert.equal(controlInner.reason, "DEADHAND");

  const released = await call("/api/professor/deadhand", {
    method: "POST",
    jar: admin,
    csrf: admin.get("arc_csrf"),
    body: { active: false },
  });
  assert.equal(released.status, 200);
  assert.equal(released.data.active, false);

  const restored = await call("/api/v1/resolve", {
    method: "POST",
    headers: { authorization: `Bearer ${keyValue}` },
    body: { pkg: "com.example.game" },
  });
  assert.equal(restored.status, 200);
  assert.equal(restored.data.success, true);

  const controlReleasedRequest = await sealRequest("control", { key: keyValue });
  const controlReleased = await call("/api/v1/control", { method: "POST", body: controlReleasedRequest });
  const controlReleasedInner = await openResponse("control", controlReleasedRequest.id, controlReleased.data);
  assert.equal(controlReleasedInner.deadhand, false);
});

await test("professor controls remote logs for professor keys only", async () => {
  const initial = await call("/api/professor/logs", { jar: admin });
  assert.equal(initial.status, 200);
  assert.equal(initial.data.enabled, true);

  const forbiddenRead = await call("/api/professor/logs", { jar: user });
  assert.equal(forbiddenRead.status, 403);
  const forbiddenWrite = await call("/api/professor/logs", {
    method: "POST",
    jar: user,
    csrf: user.get("arc_csrf"),
    body: { enabled: false },
  });
  assert.equal(forbiddenWrite.status, 403);

  const created = await call("/api/keys", { method: "POST", jar: admin, csrf: admin.get("arc_csrf") });
  assert.equal(created.status, 201);
  const professorKey = created.data.key.key;

  const memberControlRequest = await sealRequest("control", { key: keyValue });
  const memberControl = await call("/api/v1/control", { method: "POST", body: memberControlRequest });
  const memberInner = await openResponse("control", memberControlRequest.id, memberControl.data);
  assert.equal(memberInner.logs_enabled, false);

  const professorControlRequest = await sealRequest("control", { key: professorKey });
  const professorControl = await call("/api/v1/control", { method: "POST", body: professorControlRequest });
  const professorInner = await openResponse("control", professorControlRequest.id, professorControl.data);
  assert.equal(professorInner.logs_enabled, true);

  const disabled = await call("/api/professor/logs", {
    method: "POST",
    jar: admin,
    csrf: admin.get("arc_csrf"),
    body: { enabled: false },
  });
  assert.equal(disabled.status, 200);
  assert.equal(disabled.data.enabled, false);

  const disabledControlRequest = await sealRequest("control", { key: professorKey });
  const disabledControl = await call("/api/v1/control", { method: "POST", body: disabledControlRequest });
  const disabledInner = await openResponse("control", disabledControlRequest.id, disabledControl.data);
  assert.equal(disabledInner.logs_enabled, false);

  const enabled = await call("/api/professor/logs", {
    method: "POST",
    jar: admin,
    csrf: admin.get("arc_csrf"),
    body: { enabled: true },
  });
  assert.equal(enabled.status, 200);
  assert.equal(enabled.data.enabled, true);

  const restoredRequest = await sealRequest("control", { key: professorKey });
  const restored = await call("/api/v1/control", { method: "POST", body: restoredRequest });
  const restoredInner = await openResponse("control", restoredRequest.id, restored.data);
  assert.equal(restoredInner.logs_enabled, true);
});

await test("professor can revoke premium", async () => {
  const res = await call(`/api/professor/users/${userId}/premium`, {
    method: "DELETE",
    jar: admin,
    csrf: admin.get("arc_csrf"),
  });
  assert.equal(res.status, 200);
  assert.equal(res.data.premium, false);
  assert.equal(res.data.premium_until, null);
  const overview = await call("/api/me/overview", { jar: user });
  assert.equal(overview.status, 200);
  assert.equal(overview.data.stats.premium, false);
  assert.equal(overview.data.stats.app_limit, 3);
  assert.equal(overview.data.stats.daily_resolve_limit, 3);
  assert.equal(overview.data.stats.resolves_today, 3);
  assert.equal(overview.data.stats.resolves_remaining, 0);
});

await test("free usage resets for a new IST day", async () => {
  await env.DB.prepare("UPDATE resolve_usage SET day = '2000-01-01' WHERE user_id = ?").bind(userId).run();
  const overview = await call("/api/me/overview", { jar: user });
  assert.equal(overview.status, 200);
  assert.equal(overview.data.stats.resolves_today, 0);
  assert.equal(overview.data.stats.resolves_remaining, 3);
});

await test("professor can delete a user", async () => {
  const tempJar = new Jar();
  const registered = await call("/api/auth/register", {
    method: "POST",
    body: { username: "deleteme", password: "deleteme1", referral_code: "ARC-2026" },
    jar: tempJar,
  });
  assert.equal(registered.status, 201);
  const tempId = registered.data.user.id;

  const deleted = await call(`/api/professor/users/${tempId}`, {
    method: "DELETE",
    jar: admin,
    csrf: admin.get("arc_csrf"),
  });
  assert.equal(deleted.status, 200);
  assert.equal(deleted.data.deleted_user_id, tempId);

  const list = await call("/api/professor/users?q=deleteme", { jar: admin });
  assert.equal(list.status, 200);
  assert.equal(list.data.items.some((item) => item.id === tempId), false);

  const login = await call("/api/auth/login", {
    method: "POST",
    body: { username: "deleteme", password: "deleteme1" },
    jar: new Jar(),
  });
  assert.equal(login.status, 401);
});

await test("create referral", async () => {
  const res = await call("/api/professor/referrals", {
    method: "POST",
    jar: admin,
    csrf: admin.get("arc_csrf"),
    body: { description: "Test batch", account_limit: 5 },
  });
  assert.equal(res.status, 201);
  assert.match(res.data.referral.code, /^ARC-[A-Z2-9]{8}$/);
  referralId = res.data.referral.id;
});

await test("set default referral", async () => {
  const res = await call(`/api/professor/referrals/${referralId}/default`, {
    method: "POST",
    jar: admin,
    csrf: admin.get("arc_csrf"),
  });
  assert.equal(res.status, 200);
  const config = await call("/api/public/config");
  assert.notEqual(config.data.default_referral_code, "ARC-2026");
});

await test("change password and re-login", async () => {
  const changed = await call("/api/me/password", {
    method: "POST",
    jar: user,
    csrf: user.get("arc_csrf"),
    body: { current_password: "testpass1", new_password: "testpass2" },
  });
  assert.equal(changed.status, 200);
  const relogin = await call("/api/auth/login", {
    method: "POST",
    body: { username: "testuser", password: "testpass2" },
    jar: new Jar(),
  });
  assert.equal(relogin.status, 200);
});

await test("delete key", async () => {
  const list = await call("/api/keys", { jar: user });
  const id = list.data.items[0].id;
  const res = await call(`/api/keys/${id}`, { method: "DELETE", jar: user, csrf: user.get("arc_csrf") });
  assert.equal(res.status, 200);
  const after = await call("/api/keys", { jar: user });
  assert.equal(after.data.items.length, 0);
});

await test("delete app", async () => {
  const res = await call(`/api/apps/${appId}`, { method: "DELETE", jar: user, csrf: user.get("arc_csrf") });
  assert.equal(res.status, 200);
  const after = await call("/api/apps", { jar: user });
  assert.equal(after.data.total, 0);
});

await test("static premium light UI is served", async () => {
  const root = await call("/");
  assert.equal(root.status, 200);
  assert.match(root.data.raw ?? "", /CrackLib/);
  assert.match(root.data.raw ?? "", /data-theme="light"/);
  assert.match(root.data.raw ?? "", /content="light"/);
  assert.doesNotMatch(root.data.raw ?? "", /midnight/i);
  const css = await call("/assets/app.css");
  assert.equal(css.status, 200);
  assert.match(css.data.raw ?? "", /--accent/);
  assert.match(css.data.raw ?? "", /--bg: #f6f7fb/);
  assert.match(css.data.raw ?? "", /color-scheme: light/);
  assert.match(css.data.raw ?? "", /\.deadhand-card/);
  assert.match(css.data.raw ?? "", /\.logs-card/);
  assert.match(css.data.raw ?? "", /\.premium-hero/);
  assert.match(css.data.raw ?? "", /\.premium-plan/);
  const js = await call("/assets/app.js");
  assert.equal(js.status, 200);
  assert.match(js.data.raw ?? "", /renderDashboard/);
  assert.match(js.data.raw ?? "", /renderOnline/);
  assert.match(js.data.raw ?? "", /renderPremium/);
  assert.match(js.data.raw ?? "", /openPremiumContact/);
  assert.match(js.data.raw ?? "", /const \$\$ =/);
  assert.doesNotThrow(() => new vm.Script(js.data.raw ?? ""), "served app.js must be valid JavaScript");
});

console.log(process.exitCode ? "\nSome tests failed." : "\nAll local tests passed.");
