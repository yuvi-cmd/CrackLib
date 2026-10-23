import assert from "node:assert/strict";
import vm from "node:vm";
import { DatabaseSync } from "node:sqlite";
import worker from "./worker.js";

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
  const tables = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all();
  const names = tables.results.map((row) => row.name);
  for (const table of ["users", "sessions", "user_keys", "apps", "referral_codes", "audit_logs", "rate_limits"]) {
    assert.ok(names.includes(table), `missing table ${table}`);
  }
});

await test("admin login", async () => {
  const res = await call("/api/auth/login", { method: "POST", body: { username: "admin", password: "admin123" }, jar: admin });
  assert.equal(res.status, 200);
  assert.equal(res.data.user.role, "professor");
  assert.ok(res.data.csrf_token);
  assert.ok(admin.get("arc_session"));
  assert.equal(admin.get("arc_csrf"), res.data.csrf_token);
});

await test("session me", async () => {
  const res = await call("/api/auth/me", { jar: admin });
  assert.equal(res.status, 200);
  assert.equal(res.data.user.username, "admin");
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

await test("professor can list users", async () => {
  const res = await call("/api/professor/users", { jar: admin });
  assert.equal(res.status, 200);
  assert.ok(res.data.items.some((item) => item.username === "testuser"));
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

await test("static premium UI is served", async () => {
  const root = await call("/");
  assert.equal(root.status, 200);
  assert.match(root.data.raw ?? "", /CrackLib/);
  const css = await call("/assets/app.css");
  assert.equal(css.status, 200);
  assert.match(css.data.raw ?? "", /--accent/);
  const js = await call("/assets/app.js");
  assert.equal(js.status, 200);
  assert.match(js.data.raw ?? "", /renderDashboard/);
  assert.match(js.data.raw ?? "", /const \$\$ =/);
  assert.doesNotThrow(() => new vm.Script(js.data.raw ?? ""), "served app.js must be valid JavaScript");
});

console.log(process.exitCode ? "\nSome tests failed." : "\nAll local tests passed.");
