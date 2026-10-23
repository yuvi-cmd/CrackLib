import test from "node:test";
import assert from "node:assert/strict";
import { bootApp, click, waitFor } from "./ui-harness.mjs";

test("auth pages render and prefill the default referral", async () => {
  const { window, document } = await bootApp({
    path: "/login",
    routes: {
      "GET /api/auth/me": {
        status: 401,
        data: { success: false, error: { code: "UNAUTHORIZED", message: "Sign in required." } },
      },
      "GET /api/public/config": {
        default_referral_code: "REF-DEMO01",
        default_referral_valid: true,
        max_active_keys: 2,
      },
    },
  });

  await waitFor(() => document.querySelector("#login-form"));
  assert.match(document.body.textContent, /Welcome back/);
  assert.ok(document.querySelector('input[name="username"]'));

  click(window, document, 'a[href="/register"][data-link]');
  await waitFor(() => document.querySelector("#register-form"));
  await waitFor(() => document.querySelector("#referral-input")?.value === "REF-DEMO01");
  assert.match(document.body.textContent, /Create your account/);
  assert.match(document.body.textContent, /Default referral code applied/);
});
