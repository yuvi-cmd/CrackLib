import { fail, json, readPayload, assertSameOrigin } from "../lib/http.js";
import {
  parsePagination,
  escapeLike,
  validateAccountLimit,
  validateExpiry,
  validateDescription,
} from "../lib/validate.js";
import { requireProfessor, requireCsrf } from "../lib/session.js";
import { writeAudit } from "../lib/audit.js";
import {
  generateReferralCode,
  referralIsUsable,
  referralIsExpired,
  referralRemaining,
} from "../lib/referrals.js";

function parseId(value) {
  const id = Number.parseInt(value, 10);
  if (!Number.isInteger(id) || id <= 0) fail(404, "NOT_FOUND", "Record not found.");
  return id;
}

function parseMetadata(value) {
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function referralView(row) {
  return {
    id: row.id,
    code: row.code,
    description: row.description,
    account_limit: Number(row.account_limit),
    registrations_used: Number(row.registrations_used),
    remaining: referralRemaining(row),
    expires_at: row.expires_at,
    status: row.status,
    is_default: Number(row.is_default) === 1,
    is_expired: referralIsExpired(row),
    usable: referralIsUsable(row),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

const USER_SELECT = `
  SELECT u.id, u.username, u.role, u.status, u.created_at,
         rc.code AS referral_code,
         (SELECT COUNT(*) FROM apps a WHERE a.user_id = u.id) AS app_count,
         (SELECT COUNT(*) FROM user_keys k WHERE k.user_id = u.id AND k.status = 'active') AS active_keys,
         (SELECT COUNT(*) FROM user_keys k WHERE k.user_id = u.id AND k.status = 'revoked') AS revoked_keys
    FROM users u
    LEFT JOIN referral_codes rc ON rc.id = u.referral_code_id`;

function userView(row) {
  return {
    id: row.id,
    username: row.username,
    role: row.role,
    status: row.status,
    created_at: row.created_at,
    referral_code: row.referral_code || null,
    app_count: Number(row.app_count || 0),
    active_keys: Number(row.active_keys || 0),
    revoked_keys: Number(row.revoked_keys || 0),
  };
}

export async function listUsers({ env, session, url }) {
  requireProfessor(session);
  const { page, limit, offset } = parsePagination(url, { defaultLimit: 20, maxLimit: 50 });
  const q = String(url.searchParams.get("q") || "").trim();

  let where = "";
  const binds = [];
  if (q) {
    where = " WHERE u.username LIKE ? ESCAPE '\\'";
    binds.push(`%${escapeLike(q)}%`);
  }

  const totalRow = await env.DB.prepare(
    `SELECT COUNT(*) AS total FROM users u${where}`,
  )
    .bind(...binds)
    .first();

  const rows = await env.DB.prepare(
    `${USER_SELECT}${where} ORDER BY u.created_at DESC LIMIT ? OFFSET ?`,
  )
    .bind(...binds, limit, offset)
    .all();

  return json({
    success: true,
    page,
    limit,
    total: Number(totalRow?.total || 0),
    items: (rows.results || []).map(userView),
  });
}

export async function userDetail({ env, session, params }) {
  requireProfessor(session);
  const id = parseId(params[1]);
  const row = await env.DB.prepare(`${USER_SELECT} WHERE u.id = ?`)
    .bind(id)
    .first();
  if (!row) fail(404, "NOT_FOUND", "User not found.");

  const apps = await env.DB.prepare(
    `SELECT id, app_name, package_name, lib_name, url, status, created_at
       FROM apps WHERE user_id = ? ORDER BY created_at DESC`,
  )
    .bind(id)
    .all();
  const keys = await env.DB.prepare(
    `SELECT id, key_prefix, status, created_at, revoked_at, last_used_at
       FROM user_keys WHERE user_id = ? ORDER BY created_at DESC`,
  )
    .bind(id)
    .all();

  return json({
    success: true,
    user: userView(row),
    apps: apps.results || [],
    keys: keys.results || [],
  });
}

export async function userAudit({ env, session, params, url }) {
  requireProfessor(session);
  const id = parseId(params[1]);
  const user = await env.DB.prepare("SELECT id FROM users WHERE id = ?").bind(id).first();
  if (!user) fail(404, "NOT_FOUND", "User not found.");

  const { page, limit, offset } = parsePagination(url, { defaultLimit: 20, maxLimit: 50 });
  const totalRow = await env.DB.prepare(
    "SELECT COUNT(*) AS total FROM audit_logs WHERE actor_user_id = ?",
  )
    .bind(id)
    .first();
  const rows = await env.DB.prepare(
    `SELECT action, target_type, target_id, created_at, safe_metadata
       FROM audit_logs WHERE actor_user_id = ?
      ORDER BY created_at DESC LIMIT ? OFFSET ?`,
  )
    .bind(id, limit, offset)
    .all();

  return json({
    success: true,
    page,
    limit,
    total: Number(totalRow?.total || 0),
    items: (rows.results || []).map((row) => ({
      action: row.action,
      target_type: row.target_type,
      target_id: row.target_id,
      created_at: row.created_at,
      metadata: parseMetadata(row.safe_metadata),
    })),
  });
}

async function loadTargetUser(env, id) {
  const user = await env.DB.prepare("SELECT id, username, role, status FROM users WHERE id = ?")
    .bind(id)
    .first();
  if (!user) fail(404, "NOT_FOUND", "User not found.");
  if (user.role === "professor") {
    fail(400, "FORBIDDEN", "The professor account cannot be modified here.");
  }
  return user;
}

export async function suspendUser({ request, env, session, params }) {
  requireProfessor(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);

  const id = parseId(params[1]);
  const user = await loadTargetUser(env, id);
  const now = new Date().toISOString();

  await env.DB.batch([
    env.DB.prepare("UPDATE users SET status = 'suspended', updated_at = ? WHERE id = ?").bind(
      now,
      id,
    ),
    env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(id),
  ]);

  await writeAudit(env, session.user.id, "user.suspend", "user", id, {
    username: user.username,
  });

  return json({ success: true });
}

export async function reactivateUser({ request, env, session, params }) {
  requireProfessor(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);

  const id = parseId(params[1]);
  const user = await loadTargetUser(env, id);
  await env.DB.prepare("UPDATE users SET status = 'active', updated_at = ? WHERE id = ?")
    .bind(new Date().toISOString(), id)
    .run();

  await writeAudit(env, session.user.id, "user.reactivate", "user", id, {
    username: user.username,
  });

  return json({ success: true });
}

export async function revokeUserKeys({ request, env, session, params }) {
  requireProfessor(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);

  const id = parseId(params[1]);
  const user = await loadTargetUser(env, id);
  const now = new Date().toISOString();

  const result = await env.DB.prepare(
    `UPDATE user_keys SET status = 'revoked', revoked_at = ?
      WHERE user_id = ? AND status = 'active'`,
  )
    .bind(now, id)
    .run();

  await writeAudit(env, session.user.id, "user.revoke_keys", "user", id, {
    username: user.username,
    revoked: Number(result.meta.changes || 0),
  });

  return json({ success: true, revoked: Number(result.meta.changes || 0) });
}

export async function listReferrals({ env, session, url }) {
  requireProfessor(session);
  const { page, limit, offset } = parsePagination(url, { defaultLimit: 20, maxLimit: 50 });

  const totalRow = await env.DB.prepare("SELECT COUNT(*) AS total FROM referral_codes").first();
  const rows = await env.DB.prepare(
    `SELECT id, code, description, account_limit, registrations_used, expires_at,
            status, is_default, created_at, updated_at
       FROM referral_codes ORDER BY created_at DESC LIMIT ? OFFSET ?`,
  )
    .bind(limit, offset)
    .all();

  return json({
    success: true,
    page,
    limit,
    total: Number(totalRow?.total || 0),
    items: (rows.results || []).map(referralView),
  });
}

export async function createReferral({ request, env, session }) {
  requireProfessor(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);

  const body = await readPayload(request, 16 * 1024);
  const description = validateDescription(body.description);
  const accountLimit = validateAccountLimit(body.account_limit);
  const expiresAt = validateExpiry(body.expires_at, { requireFuture: true });
  const now = new Date().toISOString();

  let created = null;
  for (let attempt = 0; attempt < 5 && !created; ++attempt) {
    const code = generateReferralCode();
    try {
      created = await env.DB.prepare(
        `INSERT INTO referral_codes
           (code, description, account_limit, registrations_used, expires_at, status, is_default, created_by, created_at, updated_at)
         VALUES (?, ?, ?, 0, ?, 'active', 0, ?, ?, ?)
         RETURNING id, code, description, account_limit, registrations_used, expires_at, status, is_default, created_at, updated_at`,
      )
        .bind(code, description || null, accountLimit, expiresAt, session.user.id, now, now)
        .first();
    } catch (err) {
      if (!/UNIQUE|constraint/i.test(String(err && err.message))) throw err;
    }
  }

  if (!created) fail(500, "INTERNAL_ERROR", "Could not generate a unique referral code.");

  await writeAudit(env, session.user.id, "referral.create", "referral", created.id, {
    code: created.code,
    account_limit: accountLimit,
  });

  return json({ success: true, referral: referralView(created) }, 201);
}

export async function updateReferral({ request, env, session, params }) {
  requireProfessor(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);

  const id = parseId(params[1]);
  const existing = await env.DB.prepare("SELECT * FROM referral_codes WHERE id = ?")
    .bind(id)
    .first();
  if (!existing) fail(404, "NOT_FOUND", "Referral not found.");

  const body = await readPayload(request, 16 * 1024);
  const description =
    body.description !== undefined ? validateDescription(body.description) : existing.description;
  const accountLimit =
    body.account_limit !== undefined
      ? validateAccountLimit(body.account_limit)
      : Number(existing.account_limit);
  const expiresAt =
    body.expires_at !== undefined
      ? validateExpiry(body.expires_at, { requireFuture: false })
      : existing.expires_at;

  if (accountLimit < Number(existing.registrations_used)) {
    fail(
      400,
      "VALIDATION_ERROR",
      "Account limit cannot be lower than the number of registrations already used.",
    );
  }

  const now = new Date().toISOString();
  await env.DB.prepare(
    `UPDATE referral_codes
        SET description = ?, account_limit = ?, expires_at = ?, updated_at = ?
      WHERE id = ?`,
  )
    .bind(description || null, accountLimit, expiresAt, now, id)
    .run();

  await writeAudit(env, session.user.id, "referral.update", "referral", id, {
    code: existing.code,
    account_limit: accountLimit,
  });

  const updated = await env.DB.prepare("SELECT * FROM referral_codes WHERE id = ?").bind(id).first();
  return json({ success: true, referral: referralView(updated) });
}

async function changeReferralStatus({ request, env, session, params, status, action }) {
  requireProfessor(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);

  const id = parseId(params[1]);
  const existing = await env.DB.prepare("SELECT * FROM referral_codes WHERE id = ?")
    .bind(id)
    .first();
  if (!existing) fail(404, "NOT_FOUND", "Referral not found.");

  const now = new Date().toISOString();
  const nextDefault = status === "active" ? Number(existing.is_default) : 0;
  await env.DB.prepare(
    "UPDATE referral_codes SET status = ?, is_default = ?, updated_at = ? WHERE id = ?",
  )
    .bind(status, nextDefault, now, id)
    .run();

  await writeAudit(env, session.user.id, action, "referral", id, {
    code: existing.code,
    status,
  });

  return json({ success: true });
}

export function disableReferral(ctx) {
  return changeReferralStatus({ ...ctx, status: "disabled", action: "referral.disable" });
}

export function enableReferral(ctx) {
  return changeReferralStatus({ ...ctx, status: "active", action: "referral.enable" });
}

export function revokeReferral(ctx) {
  return changeReferralStatus({ ...ctx, status: "revoked", action: "referral.revoke" });
}

export async function setDefaultReferral({ request, env, session, params }) {
  requireProfessor(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);

  const id = parseId(params[1]);
  const referral = await env.DB.prepare("SELECT * FROM referral_codes WHERE id = ?")
    .bind(id)
    .first();
  if (!referral) fail(404, "NOT_FOUND", "Referral not found.");
  if (!referralIsUsable(referral)) {
    fail(400, "REFERRAL_NOT_USABLE", "Only an active, unexpired, non-exhausted referral can be default.");
  }

  const now = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare(
      "UPDATE referral_codes SET is_default = 0, updated_at = ? WHERE is_default = 1",
    ).bind(now),
    env.DB.prepare(
      "UPDATE referral_codes SET is_default = 1, updated_at = ? WHERE id = ?",
    ).bind(now, id),
  ]);

  await writeAudit(env, session.user.id, "referral.default", "referral", id, {
    code: referral.code,
  });

  return json({ success: true, default_referral_code: referral.code });
}

export async function clearDefaultReferral({ request, env, session }) {
  requireProfessor(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);

  await env.DB.prepare(
    "UPDATE referral_codes SET is_default = 0, updated_at = ? WHERE is_default = 1",
  )
    .bind(new Date().toISOString())
    .run();

  await writeAudit(env, session.user.id, "referral.default_clear", "referral", null, {});
  return json({ success: true });
}

export async function referralUsers({ env, session, params, url }) {
  requireProfessor(session);
  const id = parseId(params[1]);
  const referral = await env.DB.prepare("SELECT id, code FROM referral_codes WHERE id = ?")
    .bind(id)
    .first();
  if (!referral) fail(404, "NOT_FOUND", "Referral not found.");

  const { page, limit, offset } = parsePagination(url, { defaultLimit: 20, maxLimit: 100 });
  const totalRow = await env.DB.prepare(
    "SELECT COUNT(*) AS total FROM users WHERE referral_code_id = ?",
  )
    .bind(id)
    .first();
  const rows = await env.DB.prepare(
    `SELECT id, username, status, created_at
       FROM users WHERE referral_code_id = ?
      ORDER BY created_at DESC LIMIT ? OFFSET ?`,
  )
    .bind(id, limit, offset)
    .all();

  return json({
    success: true,
    referral: { id: referral.id, code: referral.code },
    page,
    limit,
    total: Number(totalRow?.total || 0),
    items: rows.results || [],
  });
}
