import test from "node:test";
import assert from "node:assert/strict";
import { bootApp, waitFor } from "./ui-harness.mjs";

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
};

test("legacy professor routes redirect to clean user management routes", async () => {
  const { document, location, go } = await bootApp({
    path: "/professor/users",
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
    },
  });

  await waitFor(() => location.pathname === "/users");
  await waitFor(() => document.body.textContent.includes("student1"));
  assert.equal(location.search, "");

  await go("/professor/referrals");
  await waitFor(() => location.pathname === "/referrals");
  await waitFor(() => document.body.textContent.includes("Batch 2026"));
  assert.equal(location.search, "");
});
