import {
  ApiError,
  json,
  assertSameOrigin,
} from "./lib/http.js";
import { loadSession, requireAuth, requireProfessor, requireCsrf } from "./lib/session.js";
import * as auth from "./routes/auth.js";
import * as profile from "./routes/profile.js";
import * as apps from "./routes/apps.js";
import * as keys from "./routes/keys.js";
import * as professor from "./routes/professor.js";
import * as resolve from "./routes/resolve.js";

const ROUTES = [
  { method: "POST", re: /^\/api\/auth\/register$/, auth: "none", handler: auth.register },
  { method: "POST", re: /^\/api\/auth\/login$/, auth: "none", handler: auth.login },
  { method: "POST", re: /^\/api\/auth\/logout$/, auth: "user", handler: auth.logout },
  { method: "GET", re: /^\/api\/auth\/me$/, auth: "user", handler: auth.me },
  { method: "POST", re: /^\/api\/setup\/professor$/, auth: "none", handler: auth.setupProfessor },
  { method: "GET", re: /^\/api\/public\/config$/, auth: "none", handler: auth.publicConfig },

  { method: "GET", re: /^\/api\/me\/overview$/, auth: "user", handler: profile.overview },
  { method: "GET", re: /^\/api\/me\/activity$/, auth: "user", handler: profile.activity },
  { method: "POST", re: /^\/api\/me\/password$/, auth: "user", handler: profile.changePassword },

  { method: "GET", re: /^\/api\/apps$/, auth: "user", handler: apps.list },
  { method: "POST", re: /^\/api\/apps$/, auth: "user", handler: apps.create },
  { method: "GET", re: /^\/api\/apps\/(\d+)$/, auth: "user", handler: apps.get },
  { method: "PUT", re: /^\/api\/apps\/(\d+)$/, auth: "user", handler: apps.update },
  { method: "DELETE", re: /^\/api\/apps\/(\d+)$/, auth: "user", handler: apps.remove },

  { method: "GET", re: /^\/api\/keys$/, auth: "user", handler: keys.list },
  { method: "POST", re: /^\/api\/keys$/, auth: "user", handler: keys.create },
  { method: "POST", re: /^\/api\/keys\/(\d+)\/revoke$/, auth: "user", handler: keys.revoke },

  { method: "GET", re: /^\/api\/professor\/users$/, auth: "professor", handler: professor.listUsers },
  { method: "GET", re: /^\/api\/professor\/users\/(\d+)$/, auth: "professor", handler: professor.userDetail },
  { method: "GET", re: /^\/api\/professor\/users\/(\d+)\/audit$/, auth: "professor", handler: professor.userAudit },
  { method: "POST", re: /^\/api\/professor\/users\/(\d+)\/suspend$/, auth: "professor", handler: professor.suspendUser },
  { method: "POST", re: /^\/api\/professor\/users\/(\d+)\/reactivate$/, auth: "professor", handler: professor.reactivateUser },
  { method: "POST", re: /^\/api\/professor\/users\/(\d+)\/revoke-keys$/, auth: "professor", handler: professor.revokeUserKeys },

  { method: "GET", re: /^\/api\/professor\/referrals$/, auth: "professor", handler: professor.listReferrals },
  { method: "POST", re: /^\/api\/professor\/referrals$/, auth: "professor", handler: professor.createReferral },
  { method: "DELETE", re: /^\/api\/professor\/referrals\/default$/, auth: "professor", handler: professor.clearDefaultReferral },
  { method: "PATCH", re: /^\/api\/professor\/referrals\/(\d+)$/, auth: "professor", handler: professor.updateReferral },
  { method: "POST", re: /^\/api\/professor\/referrals\/(\d+)\/enable$/, auth: "professor", handler: professor.enableReferral },
  { method: "POST", re: /^\/api\/professor\/referrals\/(\d+)\/disable$/, auth: "professor", handler: professor.disableReferral },
  { method: "POST", re: /^\/api\/professor\/referrals\/(\d+)\/revoke$/, auth: "professor", handler: professor.revokeReferral },
  { method: "POST", re: /^\/api\/professor\/referrals\/(\d+)\/default$/, auth: "professor", handler: professor.setDefaultReferral },
  { method: "GET", re: /^\/api\/professor\/referrals\/(\d+)\/users$/, auth: "professor", handler: professor.referralUsers },

  { method: "POST", re: /^\/api\/v1\/resolve$/, auth: "none", handler: resolve.resolveByBearer },
  { method: "POST", re: /^\/api\/v1\/resolve\/([^/]+)$/, auth: "none", handler: resolve.resolveByCode },
  { method: "POST", re: /^\/api\/v1\/compat\/([^/]+)$/, auth: "none", handler: resolve.resolveCompat },
];

function normalizePath(pathname) {
  if (pathname.length > 1 && pathname.endsWith("/")) return pathname.replace(/\/+$/, "");
  return pathname;
}

function errorResponse(err) {
  if (err instanceof ApiError) {
    return json(
      { success: false, error: err.code, message: err.message },
      err.status,
    );
  }
  console.error("unhandled_api_error", err && err.message ? err.message : String(err));
  return json(
    { success: false, error: "INTERNAL_ERROR", message: "Something went wrong." },
    500,
  );
}

async function handleApi(request, env, ctx) {
  const missingSecrets = ["KEY_PEPPER", "PASSWORD_PEPPER", "IP_PEPPER"].filter(
    (name) => !env[name],
  );
  if (missingSecrets.length) {
    console.error("missing_required_secrets", missingSecrets.join(","));
    return json(
      {
        success: false,
        error: "CONFIG_ERROR",
        message: "Server configuration is incomplete.",
      },
      500,
    );
  }

  const url = new URL(request.url);
  const path = normalizePath(url.pathname);

  let route = null;
  let params = null;
  for (const candidate of ROUTES) {
    if (candidate.method !== request.method) continue;
    const match = candidate.re.exec(path);
    if (match) {
      route = candidate;
      params = match;
      break;
    }
  }

  if (!route) {
    return json(
      { success: false, error: "NOT_FOUND", message: "API route not found." },
      404,
    );
  }

  try {
    let session = null;
    if (route.auth !== "none") {
      session = await loadSession(request, env);
      if (route.auth === "professor") requireProfessor(session);
      else requireAuth(session);

      if (!["GET", "HEAD", "OPTIONS"].includes(request.method)) {
        requireCsrf(request, session);
        assertSameOrigin(request, env);
      }
    }
    return await route.handler({ request, env, ctx, url, params, session });
  } catch (err) {
    return errorResponse(err);
  }
}

function safeDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function isLegacyResolvePath(pathname) {
  const decoded = safeDecode(pathname);
  return /^\/[^/]+\|pkg=/.test(decoded);
}

function withStaticSecurityHeaders(response, request) {
  const headers = new Headers(response.headers);
  headers.set("x-frame-options", "DENY");
  headers.set("x-content-type-options", "nosniff");
  headers.set("referrer-policy", "no-referrer");
  headers.set("x-robots-tag", "noindex, nofollow");
  headers.set("permissions-policy", "geolocation=(), microphone=(), camera=()");
  headers.set("cross-origin-opener-policy", "same-origin");
  headers.set(
    "content-security-policy",
    "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  );
  if (new URL(request.url).protocol === "https:") {
    headers.set("strict-transport-security", "max-age=31536000; includeSubDomains");
  }
  return new Response(request.method === "HEAD" ? null : response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      return handleApi(request, env, ctx);
    }

    if (request.method === "POST" && isLegacyResolvePath(url.pathname)) {
      try {
        return await resolve.resolveCompatRoot({ request, env, ctx, url });
      } catch (err) {
        return errorResponse(err);
      }
    }

    const response = await env.ASSETS.fetch(request);
    return withStaticSecurityHeaders(response, request);
  },

  async scheduled(event, env, ctx) {
    const now = new Date();
    const iso = now.toISOString();
    const rateCutoff = Math.floor(now.getTime() / 1000) - 86400;
    const auditCutoff = new Date(now.getTime() - 365 * 86400 * 1000).toISOString();
    ctx.waitUntil(
      env.DB.batch([
        env.DB.prepare("DELETE FROM rate_limits WHERE window_start < ?").bind(rateCutoff),
        env.DB.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(iso),
        env.DB.prepare("DELETE FROM audit_logs WHERE created_at < ?").bind(auditCutoff),
      ]),
    );
  },
};
