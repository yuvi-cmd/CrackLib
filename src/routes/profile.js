import { fail, json, readPayload } from "../lib/http.js";
import { hashPassword, verifyPassword } from "../lib/crypto.js";
import { validatePassword, parsePagination } from "../lib/validate.js";
import { requireAuth, requireCsrf } from "../lib/session.js";
import { rateLimit } from "../lib/rate-limit.js";
import { writeAudit } from "../lib/audit.js";

function parseMetadata(value) {
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

export async function overview({ env, session }) {
  requireAuth(session);
  const userId = session.user.id;

  const stats = await env.DB.prepare(
    `SELECT
       (SELECT COUNT(*) FROM apps WHERE user_id = ?1) AS app_count,
       (SELECT COUNT(*) FROM user_keys WHERE user_id = ?1 AND status = 'active') AS active_keys,
       (SELECT COUNT(*) FROM user_keys WHERE user_id = ?1 AND status = 'revoked') AS revoked_keys`,
  )
    .bind(userId)
    .first();

  const activity = await env.DB.prepare(
    `SELECT action, target_type, target_id, created_at, safe_metadata
       FROM audit_logs WHERE actor_user_id = ?
      ORDER BY created_at DESC LIMIT 8`,
  )
    .bind(userId)
    .all();

  return json({
    success: true,
    stats: {
      apps: Number(stats?.app_count || 0),
      active_keys: Number(stats?.active_keys || 0),
      revoked_keys: Number(stats?.revoked_keys || 0),
    },
    account_created_at: session.user.created_at,
    recent_activity: (activity.results || []).map((row) => ({
      action: row.action,
      target_type: row.target_type,
      target_id: row.target_id,
      created_at: row.created_at,
      metadata: parseMetadata(row.safe_metadata),
    })),
  });
}

export async function activity({ request, env, session, url }) {
  requireAuth(session);
  const { page, limit, offset } = parsePagination(url, { defaultLimit: 20, maxLimit: 50 });

  const totalRow = await env.DB.prepare(
    "SELECT COUNT(*) AS total FROM audit_logs WHERE actor_user_id = ?",
  )
    .bind(session.user.id)
    .first();

  const rows = await env.DB.prepare(
    `SELECT action, target_type, target_id, created_at, safe_metadata
       FROM audit_logs WHERE actor_user_id = ?
      ORDER BY created_at DESC LIMIT ? OFFSET ?`,
  )
    .bind(session.user.id, limit, offset)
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

export async function changePassword({ request, env, session }) {
  requireAuth(session);
  requireCsrf(request, session);
  await rateLimit(env, `password:user:${session.user.id}`, 6, 3600);

  const body = await readPayload(request, 16 * 1024);
  const currentPassword = String(body.current_password ?? "");
  const newPassword = validatePassword(body.new_password);

  const row = await env.DB.prepare("SELECT password_hash FROM users WHERE id = ?")
    .bind(session.user.id)
    .first();
  if (!row) fail(401, "AUTH_REQUIRED", "Please sign in.");

  const valid = await verifyPassword(currentPassword, row.password_hash, env);
  if (!valid) {
    fail(400, "INVALID_CURRENT_PASSWORD", "Current password is incorrect.");
  }

  const same = await verifyPassword(newPassword, row.password_hash, env);
  if (same) {
    fail(400, "VALIDATION_ERROR", "New password must be different from the current password.");
  }

  const passwordHash = await hashPassword(newPassword, env);
  const now = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?").bind(
      passwordHash,
      now,
      session.user.id,
    ),
    env.DB.prepare("DELETE FROM sessions WHERE user_id = ? AND id <> ?").bind(
      session.user.id,
      session.sessionId,
    ),
  ]);

  await writeAudit(env, session.user.id, "password.change", "user", session.user.id, {
    other_sessions_revoked: true,
  });

  return json({ success: true });
}
