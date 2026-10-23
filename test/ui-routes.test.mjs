import test from "node:test";
import assert from "node:assert/strict";
import { bootApp, waitFor } from "./ui-harness.mjs";

const user = {
  id: 2,
  username: "neo",
  role: "user",
  status: "active",
  created_at: "2026-01-01T00:00:00.000Z",
};

test("legacy dashboard tabs redirect to clean user routes", async () => {
  const { document, location, go } = await bootApp({
    path: "/dashboard?tab=keys",
    routes: {
      "GET /api/auth/me": { user, csrf_token: "csrf-token", max_active_keys: 2 },
      "GET /api/keys": {
        items: [
          {
            id: 3,
            key_prefix: "ARC-AbCdEfGh",
            status: "active",
            created_at: "2026-02-01T10:00:00.000Z",
            last_used_at: null,
            revoked_at: null,
          },
        ],
        active_count: 1,
        max_active_keys: 2,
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
    },
  });

  await waitFor(() => location.pathname === "/keys");
  await waitFor(() => document.body.textContent.includes("ARC-AbCdEfGh"));
  assert.equal(location.search, "");
  assert.ok(document.querySelector('.bottom-nav a[href="/keys"].active'));

  await go("/key");
  await waitFor(() => location.pathname === "/keys");

  await go("/dashboard?tab=apps");
  await waitFor(() => location.pathname === "/apps");
  await waitFor(() => document.body.textContent.includes("Demo Game"));
  assert.equal(location.search, "");
});
