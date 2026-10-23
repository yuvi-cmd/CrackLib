import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

import worker from "../src/index.js";
import { resetSchemaCache } from "../src/lib/schema.js";

class D1Statement {
  constructor(db, sql, args = []) {
    this.db = db;
    this.sql = sql;
    this.args = args;
  }

  bind(...args) {
    return new D1Statement(this.db, this.sql, args);
  }

  async first() {
    const row = this.db.prepare(this.sql).get(...this.args);
    return row ?? null;
  }

  async all() {
    return { results: this.db.prepare(this.sql).all(...this.args) };
  }

  async run() {
    const info = this.db.prepare(this.sql).run(...this.args);
    return {
      meta: {
        changes: Number(info.changes || 0),
        last_row_id: Number(info.lastInsertRowid || 0),
      },
    };
  }
}

class D1Database {
  constructor({ migrate = true, legacy = false } = {}) {
    this.db = new DatabaseSync(":memory:");
    this.db.exec("PRAGMA foreign_keys = ON;");
    if (migrate) {
      const migrationOne = readFileSync(
        new URL("../migrations/0001_init.sql", import.meta.url),
        "utf8",
      );
      this.db.exec(migrationOne);
      if (!legacy) {
        const migrationTwo = readFileSync(
          new URL("../migrations/0002_arc_lib_manager.sql", import.meta.url),
          "utf8",
        );
        this.db.exec(migrationTwo);
      }
    }
  }

  prepare(sql) {
    return new D1Statement(this.db, sql);
  }

  async batch(statements) {
    const results = [];
    this.db.exec("BEGIN");
    try {
      for (const statement of statements) results.push(await statement.run());
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
    return results;
  }
}

const origin = "http://localhost";

function makeEnv({ migrate = true, legacy = false } = {}) {
  return {
    DB: new D1Database({ migrate, legacy }),
    ASSETS: {
      fetch: async () => new Response("not found", { status: 404 }),
    },
    APP_ORIGIN: origin,
    COOKIE_SECURE: "false",
    PBKDF2_ITERATIONS: "10000",
    PROFESSOR_SETUP_TOKEN: "test-setup-token",
    ALLOW_HTTP_URLS: "false",
    ALLOW_PRIVATE_URLS: "false",
  };
}

class TestClient {
  constructor(env) {
    this.env = env;
    this.cookies = new Map();
    this.csrf = null;
  }

  async request(path, { method = "GET", body, headers = {}, originOverride = origin } = {}) {
    const finalHeaders = new Headers(headers);
    if (originOverride) finalHeaders.set("origin", originOverride);
    if (this.cookies.size) {
      finalHeaders.set(
        "cookie",
        [...this.cookies.entries()].map(([name, value]) => `${name}=${value}`).join("; "),
      );
    }
    if (body !== undefined) finalHeaders.set("content-type", "application/json");
    if (method !== "GET" && this.csrf) finalHeaders.set("x-csrf-token", this.csrf);

    const request = new Request(`${origin}${path}`, {
      method,
      headers: finalHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    const response = await worker.fetch(request, this.env, {
      waitUntil() {},
      passThroughOnException() {},
    });

    const cookies = response.headers.getSetCookie();
    for (const cookie of cookies) {
      const pair = cookie.split(";")[0];
      const index = pair.indexOf("=");
      if (index === -1) continue;
      const name = pair.slice(0, index).trim();
      const value = pair.slice(index + 1).trim();
      if (!value || /max-age=0/i.test(cookie)) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }

    const type = response.headers.get("content-type") || "";
    const data = type.includes("application/json") ? await response.json() : null;
    if (data?.csrf_token) this.csrf = data.csrf_token;
    return { status: response.status, data, headers: response.headers };
  }
}

function resolve(env, key, pkg) {
  return worker.fetch(
    new Request(`${origin}/api/v1/resolve/${encodeURIComponent(key)}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ pkg }),
    }),
    env,
    { waitUntil() {}, passThroughOnException() {} },
  ).then(async (response) => ({
    status: response.status,
    data: await response.json().catch(() => null),
  }));
}

function expect(actual, status, label) {
  assert.equal(
    actual.status,
    status,
    `${label}: expected ${status}, got ${actual.status} ${JSON.stringify(actual.data)}`,
  );
  return actual.data;
}

test("worker end-to-end against an in-memory D1-compatible database", async () => {
  const env = makeEnv();
  const anon = new TestClient(env);

  const config = await anon.request("/api/public/config");
  const configData = expect(config, 200, "public config");
  assert.equal(configData.brand, "ARC LIB MANAGER");
  assert.equal(configData.default_referral_code, null);

  const setup = await anon.request("/api/setup/professor", {
    method: "POST",
    headers: { "x-setup-token": "test-setup-token" },
    body: { username: "professor", password: "ProfPass123" },
  });
  expect(setup, 201, "professor setup");

  const secondSetup = await anon.request("/api/setup/professor", {
    method: "POST",
    headers: { "x-setup-token": "test-setup-token" },
    body: { username: "professor2", password: "ProfPass123" },
  });
  expect(secondSetup, 403, "professor setup closed");
  assert.equal(secondSetup.data.error, "SETUP_CLOSED");

  const professor = new TestClient(env);
  const login = await professor.request("/api/auth/login", {
    method: "POST",
    body: { username: "professor", password: "ProfPass123" },
  });
  const loginData = expect(login, 200, "professor login");
  assert.equal(loginData.user.role, "professor");

  const savedCsrf = professor.csrf;
  professor.csrf = null;
  const noCsrf = await professor.request("/api/professor/referrals", {
    method: "POST",
    body: { description: "no csrf", account_limit: 2 },
  });
  professor.csrf = savedCsrf;
  expect(noCsrf, 403, "csrf enforced");
  assert.equal(noCsrf.data.error, "FORBIDDEN");

  const referralResponse = await professor.request("/api/professor/referrals", {
    method: "POST",
    body: { description: "Batch A", account_limit: 2, expires_at: null },
  });
  const referral = expect(referralResponse, 201, "create referral").referral;
  assert.match(referral.code, /^ARC-[A-Z2-9]{8}$/);

  const defaultResponse = await professor.request(
    `/api/professor/referrals/${referral.id}/default`,
    { method: "POST" },
  );
  expect(defaultResponse, 200, "set default referral");

  const publicConfig = await anon.request("/api/public/config");
  const publicData = expect(publicConfig, 200, "public config after default");
  assert.equal(publicData.default_referral_code, referral.code);
  assert.equal(publicData.default_referral_valid, true);

  const disabled = await professor.request(
    `/api/professor/referrals/${referral.id}/disable`,
    { method: "POST" },
  );
  expect(disabled, 200, "disable default referral");
  const disabledConfig = await anon.request("/api/public/config");
  assert.equal(
    expect(disabledConfig, 200, "config after disabling default").default_referral_code,
    null,
  );
  const reenabled = await professor.request(`/api/professor/referrals/${referral.id}/enable`, {
    method: "POST",
  });
  expect(reenabled, 200, "re-enable referral");
  const reenabledConfig = await anon.request("/api/public/config");
  assert.equal(
    expect(reenabledConfig, 200, "config after re-enabling").default_referral_code,
    null,
  );
  const setDefaultAgain = await professor.request(
    `/api/professor/referrals/${referral.id}/default`,
    { method: "POST" },
  );
  expect(setDefaultAgain, 200, "restore default referral");

  const user = new TestClient(env);
  const registration = await user.request("/api/auth/register", {
    method: "POST",
    body: { username: "player_1", password: "UserPass123", referral_code: referral.code },
  });
  expect(registration, 201, "register user");

  const duplicate = await new TestClient(env).request("/api/auth/register", {
    method: "POST",
    body: { username: "PLAYER_1", password: "UserPass123", referral_code: referral.code },
  });
  expect(duplicate, 409, "case-insensitive username uniqueness");

  const wrongOrigin = await new TestClient(env).request("/api/auth/login", {
    method: "POST",
    originOverride: "https://evil.example",
    body: { username: "player_1", password: "UserPass123" },
  });
  expect(wrongOrigin, 403, "cross-origin login blocked");

  const badReferral = await new TestClient(env).request("/api/auth/register", {
    method: "POST",
    body: { username: "player_2", password: "UserPass123", referral_code: "ARC-NOTREAL" },
  });
  expect(badReferral, 400, "invalid referral rejected");

  const appResponse = await user.request("/api/apps", {
    method: "POST",
    body: {
      app_name: "Demo",
      package_name: "com.arc.demo",
      lib_name: "libarc.so",
      url: "https://example.com/libarc.so",
    },
  });
  const app = expect(appResponse, 201, "create app").app;

  const insecureUrl = await user.request("/api/apps", {
    method: "POST",
    body: {
      package_name: "com.arc.insecure",
      lib_name: "libarc.so",
      url: "http://example.com/libarc.so",
    },
  });
  expect(insecureUrl, 400, "http URL rejected");

  const firstKeyResponse = await user.request("/api/keys", { method: "POST" });
  const firstKey = expect(firstKeyResponse, 201, "first key").key;
  assert.match(firstKey.key, /^ARC-/);

  const secondKeyResponse = await user.request("/api/keys", { method: "POST" });
  const secondKey = expect(secondKeyResponse, 201, "second key").key;

  const thirdKeyResponse = await user.request("/api/keys", { method: "POST" });
  expect(thirdKeyResponse, 409, "third key rejected");

  const listResponse = await user.request("/api/keys");
  const list = expect(listResponse, 200, "list keys");
  assert.equal(list.active_count, 2);
  assert.equal(list.items.some((item) => "key" in item), false);
  assert.equal(list.items.every((item) => item.can_copy === true), true);

  const copyResponse = await user.request(`/api/keys/${firstKey.id}/reveal`, { method: "POST" });
  const copyData = expect(copyResponse, 200, "copy key");
  assert.equal(copyData.key.key, firstKey.key);

  const good = await resolve(env, firstKey.key, "com.arc.demo");
  const goodData = expect(good, 200, "resolve valid");
  assert.deepEqual(goodData, {
    success: true,
    libname: "libarc.so",
    url: "https://example.com/libarc.so",
  });

  const missing = await resolve(env, firstKey.key, "com.arc.missing");
  expect(missing, 404, "unknown package");
  assert.equal(missing.data.error, "PACKAGE_NOT_REGISTERED");

  const unknown = await resolve(env, `ARC-${"z".repeat(32)}`, "com.arc.demo");
  expect(unknown, 401, "unknown key");
  assert.equal(unknown.data.error, "INVALID_OR_REVOKED_KEY");

  const bearer = await worker.fetch(
    new Request(`${origin}/api/v1/resolve`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${firstKey.key}`,
      },
      body: JSON.stringify({ pkg: "com.arc.demo" }),
    }),
    env,
    { waitUntil() {}, passThroughOnException() {} },
  );
  assert.equal(bearer.status, 200);
  assert.equal((await bearer.json()).success, true);

  const bodyKey = await worker.fetch(
    new Request(`${origin}/api/v1/resolve`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ key: firstKey.key, pkg: "com.arc.demo" }),
    }),
    env,
    { waitUntil() {}, passThroughOnException() {} },
  );
  assert.equal(bodyKey.status, 200);
  assert.equal((await bodyKey.json()).libname, "libarc.so");

  const compat = await worker.fetch(
    new Request(`${origin}/${encodeURIComponent(`${secondKey.key}|pkg=com.arc.demo`)}`, {
      method: "POST",
    }),
    env,
    { waitUntil() {}, passThroughOnException() {} },
  );
  assert.equal(compat.status, 200);
  assert.equal((await compat.json()).libname, "libarc.so");

  const revoke = await user.request(`/api/keys/${firstKey.id}/revoke`, { method: "POST" });
  expect(revoke, 200, "revoke first key");
  expect(await resolve(env, firstKey.key, "com.arc.demo"), 401, "revoked key rejected");

  const search = await professor.request("/api/professor/users?q=player");
  const searchData = expect(search, 200, "user search");
  assert.equal(searchData.total, 1);
  const target = searchData.items[0];

  const detail = await professor.request(`/api/professor/users/${target.id}`);
  const detailData = expect(detail, 200, "user detail");
  assert.equal(detailData.apps.length, 1);
  assert.equal(detailData.keys.length, 2);
  assert.equal(detailData.apps[0].package_name, "com.arc.demo");

  const suspend = await professor.request(`/api/professor/users/${target.id}/suspend`, {
    method: "POST",
  });
  expect(suspend, 200, "suspend user");
  const suspended = await resolve(env, secondKey.key, "com.arc.demo");
  expect(suspended, 403, "suspended user resolve");
  assert.equal(suspended.data.error, "ACCOUNT_SUSPENDED");

  const reactivate = await professor.request(
    `/api/professor/users/${target.id}/reactivate`,
    { method: "POST" },
  );
  expect(reactivate, 200, "reactivate user");
  expect(await resolve(env, secondKey.key, "com.arc.demo"), 200, "reactivated resolve");
  expect(await user.request("/api/auth/me"), 401, "suspended session invalidated");

  const relogin = await user.request("/api/auth/login", {
    method: "POST",
    body: { username: "player_1", password: "UserPass123" },
  });
  expect(relogin, 200, "re-login after reactivation");

  const deleteApp = await user.request(`/api/apps/${app.id}`, { method: "DELETE" });
  expect(deleteApp, 200, "delete app");
  expect(await resolve(env, secondKey.key, "com.arc.demo"), 404, "deleted app resolve");

  const deleteKey = await user.request(`/api/keys/${secondKey.id}`, { method: "DELETE" });
  expect(deleteKey, 200, "delete key");
  expect(await resolve(env, secondKey.key, "com.arc.demo"), 401, "deleted key rejected");
  const replacementKey = await user.request("/api/keys", { method: "POST" });
  const replacement = expect(replacementKey, 201, "new key after delete").key;
  assert.match(replacement.key, /^ARC-/);

  const logout = await user.request("/api/auth/logout", { method: "POST" });
  expect(logout, 200, "logout");
  expect(await user.request("/api/auth/me"), 401, "session cleared");
});

test("empty database schema initializes automatically", async () => {
  resetSchemaCache();
  const env = makeEnv({ migrate: false });
  const client = new TestClient(env);
  const config = await client.request("/api/public/config");
  expect(config, 200, "auto schema config");
  const login = await client.request("/api/auth/login", {
    method: "POST",
    body: { username: "admin", password: "admin123" },
  });
  const data = expect(login, 200, "auto schema bootstrap login");
  assert.equal(data.user.role, "professor");
});

test("legacy database is preserved and initialized automatically", async () => {
  resetSchemaCache();
  const env = makeEnv({ legacy: true });
  const client = new TestClient(env);
  const config = await client.request("/api/public/config");
  expect(config, 200, "legacy auto schema config");
  const legacyTable = await env.DB.prepare(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'legacy_users'",
  ).first();
  assert.equal(legacyTable.name, "legacy_users");
  const login = await client.request("/api/auth/login", {
    method: "POST",
    body: { username: "admin", password: "admin123" },
  });
  const data = expect(login, 200, "legacy auto schema bootstrap login");
  assert.equal(data.user.role, "professor");
});

test("array JSON bodies are rejected", async () => {
  const env = makeEnv();
  const client = new TestClient(env);
  const response = await client.request("/api/auth/login", {
    method: "POST",
    body: [],
  });
  expect(response, 400, "array body rejected");
  assert.equal(response.data.error, "BAD_REQUEST");
});

test("API works without optional pepper secrets", async () => {
  const env = makeEnv();
  const client = new TestClient(env);
  const config = await client.request("/api/public/config");
  expect(config, 200, "public config without peppers");
  const login = await client.request("/api/auth/login", {
    method: "POST",
    body: { username: "admin", password: "admin123" },
  });
  expect(login, 200, "bootstrap login without peppers");
  assert.equal(login.data.user.role, "professor");
});

test("default professor bootstrap accepts admin credentials once", async () => {
  const env = makeEnv();
  const client = new TestClient(env);
  const login = await client.request("/api/auth/login", {
    method: "POST",
    body: { username: "admin", password: "admin123" },
  });
  const data = expect(login, 200, "bootstrap admin login");
  assert.equal(data.user.role, "professor");
  assert.equal(data.user.username, "admin");

  const me = await client.request("/api/auth/me");
  const session = expect(me, 200, "bootstrap session");
  assert.equal(session.user.role, "professor");
});

test("default professor bootstrap can be disabled", async () => {
  const env = makeEnv();
  env.ALLOW_DEFAULT_PROFESSOR = "false";
  const client = new TestClient(env);
  const login = await client.request("/api/auth/login", {
    method: "POST",
    body: { username: "admin", password: "admin123" },
  });
  expect(login, 401, "bootstrap disabled");
});
