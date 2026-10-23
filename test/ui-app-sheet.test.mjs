import test from "node:test";
import assert from "node:assert/strict";
import { bootApp, click, waitFor } from "./ui-harness.mjs";

test("app actions open sheets without desktop table dependencies", async () => {
  const user = {
    id: 2,
    username: "neo",
    role: "user",
    status: "active",
    created_at: "2026-01-01T00:00:00.000Z",
  };

  const { window, document } = await bootApp({
    path: "/apps",
    routes: {
      "GET /api/auth/me": { user, csrf_token: "csrf-token", max_active_keys: 2 },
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

  await waitFor(() => document.body.textContent.includes("Demo Game"));
  assert.ok(document.querySelector(".app-mobile-item"));

  click(window, document, '[data-action="app-add"]');
  await waitFor(() => document.querySelector("#app-form"));
  assert.ok(document.querySelector(".sheet-panel #app-form"));
  assert.ok(document.querySelector('button[type="submit"][form="app-form"]'));
  assert.match(document.querySelector("#app-form").textContent, /Target library/);
  assert.match(document.querySelector("#app-form").textContent, /Replacement URL/);
  click(window, document, '#modal-root [data-action="close-modal"]');
  await waitFor(() => document.querySelector("#modal-root").innerHTML === "");

  click(window, document, '.app-mobile-item [data-action="app-view"]');
  await waitFor(() => document.querySelector(".sheet-panel")?.textContent.includes("cdn.example.com"));
  assert.match(document.querySelector(".sheet-panel").textContent, /libDemo\.so/);
});
