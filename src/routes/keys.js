import { fail, json, assertSameOrigin } from "../lib/http.js";
import { requireAuth, requireCsrf } from "../lib/session.js";
import { rateLimit } from "../lib/rate-limit.js";
import { writeAudit } from "../lib/audit.js";
import {
  MAX_ACTIVE_KEYS,
  generateUniqueKey,
  keyPrefix,
  hashUniqueKey,
} from "../lib/keys.js";

export async function list({ env, session }) {
  requireAuth(session);
  const rows = await env.DB.prepare(
    `SELECT id, key_prefix, status, created_at, revoked_at, last_used_at
       FROM user_keys WHERE user_id = ?
      ORDER BY created_at DESC`,
  )
    .bind(session.user.id)
    .all();

  const items = (rows.results || []).map((row) => ({
    id: row.id,
    key_prefix: row.key_prefix,
    status: row.status,
    created_at: row.created_at,
    revoked_at: row.revoked_at,
    last_used_at: row.last_used_at,
  }));

  return json({
    success: true,
    max_active_keys: MAX_ACTIVE_KEYS,
    active_count: items.filter((item) => item.status === "active").length,
    items,
  });
}

export async function create({ request, env, session }) {
  requireAuth(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);
  await rateLimit(env, `keygen:user:${session.user.id}`, 10, 3600);

  const key = generateUniqueKey();
  const hash = await hashUniqueKey(env, key);
  const now = new Date().toISOString();

  const result = await env.DB.prepare(
    `INSERT INTO user_keys (user_id, key_hash, key_prefix, status, created_at)
     SELECT ?1, ?2, ?3, 'active', ?4
      WHERE (SELECT COUNT(*) FROM user_keys WHERE user_id = ?1 AND status = 'active') < ?5`,
  )
    .bind(session.user.id, hash, keyPrefix(key), now, MAX_ACTIVE_KEYS)
    .run();

  if (!result.meta.changes) {
    fail(409, "KEY_LIMIT_REACHED", `You already have ${MAX_ACTIVE_KEYS} active keys.`);
  }

  const keyId = Number(result.meta.last_row_id);
  await writeAudit(env, session.user.id, "key.create", "key", keyId, {
    key_prefix: keyPrefix(key),
  });

  return json(
    {
      success: true,
      key: {
        id: keyId,
        key,
        key_prefix: keyPrefix(key),
        status: "active",
        created_at: now,
      },
      note: "Store this key now. It cannot be displayed again.",
    },
    201,
  );
}

export async function revoke({ request, env, session, params }) {
  requireAuth(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);

  const id = Number.parseInt(params[1], 10);
  if (!Number.isInteger(id) || id <= 0) fail(404, "NOT_FOUND", "Key not found.");

  const now = new Date().toISOString();
  const result = await env.DB.prepare(
    `UPDATE user_keys SET status = 'revoked', revoked_at = ?
      WHERE id = ? AND user_id = ? AND status = 'active'`,
  )
    .bind(now, id, session.user.id)
    .run();

  if (!result.meta.changes) fail(404, "NOT_FOUND", "Active key not found.");

  await writeAudit(env, session.user.id, "key.revoke", "key", id, {});

  return json({ success: true });
}
