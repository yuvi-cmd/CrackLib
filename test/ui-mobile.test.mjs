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

test("professor more menu and referral sheets open as mobile panels", async () => {
  const { window, document, go } = await bootApp({
    path: "/users",
    routes: {
      "GET /api/auth/me": { user: professor, csrf_token: "csrf-token", max_active_keys: 2 },
      "GET /api/professor/users?q=&page=1&limit=20": {
        items: [student],
        total: 1,
        page: 1,
        limit: 20,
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
      "GET /api/professor/referrals/7/users?limit=100": {
        items: [student],
      },
    },
  });

  await waitFor(() => document.body.textContent.includes("student1"));
  click(window, document, '[data-action="open-more"]');
  await waitFor(() => document.querySelector(".sheet-panel"));
  assert.match(document.querySelector(".sheet-panel").textContent, /User accounts/);
  assert.match(document.querySelector(".sheet-panel").textContent, /Referral codes/);
  assert.match(document.querySelector(".sheet-panel").textContent, /Settings/);

  click(window, document, '#modal-root a[href="/settings"]');
  await waitFor(() => document.querySelector("#password-form"));
  assert.equal(document.querySelector("#modal-root").innerHTML, "");

  await go("/referrals");
  await waitFor(() => document.body.textContent.includes("Batch 2026"));
  click(window, document, '[data-action="referral-create"]');
  await waitFor(() => document.querySelector("#referral-form"));
  assert.ok(document.querySelector(".sheet-panel #referral-form"));
  assert.ok(document.querySelector('#referral-form [name="account_limit"]'));
  assert.ok(document.querySelector('#referral-form [name="expires_at"]'));
  assert.ok(document.querySelector('#referral-form [name="make_default"]'));
  click(window, document, '#modal-root [data-action="close-modal"]');
  await waitFor(() => document.querySelector("#modal-root").innerHTML === "");

  click(window, document, '[data-action="referral-users"]');
  await waitFor(() => document.querySelector("#referral-users-body")?.textContent.includes("student1"));
  assert.ok(document.querySelector("#referral-users-body .user-mobile-item"));
});

