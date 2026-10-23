import test from "node:test";
import assert from "node:assert/strict";
import { bootApp, click, waitFor } from "./ui-harness.mjs";

const user = {
  id: 2,
  username: "neo",
  role: "user",
  status: "active",
  created_at: "2026-01-01T00:00:00.000Z",
};

test("user dashboard, apps, keys and settings render", async () => {
  const { window, document, go, calls } = await bootApp({
    path: "/dashboard",
    routes: {
      "GET /api/auth/me": { user, csrf_token: "csrf-token", max_active_keys: 2 },
      "GET /api/me/overview": {
        stats: { apps: 1, active_keys: 1, revoked_keys: 0 },
        account_created_at: user.created_at,
        recent_activity: [
          { action: "key.create", created_at: "2026-02-01T10:00:00.000Z" },
        ],
      },
      "GET /api/apps?q=&page=1&limit=10": {
        items: [
          {
            id: 9,
            app_name: "Demo Game",
            package_name: "com.example.game",
            lib_name: "libDemo.so",
            url: "https://cdn.example.com/libDemo.so",
            status: "active",
            updated_at: "2026-02-01T10:00:00.000Z",
          },
        ],
        total: 1,
        page: 1,
        limit: 10,
      },
      "GET /api/keys": {
        items: [
          {
            id: 3,
            key_prefix: "ARC-AbCdEfGh",
            status: "active",
            created_at: "2026-02-01T10:00:00.000Z",
            last_used_at: null,
            revoked_at: null,
            can_copy: true,
          },
        ],
        active_count: 1,
        max_active_keys: 2,
      },
    },
  });

  await waitFor(() => document.body.textContent.includes("Recent activity"));
  assert.match(document.body.textContent, /Welcome back, neo/);
  assert.match(document.body.textContent, /Demo Game|1/);
  assert.ok(document.querySelector(".bottom-nav"));
  assert.match(document.querySelector(".bottom-nav").textContent, /Home/);
  assert.match(document.body.textContent, /Command center/);

  click(window, document, 'a[href="/apps"]');
  await waitFor(() => document.body.textContent.includes("com.example.game"));
  assert.match(document.body.textContent, /libDemo\.so/);
  assert.ok(document.querySelector(".app-mobile-item"));
  assert.match(document.querySelector(".app-mobile-item").textContent, /Demo Game/);

  click(window, document, 'a[href="/keys"]');
  await waitFor(() => document.body.textContent.includes("ARC-AbCdEfGh"));
  assert.match(document.body.textContent, /1 of 2 active/);
  assert.ok(document.querySelector(".key-mobile-item"));
  assert.match(document.querySelector(".key-mobile-item").textContent, /ARC-AbCdEfGh/);
  assert.ok(document.querySelector(".key-mobile-item [data-action='key-revoke']"));
  assert.ok(document.querySelector(".key-mobile-item [data-action='key-copy']"));
  assert.ok(document.querySelector(".key-mobile-item [data-action='key-delete']"));

  await go("/settings");
  await waitFor(() => document.querySelector("#password-form"));
  assert.match(document.body.textContent, /Change password/);
  assert.ok(calls.some((call) => call.path.startsWith("/api/apps")));
  assert.ok(calls.some((call) => call.path === "/api/keys"));
});
