import { fail, json, readPayload, clientIp } from "../lib/http.js";
import { sha256Hex } from "../lib/crypto.js";
import { validatePackageName } from "../lib/validate.js";
import { rateLimit } from "../lib/rate-limit.js";
import { isKeyFormatValid, hashUniqueKey } from "../lib/keys.js";

async function ipBucket(env, request) {
  const pepper = env.IP_PEPPER || "arc-ip";
  const digest = await sha256Hex(`${pepper}:${clientIp(request)}`);
  return digest.slice(0, 32);
}

async function resolveCore({ request, env, url, key = "", inlinePkg = "", body: prefetchedBody }) {
  let body = prefetchedBody;
  if (body === undefined) {
    body = {};
    if (request.method !== "GET" && request.method !== "HEAD") {
      body = await readPayload(request, 8 * 1024);
    }
  }

  const candidateKey = key || body.key || body.unique_key || body.unique_code;
  if (!isKeyFormatValid(candidateKey)) {
    fail(401, "INVALID_OR_REVOKED_KEY", "Invalid or revoked key.");
  }

  await rateLimit(env, `resolve:ip:${await ipBucket(env, request)}`, 600, 60);
  const keyHash = await hashUniqueKey(env, candidateKey);
  await rateLimit(env, `resolve:key:${keyHash.slice(0, 32)}`, 180, 60);

  const rawPkg =
    body.pkg ??
    body.package_name ??
    body.package ??
    url.searchParams.get("pkg") ??
    inlinePkg;

  let pkg;
  try {
    pkg = validatePackageName(rawPkg);
  } catch {
    fail(400, "BAD_REQUEST", "A valid pkg value is required.");
  }

  const keyRow = await env.DB.prepare(
    `SELECT k.id AS key_id, k.status AS key_status, k.user_id, u.status AS user_status
       FROM user_keys k
       JOIN users u ON u.id = k.user_id
      WHERE k.key_hash = ? LIMIT 1`,
  )
    .bind(keyHash)
    .first();

  if (!keyRow || keyRow.key_status !== "active") {
    fail(401, "INVALID_OR_REVOKED_KEY", "Invalid or revoked key.");
  }
  if (keyRow.user_status !== "active") {
    fail(403, "ACCOUNT_SUSPENDED", "This account is suspended.");
  }

  const app = await env.DB.prepare(
    `SELECT id, lib_name, url, status
       FROM apps WHERE user_id = ? AND package_name = ? LIMIT 1`,
  )
    .bind(keyRow.user_id, pkg)
    .first();

  if (!app) {
    fail(404, "PACKAGE_NOT_REGISTERED", "This package is not registered for the key owner.");
  }
  if (app.status !== "active") {
    fail(403, "APP_DISABLED", "This app is disabled.");
  }

  const now = new Date().toISOString();
  const staleThreshold = new Date(Date.now() - 60 * 1000).toISOString();
  await env.DB.prepare(
    `UPDATE user_keys SET last_used_at = ?
      WHERE id = ? AND (last_used_at IS NULL OR last_used_at < ?)`,
  )
    .bind(now, keyRow.key_id, staleThreshold)
    .run();

  return json({ success: true, libname: app.lib_name, url: app.url });
}

export function resolveByCode({ request, env, url, params }) {
  return resolveCore({ request, env, url, key: params[1] });
}

export function resolveByRequest({ request, env, url }) {
  const header = request.headers.get("authorization") || "";
  const match = /^Bearer\s+(.+)$/i.exec(header);
  return resolveCore({
    request,
    env,
    url,
    key: match ? match[1].trim() : "",
  });
}

export function resolveCompat({ request, env, url, params }) {
  return resolveCore({ request, env, url, key: params[1] });
}

export async function resolveCompatRoot({ request, env, url }) {
  let decoded = url.pathname;
  try {
    decoded = decodeURIComponent(url.pathname);
  } catch {
    fail(400, "BAD_REQUEST", "Malformed path.");
  }
  const marker = decoded.indexOf("|pkg=");
  if (marker < 2) {
    fail(400, "BAD_REQUEST", "Use /{unique_code}|pkg=<package>.");
  }
  const key = decoded.slice(1, marker);
  const inlinePkg = decoded.slice(marker + 5);
  return resolveCore({ request, env, url, key, inlinePkg });
}
