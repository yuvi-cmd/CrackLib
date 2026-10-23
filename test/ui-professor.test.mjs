import test from "node:test";
import assert from "node:assert/strict";
import { bootApp, click, waitFor } from "./ui-harness.mjs";

const professor = {
  id: 1,
  username: "prof",
  role: "professor",
  status: "active",
  created_at: "2026-01-01T00:00:00.000Z",
};

const student = {
  id: 5,
  username: "student1",
  role: "user",
  status: "active",
  created_at: "2026-02-01T00:00:00.000Z",
  app_count: 2,
  active_keys: 1,
  revoked_keys: 0,
  referral_code: "REF-ABC123",
};

test("professor user list, detail modal and referrals render", async () => {
  const { window, document, go } = await bootApp({
    path: "/professor/users",
    routes: {
      "GET /api/auth/me": { user: professor, csrf_token: "csrf-token", max_active_keys: 2 },
      "GET /api/professor/users?q=&page=1&limit=20": {
        items: [student],
        total: 1,
        page: 1,
        limit: 20,
      },
      "GET /api/professor/users/5": {
        user: student,
        apps: [{ app_name: "Demo", package_name: "com.example.demo", status: "active" }],
        keys: [{ key_prefix: "ARC-AbCdEfGh", status: "active", last_used_at: null }],
      },
      "GET /api/professor/users/5/audit?limit=10": {
        items: [{ action: "register", created_at: "2026-02-01T00:00:00.000Z" }],
      },
      "GET /api/professor/referrals?page=1&limit=20": {
        items: [
          {
            id: 7,
            code: "REF-ABC123",
            description: "Batch 2026",
            account_limit: 50,
            registrations_used: 1,
            remaining: 49,
            status: "active",
            is_default: true,
            is_expired: false,
            usable: true,
            expires_at: null,
            created_at: "2026-01-01T00:00:00.000Z",
          },
        ],
        total: 1,
        page: 1,
        limit: 20,
      },
    },
  });

  await waitFor(() => document.body.textContent.includes("student1"));
  assert.match(document.body.textContent, /REF-ABC123/);
  assert.ok(document.querySelector(".user-mobile-item"));

  click(window, document, '[data-action="user-detail"][data-id="5"]');
  await waitFor(() => document.querySelector("#user-detail-body")?.textContent.includes("com.example.demo"));
  assert.match(document.body.textContent, /Account details/);
  assert.match(document.body.textContent, /ARC-AbCdEfGh/);

  click(window, document, '#modal-root [data-action="close-modal"]');
  await waitFor(() => document.querySelector("#modal-root").innerHTML === "");

  await go("/professor/referrals");
  await waitFor(() => document.body.textContent.includes("Batch 2026"));
  assert.match(document.body.textContent, /1 \/ 50/);
  assert.match(document.body.textContent, /default/);
});
