import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { parseHTML } from "linkedom";

const root = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(root, "src/frontend/index.html"), "utf8");
const client = readFileSync(join(root, "dist/app.js"), "utf8");

const ORIGIN = "https://cracklib.test";
const CONFIG = {
  success: true,
  brand: "CrackLib",
  max_active_keys: 2,
  default_referral_code: "ARC-2026",
  default_referral_valid: true,
  default_admin_warning: false,
  free_app_limit: 3,
  free_daily_resolve_limit: 3,
  premium_contact: "Yuvicodes",
  premium_telegram_url: "https://t.me/Yuvicodes",
  premium_plans: [
    { id: "premium-15d", days: 15, price_inr: 199, label: "15 days", tagline: "Short sprint" },
    { id: "premium-45d", days: 45, price_inr: 399, label: "45 days", tagline: "Best value" },
  ],
};

function wait(ms = 40) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function bootUi({ hash = "#/dashboard", routes = {} } = {}) {
  const { window, document } = parseHTML(html);
  const location = { hash, origin: ORIGIN, protocol: "https:", pathname: "/", search: "" };
  const calls = [];

  const fetch = async (input, init = {}) => {
    const method = String(init.method || "GET").toUpperCase();
    const path = String(input);
    const clean = path.split("?")[0];
    const body = init.body ? JSON.parse(init.body) : undefined;
    const handler = routes[`${method} ${path}`] ?? routes[`${method} ${clean}`] ?? routes[path];
    if (!handler) throw new Error(`Unexpected API call: ${method} ${path}`);
    calls.push({ method, path, body });
    const result = typeof handler === "function" ? await handler({ method, path, body }) : handler;
    const status = result && typeof result === "object" && "status" in result && "data" in result
      ? result.status
      : 200;
    const data = result && typeof result === "object" && "status" in result && "data" in result
      ? result.data
      : result;
    return new Response(JSON.stringify(data), {
      status,
      headers: { "content-type": "application/json" },
    });
  };

  const sandbox = {
    window,
    document,
    location,
    fetch,
    Headers,
    Request,
    Response,
    URL,
    setTimeout,
    clearTimeout,
    console,
    navigator: { clipboard: { writeText: async () => {} } },
  };
  vm.createContext(sandbox);
  vm.runInContext(client, sandbox);
  return { window, document, location, calls };
}

function byText(document, selector, text) {
  return Array.from(document.querySelectorAll(selector)).find((el) => el.textContent.includes(text));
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

await test("auth page renders login and register", async () => {
  const { document } = bootUi({
    routes: {
      "GET /api/public/config": CONFIG,
      "GET /api/auth/me": { status: 401, data: { success: false, error: "AUTH_REQUIRED", message: "Please sign in." } },
    },
  });
  await wait(80);
  assert.ok(document.querySelector(".auth-shell"), "auth shell missing");
  assert.match(document.body.textContent, /Welcome back/);
  const register = document.querySelector('[data-auth-tab="register"]');
  assert.ok(register, "register tab missing");
  register.click();
  await wait(20);
  assert.match(document.body.textContent, /Create your account/);
  assert.equal(document.querySelector("#auth-referral").value, "ARC-2026");
});

await test("dashboard shell renders top navigation, stats and admin banner logic", async () => {
  const { document } = bootUi({
    routes: {
      "GET /api/public/config": CONFIG,
      "GET /api/auth/me": {
        user: { id: 1, username: "tester", role: "professor", status: "active", created_at: "2026-01-01T00:00:00.000Z" },
        csrf_token: "csrf-test",
        max_active_keys: 2,
      },
      "GET /api/me/overview": {
        success: true,
        user: { id: 1, username: "tester", role: "professor", status: "active", created_at: "2026-01-01T00:00:00.000Z" },
        stats: { apps: 2, active_keys: 1, max_active_keys: 2, member_since: "2026-01-01T00:00:00.000Z", premium: true, premium_until: null, app_limit: null, daily_resolve_limit: null, resolves_today: 0, resolves_remaining: null },
        recent_apps: [{ id: 10, app_name: "Demo", package_name: "com.demo.app", status: "active", created_at: "2026-01-02T00:00:00.000Z" }],
        activity: [{ action: "app.create", target_type: "app", target_id: "10", created_at: "2026-01-02T00:00:00.000Z" }],
      },
    },
  });
  await wait(100);
  assert.ok(document.querySelector(".topnav"), "top navbar missing");
  assert.equal(document.querySelector(".sidebar"), null, "sidebar should be removed");
  assert.equal(document.querySelector(".bottom-nav"), null, "bottom nav should be removed");
  assert.ok(document.querySelector(".stats-grid"), "stats missing");
  assert.match(document.body.textContent, /Hey, tester/);
  assert.match(document.body.textContent, /Demo/);
  const navRoutes = Array.from(document.querySelectorAll(".nav-link[data-nav]")).map((el) => el.dataset.nav);
  assert.deepEqual(navRoutes, ["dashboard", "apps", "keys", "premium", "profile", "online", "admin"]);
  assert.ok(document.querySelector('.nav-link[data-nav="dashboard"]').classList.contains("active"), "dashboard nav should be active");
  assert.ok(document.querySelector(".user-chip"), "user chip missing");
});

await test("default admin banner can be dismissed", async () => {
  const { document } = bootUi({
    routes: {
      "GET /api/public/config": { ...CONFIG, default_admin_warning: true },
      "GET /api/auth/me": {
        user: { id: 1, username: "admin", role: "professor", status: "active", created_at: "2026-01-01T00:00:00.000Z" },
        csrf_token: "csrf-test",
        max_active_keys: 2,
      },
      "GET /api/me/overview": {
        success: true,
        stats: { apps: 1, active_keys: 0, max_active_keys: 2, member_since: "2026-01-01T00:00:00.000Z" },
        recent_apps: [],
        activity: [],
      },
    },
  });
  await wait(100);
  const banner = document.querySelector(".banner");
  assert.ok(banner, "admin banner missing");
  assert.match(banner.textContent, /Default admin account is in use/);
  banner.querySelector("[data-dismiss-warning]").click();
  await wait(20);
  assert.equal(document.querySelector(".banner"), null, "banner should be removed");
});

await test("apps view, add modal and optimistic card", async () => {
  let apps = [{
    id: 10,
    app_name: "Demo",
    package_name: "com.demo.app",
    lib_name: "libdemo.so",
    url: "https://example.com/libdemo.so",
    status: "active",
    created_at: "2026-01-02T00:00:00.000Z",
  }];
  const created = {
    id: 11,
    app_name: "New Game",
    package_name: "com.example.newgame",
    lib_name: "libnew.so",
    url: "http://192.168.1.9/libnew.so",
    status: "active",
    created_at: "2026-01-03T00:00:00.000Z",
  };
  const { document, window, location } = bootUi({
    routes: {
      "GET /api/public/config": CONFIG,
      "GET /api/auth/me": {
        user: { id: 1, username: "tester", role: "user", status: "active", created_at: "2026-01-01T00:00:00.000Z" },
        csrf_token: "csrf-test",
        max_active_keys: 2,
      },
      "GET /api/me/overview": {
        stats: { apps: 1, active_keys: 0, max_active_keys: 2, member_since: "2026-01-01T00:00:00.000Z" },
        recent_apps: [],
        activity: [],
      },
      "GET /api/apps": () => ({ success: true, total: apps.length, items: apps }),
      "POST /api/apps": () => {
        apps = [created, ...apps];
        return { status: 201, data: { success: true, app: created } };
      },
    },
  });
  const focusCalls = [];
  window.HTMLElement.prototype.focus = function () { focusCalls.push(this); };
  await wait(100);
  location.hash = "#/apps";
  window.dispatchEvent(new window.Event("hashchange"));
  await wait(80);
  assert.ok(document.querySelector(".app-card"), "app card missing");
  assert.match(document.body.textContent, /com\.demo\.app/);
  assert.equal(focusCalls.some((el) => el.id === "app-search"), false, "apps search must not steal focus");

  document.querySelector("[data-new-app]").click();
  await wait(30);
  assert.match(document.body.textContent, /Add app/);
  const form = document.querySelector("#app-form");
  assert.ok(form, "app form missing");
  form.querySelector('[name="app_name"]').value = "New Game";
  form.querySelector('[name="package_name"]').value = "com.example.newgame";
  form.querySelector('[name="lib_name"]').value = "libnew";
  form.querySelector('[name="url"]').value = "http://192.168.1.9/libnew.so";
  form.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  await wait(120);
  assert.match(document.body.textContent, /App added/);
  assert.match(document.body.textContent, /com\.example\.newgame/);
  assert.ok(!document.querySelector("#app-form"), "modal should close");
});

await test("premium page shows plans and contact modal", async () => {
  const { document, window, location } = bootUi({
    routes: {
      "GET /api/public/config": CONFIG,
      "GET /api/auth/me": {
        user: { id: 1, username: "tester", role: "user", status: "active", created_at: "2026-01-01T00:00:00.000Z", premium: false, premium_until: null },
        csrf_token: "csrf-test",
        max_active_keys: 2,
      },
      "GET /api/me/overview": {
        stats: {
          apps: 2,
          active_keys: 0,
          max_active_keys: 2,
          member_since: "2026-01-01T00:00:00.000Z",
          premium: false,
          premium_until: null,
          app_limit: 3,
          resolves_today: 2,
          daily_resolve_limit: 3,
          resolves_remaining: 1,
        },
        recent_apps: [],
        activity: [],
      },
    },
  });
  await wait(100);
  location.hash = "#/premium";
  window.dispatchEvent(new window.Event("hashchange"));
  await wait(100);
  assert.ok(document.querySelector(".premium-hero"), "premium hero missing");
  assert.match(document.body.textContent, /Break every limit/);
  assert.equal(document.querySelectorAll(".premium-plan").length, 2);
  assert.match(document.body.textContent, /₹199/);
  assert.match(document.body.textContent, /₹399/);
  assert.match(document.body.textContent, /15 days/);
  assert.match(document.body.textContent, /45 days/);
  assert.equal(document.querySelectorAll(".premium-usage-card").length, 3);
  document.querySelector('[data-premium-plan="premium-15d"]').click();
  await wait(40);
  assert.match(document.body.textContent, /Activate Premium/);
  assert.match(document.body.textContent, /@Yuvicodes/);
  assert.match(document.body.textContent, /Unlimited apps \+ unlimited resolves/);
});

await test("keys view and generate modal", async () => {
  const keys = [{
    id: 1,
    key_prefix: "ARC-abcd",
    status: "active",
    created_at: "2026-01-02T00:00:00.000Z",
    can_copy: false,
    last_used_at: null,
  }];
  const { document, window, location } = bootUi({
    routes: {
      "GET /api/public/config": CONFIG,
      "GET /api/auth/me": {
        user: { id: 1, username: "tester", role: "user", status: "active", created_at: "2026-01-01T00:00:00.000Z" },
        csrf_token: "csrf-test",
        max_active_keys: 2,
      },
      "GET /api/me/overview": {
        stats: { apps: 0, active_keys: 1, max_active_keys: 2, member_since: "2026-01-01T00:00:00.000Z" },
        recent_apps: [],
        activity: [],
      },
      "GET /api/keys": { success: true, max_active_keys: 2, active_count: 1, items: keys },
      "POST /api/keys": {
        status: 201,
        data: { success: true, key: { id: 2, key: "ARC-newkeyvalue1234567890", key_prefix: "ARC-newk", status: "active", created_at: "2026-01-03T00:00:00.000Z" } },
      },
    },
  });
  await wait(100);
  location.hash = "#/keys";
  window.dispatchEvent(new window.Event("hashchange"));
  await wait(80);
  assert.ok(document.querySelector(".key-card"), "key card missing");
  assert.match(document.body.textContent, /Copy is unavailable/);
  const copy = document.querySelector("[data-copy-key]");
  assert.ok(copy && copy.disabled, "copy should be disabled");
  document.querySelector("[data-new-key]").click();
  await wait(80);
  assert.match(document.body.textContent, /Your new key/);
  assert.match(document.body.textContent, /ARC-newkeyvalue1234567890/);
});

await test("admin overview, users and referrals", async () => {
  const user = { id: 2, username: "member", role: "user", status: "active", created_at: "2026-01-02T00:00:00.000Z", referral_code: "ARC-2026", app_count: 1, active_keys: 1, revoked_keys: 0, premium: false, premium_until: null };
  let users = [user];
  const referral = { id: 1, code: "ARC-2026", description: "Default", account_limit: 1000, registrations_used: 1, remaining: 999, expires_at: null, status: "active", is_default: true, is_expired: false, usable: true, created_at: "2026-01-01T00:00:00.000Z", updated_at: "2026-01-01T00:00:00.000Z" };
  const { document, window, location, calls } = bootUi({
    routes: {
      "GET /api/public/config": CONFIG,
      "GET /api/auth/me": {
        user: { id: 1, username: "tester", role: "professor", status: "active", created_at: "2026-01-01T00:00:00.000Z" },
        csrf_token: "csrf-test",
        max_active_keys: 2,
      },
      "GET /api/me/overview": {
        stats: { apps: 1, active_keys: 1, max_active_keys: 2, member_since: "2026-01-01T00:00:00.000Z" },
        recent_apps: [],
        activity: [],
      },
      "GET /api/professor/overview": {
        success: true,
        stats: { users: 2, active_users: 2, apps: 1, active_keys: 1, referrals: 1 },
        recent_users: [{ id: 2, username: "member", role: "user", status: "active", created_at: "2026-01-02T00:00:00.000Z", app_count: 1 }],
      },
      "GET /api/professor/users": () => ({ success: true, total: users.length, items: users }),
      "GET /api/professor/referrals": { success: true, total: 1, items: [referral] },
      "GET /api/professor/users/2": () => ({ success: true, user: users[0] || user, apps: [], keys: [] }),
      "POST /api/professor/users/2/premium": ({ body }) => {
        users = users.map((item) => item.id === 2 ? { ...item, premium: true, premium_until: "2026-02-01T00:00:00.000Z" } : item);
        return { success: true, premium: true, premium_until: "2026-02-01T00:00:00.000Z", days: body.days };
      },
      "DELETE /api/professor/users/2": () => {
        users = [];
        return { success: true, deleted_user_id: 2 };
      },
    },
  });
  await wait(100);
  location.hash = "#/admin";
  window.dispatchEvent(new window.Event("hashchange"));
  await wait(100);
  assert.match(document.body.textContent, /Total users/);
  assert.match(document.body.textContent, /Newest users/);
  assert.equal(document.querySelector("[data-deadhand-toggle]"), null, "deadhand should live in Online Manage");
  assert.ok(document.querySelector("[data-online-manage]"), "Online Manage shortcut missing");

  byText(document, "[data-admin-tab]", "Users").click();
  await wait(80);
  assert.match(document.body.textContent, /member/);
  assert.match(document.body.textContent, /ARC-2026/);

  byText(document, "[data-admin-tab]", "Referrals").click();
  await wait(80);
  assert.match(document.body.textContent, /Create referral/);
  assert.match(document.body.textContent, /1000/);
  assert.ok(byText(document, ".badge", "Default"));

  byText(document, "[data-admin-tab]", "Users").click();
  await wait(80);
  document.querySelector('[data-premium-user="2"]').click();
  await wait(40);
  assert.match(document.body.textContent, /Access Premium/);
  document.querySelector('[data-premium-days="45"]').click();
  document.querySelector("#premium-grant-save").click();
  await wait(160);
  assert.ok(calls.some((call) => call.method === "POST" && call.path === "/api/professor/users/2/premium" && call.body.days === 45), "premium grant request missing");
  assert.match(document.body.textContent, /Premium/);
  document.querySelector('[data-user-detail="2"]').click();
  await wait(60);
  assert.ok(document.querySelector("[data-delete-user]"), "delete user button missing");
  document.querySelector("[data-delete-user]").click();
  await wait(40);
  assert.match(document.body.textContent, /Delete user\?/);
  document.querySelector("[data-confirm-ok]").click();
  await wait(160);
  assert.ok(calls.some((call) => call.method === "DELETE" && call.path === "/api/professor/users/2"), "delete user request missing");
  assert.match(document.body.textContent, /User deleted/);
  assert.equal(users.length, 0);
  assert.equal(document.querySelector('[data-user-detail="2"]'), null, "deleted user row should be gone");
});

await test("online manage moves deadhand and controls remote logs", async () => {
  let deadhand = { success: true, active: false, updated_at: null, updated_by: null };
  let logs = { success: true, enabled: true, updated_at: null, updated_by: null };
  const { document, window, calls } = bootUi({
    hash: "#/online",
    routes: {
      "GET /api/public/config": CONFIG,
      "GET /api/auth/me": {
        user: { id: 1, username: "tester", role: "professor", status: "active", created_at: "2026-01-01T00:00:00.000Z" },
        csrf_token: "csrf-test",
        max_active_keys: 2,
      },
      "GET /api/professor/deadhand": () => deadhand,
      "POST /api/professor/deadhand": ({ body }) => {
        deadhand = { success: true, active: Boolean(body.active), updated_at: "2026-01-03T00:00:00.000Z", updated_by: "tester" };
        return deadhand;
      },
      "GET /api/professor/logs": () => logs,
      "POST /api/professor/logs": ({ body }) => {
        logs = { success: true, enabled: Boolean(body.enabled), updated_at: "2026-01-03T00:00:00.000Z", updated_by: "tester" };
        return logs;
      },
    },
  });
  await wait(120);
  assert.match(document.body.textContent, /Online Manage/);
  assert.match(document.body.textContent, /Deadhand/);
  assert.match(document.body.textContent, /Remote logs/);
  assert.match(document.body.textContent, /Professor only/);

  const deadhandToggle = document.querySelector("[data-deadhand-toggle]");
  assert.ok(deadhandToggle, "deadhand toggle missing");
  assert.ok(!deadhandToggle.checked);
  deadhandToggle.checked = true;
  deadhandToggle.dispatchEvent(new window.Event("change"));
  await wait(40);
  assert.match(document.body.textContent, /Arm deadhand\?/);
  document.querySelector("[data-confirm-ok]").click();
  await wait(180);
  assert.ok(calls.some((call) => call.method === "POST" && call.path === "/api/professor/deadhand" && call.body.active === true), "deadhand POST missing");
  assert.ok(document.querySelector(".deadhand-card.is-active"), "deadhand card should be armed");
  assert.match(document.body.textContent, /Native clients are disabled/);

  const logsToggle = document.querySelector("[data-logs-toggle]");
  assert.ok(logsToggle, "logs toggle missing");
  assert.notEqual(logsToggle.getAttribute("checked"), null, "logs should start enabled");
  const logsButton = document.querySelector("[data-logs-action]");
  assert.ok(logsButton, "logs button missing");
  assert.match(logsButton.textContent, /Disable logs/);
  logsButton.click();
  await wait(180);
  assert.ok(calls.some((call) => call.method === "POST" && call.path === "/api/professor/logs" && call.body.enabled === false), "logs disable POST missing");
  assert.ok(document.querySelector(".logs-card"), "logs card missing");
  assert.match(document.body.textContent, /No professor-key logs/);
  assert.match(document.querySelector("[data-logs-action]").textContent, /Enable logs/);

  const logsToggleAfter = document.querySelector("[data-logs-toggle]");
  assert.equal(logsToggleAfter.getAttribute("checked"), null, "logs should be disabled after button click");
  logsToggleAfter.checked = true;
  logsToggleAfter.dispatchEvent(new window.Event("change"));
  await wait(180);
  assert.ok(calls.some((call) => call.method === "POST" && call.path === "/api/professor/logs" && call.body.enabled === true), "logs enable POST missing");
  assert.match(document.querySelector("[data-logs-action]").textContent, /Disable logs/);
});

console.log(process.exitCode ? "\nSome UI tests failed." : "\nAll UI tests passed.");
