// User key create, list, reveal, revoke and delete routes.

async function keysList({ env, session }) {
  requireAuth(session);
  const rows = await env.DB.prepare(
    `SELECT id, key_prefix, status, created_at, revoked_at, last_used_at, (key_value IS NOT NULL) AS can_copy
       FROM user_keys WHERE user_id = ? ORDER BY created_at DESC`,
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
    can_copy: Boolean(row.can_copy),
  }));
  return json({
    success: true,
    max_active_keys: MAX_ACTIVE_KEYS,
    active_count: items.filter((item) => item.status === "active").length,
    items,
  });
}

async function keyCreate({ request, env, session }) {
  requireAuth(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);
  await rateLimit(env, `keygen:user:${session.user.id}`, 10, 3600);
  const key = generateUniqueKey();
  const hash = await hashApiKey(env, key);
  const sealed = await sealUniqueKey(env, key);
  const now = new Date().toISOString();
  const result = await env.DB.prepare(
    `INSERT INTO user_keys (user_id, key_hash, key_prefix, key_value, status, created_at)
     SELECT ?1, ?2, ?3, ?4, 'active', ?5
      WHERE (SELECT COUNT(*) FROM user_keys WHERE user_id = ?1 AND status = 'active') < ?6`,
  )
    .bind(session.user.id, hash, keyPrefix(key), sealed, now, MAX_ACTIVE_KEYS)
    .run();
  if (!result.meta.changes) fail(409, "KEY_LIMIT_REACHED", `You already have ${MAX_ACTIVE_KEYS} active keys.`);
  const keyId = Number(result.meta.last_row_id);
  await writeAudit(env, session.user.id, "key.create", "key", keyId, { key_prefix: keyPrefix(key) });
  return json(
    { success: true, key: { id: keyId, key, key_prefix: keyPrefix(key), status: "active", created_at: now }, note: "You can copy this key again from the Keys page." },
    201,
  );
}

async function keyReveal({ request, env, session, params }) {
  requireAuth(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);
  const id = parseId(params[1]);
  const row = await env.DB.prepare("SELECT id, key_prefix, key_value, status FROM user_keys WHERE id = ? AND user_id = ?")
    .bind(id, session.user.id)
    .first();
  if (!row) fail(404, "NOT_FOUND", "Key not found.");
  const key = await openUniqueKey(env, row.key_value);
  if (!key) fail(409, "KEY_NOT_STORED", "The copy for this key is not available. Delete it and generate a new key.");
  await writeAudit(env, session.user.id, "key.copy", "key", id, { key_prefix: row.key_prefix });
  return json({ success: true, key: { id, key } });
}

async function keyRevoke({ request, env, session, params }) {
  requireAuth(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);
  const id = parseId(params[1]);
  const now = new Date().toISOString();
  const result = await env.DB.prepare(
    `UPDATE user_keys SET status = 'revoked', revoked_at = ? WHERE id = ? AND user_id = ? AND status = 'active'`,
  )
    .bind(now, id, session.user.id)
    .run();
  if (!result.meta.changes) fail(404, "NOT_FOUND", "Active key not found.");
  await writeAudit(env, session.user.id, "key.revoke", "key", id, {});
  return json({ success: true });
}

async function keyRemove({ request, env, session, params }) {
  requireAuth(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);
  const id = parseId(params[1]);
  const row = await env.DB.prepare("SELECT key_prefix, status FROM user_keys WHERE id = ? AND user_id = ?").bind(id, session.user.id).first();
  if (!row) fail(404, "NOT_FOUND", "Key not found.");
  await env.DB.prepare("DELETE FROM user_keys WHERE id = ? AND user_id = ?").bind(id, session.user.id).run();
  await writeAudit(env, session.user.id, "key.delete", "key", id, { key_prefix: row.key_prefix, was_active: row.status === "active" });
  return json({ success: true });
}
