#!/usr/bin/env node
import assert from "node:assert/strict";
import process from "node:process";

const base = String(process.env.ARC_BASE_URL || "http://127.0.0.1:8787").replace(/\/+$/, "");
const origin = new URL(base).origin;
const suffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const professorUsername = process.env.ARC_PROFESSOR_USERNAME || "";
const professorPassword = process.env.ARC_PROFESSOR_PASSWORD || "";
const setupToken = process.env.PROFESSOR_SETUP_TOKEN || "";

class Client {
  constructor() {
    this.cookies = new Map();
    this.csrf = null;
  }

  cookieHeader() {
    return [...this.cookies.entries()].map(([name, value]) => `${name}=${value}`).join("; ");
  }

  storeCookies(headers) {
    const list = typeof headers.getSetCookie === "function" ? headers.getSetCookie() : [];
    for (const cookie of list) {
      const pair = cookie.split(";")[0];
      const index = pair.indexOf("=");
      if (index === -1) continue;
      const name = pair.slice(0, index).trim();
      const value = pair.slice(index + 1).trim();
      if (!value || /max-age=0/i.test(cookie)) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
  }

  async request(path, { method = "GET", body, headers = {} } = {}) {
    const finalHeaders = new Headers(headers);
    finalHeaders.set("origin", origin);
    if (this.cookies.size) finalHeaders.set("cookie", this.cookieHeader());
    if (body !== undefined) finalHeaders.set("content-type", "application/json");
    if (method !== "GET" && this.csrf) finalHeaders.set("x-csrf-token", this.csrf);

    const response = await fetch(`${base}${path}`, {
      method,
      headers: finalHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    this.storeCookies(response.headers);
    const contentType = response.headers.get("content-type") || "";
    const data = contentType.includes("application/json") ? await response.json() : null;
    if (data?.csrf_token) this.csrf = data.csrf_token;
    return { status: response.status, data };
  }
}

async function publicResolve(key, pkg) {
  const response = await fetch(`${base}/api/v1/resolve/${encodeURIComponent(key)}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ pkg }),
  });
  const data = await response.json().catch(() => null);
  return { status: response.status, data };
}

function expect(actual, expected, label) {
  assert.equal(actual.status, expected, `${label}: expected HTTP ${expected}, got ${actual.status} ${JSON.stringify(actual.data)}`);
  return actual.data;
}

async function checkReachable() {
  const response = await fetch(`${base}/api/public/config`);
  assert.equal(response.status, 200, `Worker is not reachable at ${base}`);
  const data = await response.json();
  assert.equal(data.brand, "ARC LIB MANAGER");
  console.log(`reachable: ${base}`);
}

async function professorSession() {
  const client = new Client();
  if (professorUsername && professorPassword) {
    const login = await client.request("/api/auth/login", {
      method: "POST",
      body: { username: professorUsername, password: professorPassword },
    });
    if (login.status !== 200) {
      throw new Error(
        `Professor login failed (${login.status}): ${login.data?.message || "check ARC_PROFESSOR_USERNAME/ARC_PROFESSOR_PASSWORD"}`,
      );
    }
    console.log(`professor login: ${professorUsername}`);
    return client;
  }

  if (!setupToken) {
    throw new Error(
      "Set ARC_PROFESSOR_USERNAME and ARC_PROFESSOR_PASSWORD, or PROFESSOR_SETUP_TOKEN to create a test professor.",
    );
  }

  const username = `prof_${suffix}`.slice(0, 24);
  const password = `ProfPass${suffix}9`;
  const setup = await client.request("/api/setup/professor", {
    method: "POST",
    headers: { "x-setup-token": setupToken },
    body: { username, password },
  });
  if (setup.status !== 201) {
    throw new Error(
      `Professor setup failed (${setup.status}): ${setup.data?.message || "a professor may already exist"}. Set ARC_PROFESSOR_USERNAME/ARC_PROFESSOR_PASSWORD instead.`,
    );
  }
  const login = await client.request("/api/auth/login", {
    method: "POST",
    body: { username, password },
  });
  expect(login, 200, "professor login after setup");
  console.log(`professor setup: ${username}`);
  return client;
}

async function main() {
  await checkReachable();
  const professor = await professorSession();

  const referral = await professor.request("/api/professor/referrals", {
    method: "POST",
    body: {
      description: `integration ${suffix}`,
      account_limit: 5,
      expires_at: null,
    },
  });
  const referralData = expect(referral, 201, "create referral");
  const referralCode = referralData.referral.code;
  assert.match(referralCode, /^ARC-[A-Z2-9]{8}$/);
  console.log(`referral: ${referralCode}`);

  const user = new Client();
  const username = `u_${suffix}`.slice(0, 24);
  const password = `UserPass${suffix}9`;
  const registration = await user.request("/api/auth/register", {
    method: "POST",
    body: { username, password, referral_code: referralCode },
  });
  expect(registration, 201, "register user");
  console.log(`registered: ${username}`);

  const packageName = `com.arc.test.a${suffix}`;
  const createdApp = await user.request("/api/apps", {
    method: "POST",
    body: {
      app_name: "Integration app",
      package_name: packageName,
      lib_name: "libarc.so",
      url: "https://example.com/libarc.so",
    },
  });
  const app = expect(createdApp, 201, "create app").app;
  console.log(`app: ${packageName}`);

  const firstKeyResponse = await user.request("/api/keys", { method: "POST" });
  const firstKey = expect(firstKeyResponse, 201, "create first key");
  assert.match(firstKey.key.key, /^ARC-[A-Za-z0-9_-]{20,64}$/);
  const firstKeyId = firstKey.key.id;

  const listAfterFirst = await user.request("/api/keys");
  const firstList = expect(listAfterFirst, 200, "list keys after first");
  assert.equal(firstList.active_count, 1);
  assert.equal("key" in firstList.items[0], false, "full key must not be listed");
  console.log("first key created and not re-exposed");

  const secondKeyResponse = await user.request("/api/keys", { method: "POST" });
  const secondKey = expect(secondKeyResponse, 201, "create second key");

  const thirdKeyResponse = await user.request("/api/keys", { method: "POST" });
  expect(thirdKeyResponse, 409, "reject third key");
  assert.equal(thirdKeyResponse.data.error, "KEY_LIMIT_REACHED");
  console.log("active key limit enforced");

  const goodResolve = await publicResolve(firstKey.key.key, packageName);
  const goodData = expect(goodResolve, 200, "resolve valid key");
  assert.equal(goodData.success, true);
  assert.equal(goodData.libname, "libarc.so");
  assert.equal(goodData.url, "https://example.com/libarc.so");

  const wrongPackage = await publicResolve(firstKey.key.key, "com.arc.test.missing");
  expect(wrongPackage, 404, "reject unknown package");
  assert.equal(wrongPackage.data.error, "PACKAGE_NOT_REGISTERED");

  const unknownKey = await publicResolve(`ARC-${"a".repeat(32)}`, packageName);
  expect(unknownKey, 401, "reject unknown key");
  assert.equal(unknownKey.data.error, "INVALID_OR_REVOKED_KEY");
  console.log("resolve success and failure paths verified");

  const revoke = await user.request(`/api/keys/${firstKeyId}/revoke`, { method: "POST" });
  expect(revoke, 200, "revoke first key");
  const revokedResolve = await publicResolve(firstKey.key.key, packageName);
  expect(revokedResolve, 401, "reject revoked key");
  const secondResolve = await publicResolve(secondKey.key.key, packageName);
  expect(secondResolve, 200, "second key still resolves");
  console.log("key revocation verified");

  const userSearch = await professor.request(
    `/api/professor/users?q=${encodeURIComponent(username)}`,
  );
  const usersData = expect(userSearch, 200, "professor user search");
  const targetUser = usersData.items.find((item) => item.username === username);
  assert.ok(targetUser, "test user must appear in professor search");

  const detail = await professor.request(`/api/professor/users/${targetUser.id}`);
  const detailData = expect(detail, 200, "professor user detail");
  assert.equal(detailData.apps.length, 1);
  assert.equal(detailData.keys.length, 2);

  const suspend = await professor.request(`/api/professor/users/${targetUser.id}/suspend`, {
    method: "POST",
  });
  expect(suspend, 200, "suspend user");
  const suspendedResolve = await publicResolve(secondKey.key.key, packageName);
  expect(suspendedResolve, 403, "suspended account resolve");
  assert.equal(suspendedResolve.data.error, "ACCOUNT_SUSPENDED");

  const reactivate = await professor.request(
    `/api/professor/users/${targetUser.id}/reactivate`,
    { method: "POST" },
  );
  expect(reactivate, 200, "reactivate user");
  const reactivatedResolve = await publicResolve(secondKey.key.key, packageName);
  expect(reactivatedResolve, 200, "reactivated account resolve");
  const invalidatedSession = await user.request("/api/auth/me");
  expect(invalidatedSession, 401, "suspended session invalidated");
  const relogin = await user.request("/api/auth/login", {
    method: "POST",
    body: { username, password },
  });
  expect(relogin, 200, "re-login after reactivation");
  console.log("account suspension and reactivation verified");

  const deleted = await user.request(`/api/apps/${app.id}`, { method: "DELETE" });
  expect(deleted, 200, "delete app");
  const afterDelete = await publicResolve(secondKey.key.key, packageName);
  expect(afterDelete, 404, "resolve after app deletion");
  console.log("app deletion verified");

  const logout = await user.request("/api/auth/logout", { method: "POST" });
  expect(logout, 200, "logout user");
  const afterLogout = await user.request("/api/auth/me");
  expect(afterLogout, 401, "session invalid after logout");

  console.log("");
  console.log("integration test passed");
  console.log(`test user: ${username}`);
  console.log(`test professor: ${professorUsername || "created with setup token"}`);
}

main().catch((error) => {
  console.error("");
  console.error(`integration test failed: ${error.message}`);
  process.exit(1);
});
