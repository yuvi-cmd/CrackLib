// Professor users and referral management routes.

async function professorOverview({ env, session }) {
  requireProfessor(session);
  const now = new Date().toISOString();
  const [users, activeUsers, premiumUsers, apps, keys, referrals, recent] = await Promise.all([
    env.DB.prepare("SELECT COUNT(*) AS total FROM users").first(),
    env.DB.prepare("SELECT COUNT(*) AS total FROM users WHERE status = 'active'").first(),
    env.DB.prepare(
      "SELECT COUNT(*) AS total FROM users WHERE role = 'professor' OR (premium_until IS NOT NULL AND premium_until > ?)",
    )
      .bind(now)
      .first(),
    env.DB.prepare("SELECT COUNT(*) AS total FROM apps").first(),
    env.DB.prepare("SELECT COUNT(*) AS total FROM user_keys WHERE status = 'active'").first(),
    env.DB.prepare("SELECT COUNT(*) AS total FROM referral_codes").first(),
    env.DB.prepare(
      `SELECT u.id, u.username, u.role, u.status, u.premium_until, u.created_at,
              (SELECT COUNT(*) FROM apps a WHERE a.user_id = u.id) AS app_count
         FROM users u ORDER BY u.created_at DESC LIMIT 6`,
    ).all(),
  ]);
  return json({
    success: true,
    stats: {
      users: Number(users?.total || 0),
      active_users: Number(activeUsers?.total || 0),
      premium_users: Number(premiumUsers?.total || 0),
      apps: Number(apps?.total || 0),
      active_keys: Number(keys?.total || 0),
      referrals: Number(referrals?.total || 0),
    },
    recent_users: (recent.results || []).map(userView),
  });
}

async function professorUsers({ env, session, url }) {
  requireProfessor(session);
  const { page, limit, offset } = parsePagination(url, { defaultLimit: 20, maxLimit: 100 });
  const q = String(url.searchParams.get("q") || "").trim();
  let where = "";
  const binds = [];
  if (q) {
    where = " WHERE u.username LIKE ? ESCAPE '\\'";
    binds.push(`%${escapeLike(q)}%`);
  }
  const totalRow = await env.DB.prepare(`SELECT COUNT(*) AS total FROM users u${where}`).bind(...binds).first();
  const rows = await env.DB.prepare(`${USER_SELECT}${where} ORDER BY u.created_at DESC LIMIT ? OFFSET ?`)
    .bind(...binds, limit, offset)
    .all();
  return json({ success: true, page, limit, total: Number(totalRow?.total || 0), items: (rows.results || []).map(userView) });
}

async function professorUserDetail({ env, session, params }) {
  requireProfessor(session);
  const id = parseId(params[1]);
  const row = await env.DB.prepare(`${USER_SELECT} WHERE u.id = ?`).bind(id).first();
  if (!row) fail(404, "NOT_FOUND", "User not found.");
  const [apps, keys] = await Promise.all([
    env.DB.prepare(
      `SELECT id, app_name, package_name, lib_name, url, status, created_at FROM apps WHERE user_id = ? ORDER BY created_at DESC`,
    )
      .bind(id)
      .all(),
    env.DB.prepare(
      `SELECT id, key_prefix, status, created_at, revoked_at, last_used_at FROM user_keys WHERE user_id = ? ORDER BY created_at DESC`,
    )
      .bind(id)
      .all(),
  ]);
  return json({ success: true, user: userView(row), apps: apps.results || [], keys: keys.results || [] });
}

async function professorUserAudit({ env, session, params, url }) {
  requireProfessor(session);
  const id = parseId(params[1]);
  const user = await env.DB.prepare("SELECT id FROM users WHERE id = ?").bind(id).first();
  if (!user) fail(404, "NOT_FOUND", "User not found.");
  const { limit } = parsePagination(url, { defaultLimit: 20, maxLimit: 100 });
  const rows = await env.DB.prepare(
    `SELECT action, target_type, target_id, created_at, safe_metadata
       FROM audit_logs WHERE actor_user_id = ? ORDER BY created_at DESC LIMIT ?`,
  )
    .bind(id, limit)
    .all();
  return json({ success: true, items: rows.results || [] });
}

async function loadTargetUser(env, id) {
  const user = await env.DB.prepare("SELECT id, username, role, status FROM users WHERE id = ?").bind(id).first();
  if (!user) fail(404, "NOT_FOUND", "User not found.");
  if (user.role === "professor") fail(400, "FORBIDDEN", "The professor account cannot be modified here.");
  return user;
}

async function deleteUser({ request, env, session, params }) {
  requireProfessor(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);
  const id = parseId(params[1]);
  const user = await loadTargetUser(env, id);
  await writeAudit(env, session.user.id, "user.delete", "user", id, { username: user.username });
  await env.DB.batch([
    env.DB.prepare("UPDATE audit_logs SET actor_user_id = NULL WHERE actor_user_id = ?").bind(id),
    env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(id),
    env.DB.prepare("DELETE FROM user_keys WHERE user_id = ?").bind(id),
    env.DB.prepare("DELETE FROM apps WHERE user_id = ?").bind(id),
    env.DB.prepare("DELETE FROM resolve_usage WHERE user_id = ?").bind(id),
    env.DB.prepare("DELETE FROM users WHERE id = ?").bind(id),
  ]);
  return json({ success: true, deleted_user_id: id });
}

async function suspendUser({ request, env, session, params }) {
  requireProfessor(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);
  const id = parseId(params[1]);
  const user = await loadTargetUser(env, id);
  const now = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare("UPDATE users SET status = 'suspended', updated_at = ? WHERE id = ?").bind(now, id),
    env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(id),
  ]);
  await writeAudit(env, session.user.id, "user.suspend", "user", id, { username: user.username });
  return json({ success: true });
}

async function reactivateUser({ request, env, session, params }) {
  requireProfessor(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);
  const id = parseId(params[1]);
  const user = await loadTargetUser(env, id);
  await env.DB.prepare("UPDATE users SET status = 'active', updated_at = ? WHERE id = ?")
    .bind(new Date().toISOString(), id)
    .run();
  await writeAudit(env, session.user.id, "user.reactivate", "user", id, { username: user.username });
  return json({ success: true });
}

async function revokeUserKeys({ request, env, session, params }) {
  requireProfessor(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);
  const id = parseId(params[1]);
  const user = await loadTargetUser(env, id);
  const now = new Date().toISOString();
  const result = await env.DB.prepare(
    `UPDATE user_keys SET status = 'revoked', revoked_at = ? WHERE user_id = ? AND status = 'active'`,
  )
    .bind(now, id)
    .run();
  await writeAudit(env, session.user.id, "user.revoke_keys", "user", id, { username: user.username, revoked: Number(result.meta.changes || 0) });
  return json({ success: true, revoked: Number(result.meta.changes || 0) });
}

async function grantPremium({ request, env, session, params }) {
  requireProfessor(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);
  const id = parseId(params[1]);
  const user = await loadTargetUser(env, id);
  const body = await readPayload(request, 4 * 1024);
  const days = validatePremiumDays(body.days);
  const now = new Date();
  const current = await env.DB.prepare("SELECT premium_until FROM users WHERE id = ?").bind(id).first();
  const currentExpiry = current?.premium_until ? new Date(current.premium_until) : null;
  const base = currentExpiry && Number.isFinite(currentExpiry.getTime()) && currentExpiry.getTime() > now.getTime()
    ? currentExpiry
    : now;
  const premiumUntil = new Date(base.getTime() + days * 86400000).toISOString();
  await env.DB.prepare("UPDATE users SET premium_until = ?, updated_at = ? WHERE id = ?")
    .bind(premiumUntil, now.toISOString(), id)
    .run();
  await writeAudit(env, session.user.id, "premium.grant", "user", id, {
    username: user.username,
    days,
    premium_until: premiumUntil,
  });
  return json({ success: true, premium: true, premium_until: premiumUntil, days });
}

async function revokePremium({ request, env, session, params }) {
  requireProfessor(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);
  const id = parseId(params[1]);
  const user = await loadTargetUser(env, id);
  await env.DB.prepare("UPDATE users SET premium_until = NULL, updated_at = ? WHERE id = ?")
    .bind(new Date().toISOString(), id)
    .run();
  await writeAudit(env, session.user.id, "premium.revoke", "user", id, { username: user.username });
  return json({ success: true, premium: false, premium_until: null });
}

async function professorDeadhand({ env, session }) {
  requireProfessor(session);
  return json({ success: true, ...(await deadhandState(env)) });
}

async function professorSetDeadhand({ request, env, session }) {
  requireProfessor(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);
  const body = await readPayload(request, 4 * 1024);
  if (typeof body.active !== "boolean") {
    fail(400, "VALIDATION_ERROR", "active must be true or false.");
  }
  await writeSetting(env, DEADHAND_SETTING, body.active ? "on" : "off", session.user.id);
  await writeAudit(
    env,
    session.user.id,
    body.active ? "deadhand.enable" : "deadhand.disable",
    "setting",
    DEADHAND_SETTING,
    { active: body.active },
  );
  return json({ success: true, active: body.active });
}

async function professorLogs({ env, session }) {
  requireProfessor(session);
  return json({ success: true, ...(await logsState(env)) });
}

async function professorSetLogs({ request, env, session }) {
  requireProfessor(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);
  const body = await readPayload(request, 4 * 1024);
  if (typeof body.enabled !== "boolean") {
    fail(400, "VALIDATION_ERROR", "enabled must be true or false.");
  }
  await writeSetting(env, LOGS_SETTING, body.enabled ? "on" : "off", session.user.id);
  await writeAudit(
    env,
    session.user.id,
    body.enabled ? "logs.enable" : "logs.disable",
    "setting",
    LOGS_SETTING,
    { enabled: body.enabled },
  );
  return json({ success: true, enabled: body.enabled });
}

async function referralsList({ env, session, url }) {
  requireProfessor(session);
  const { page, limit, offset } = parsePagination(url, { defaultLimit: 20, maxLimit: 100 });
  const totalRow = await env.DB.prepare("SELECT COUNT(*) AS total FROM referral_codes").first();
  const rows = await env.DB.prepare(
    `SELECT id, code, description, account_limit, registrations_used, expires_at, status, is_default, created_at, updated_at
       FROM referral_codes ORDER BY created_at DESC LIMIT ? OFFSET ?`,
  )
    .bind(limit, offset)
    .all();
  return json({ success: true, page, limit, total: Number(totalRow?.total || 0), items: (rows.results || []).map(referralView) });
}

async function referralCreate({ request, env, session }) {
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
    const code = `ARC-${randomFromAlphabet(8, CODE_ALPHABET)}`;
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
  await writeAudit(env, session.user.id, "referral.create", "referral", created.id, { code: created.code, account_limit: accountLimit });
  return json({ success: true, referral: referralView(created) }, 201);
}

async function referralUpdate({ request, env, session, params }) {
  requireProfessor(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);
  const id = parseId(params[1]);
  const existing = await env.DB.prepare("SELECT * FROM referral_codes WHERE id = ?").bind(id).first();
  if (!existing) fail(404, "NOT_FOUND", "Referral not found.");
  const body = await readPayload(request, 16 * 1024);
  const description = body.description !== undefined ? validateDescription(body.description) : existing.description;
  const accountLimit = body.account_limit !== undefined ? validateAccountLimit(body.account_limit) : Number(existing.account_limit);
  const expiresAt = body.expires_at !== undefined ? validateExpiry(body.expires_at, { requireFuture: false }) : existing.expires_at;
  if (accountLimit < Number(existing.registrations_used)) {
    fail(400, "VALIDATION_ERROR", "Account limit cannot be lower than the number of registrations already used.");
  }
  const now = new Date().toISOString();
  await env.DB.prepare("UPDATE referral_codes SET description = ?, account_limit = ?, expires_at = ?, updated_at = ? WHERE id = ?")
    .bind(description || null, accountLimit, expiresAt, now, id)
    .run();
  await writeAudit(env, session.user.id, "referral.update", "referral", id, { code: existing.code, account_limit: accountLimit });
  const updated = await env.DB.prepare("SELECT * FROM referral_codes WHERE id = ?").bind(id).first();
  return json({ success: true, referral: referralView(updated) });
}

async function referralStatus({ request, env, session, params, status, action }) {
  requireProfessor(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);
  const id = parseId(params[1]);
  const existing = await env.DB.prepare("SELECT * FROM referral_codes WHERE id = ?").bind(id).first();
  if (!existing) fail(404, "NOT_FOUND", "Referral not found.");
  const now = new Date().toISOString();
  const nextDefault = status === "active" ? Number(existing.is_default) : 0;
  await env.DB.prepare("UPDATE referral_codes SET status = ?, is_default = ?, updated_at = ? WHERE id = ?")
    .bind(status, nextDefault, now, id)
    .run();
  await writeAudit(env, session.user.id, action, "referral", id, { code: existing.code, status });
  return json({ success: true });
}

const referralEnable = (ctx) => referralStatus({ ...ctx, status: "active", action: "referral.enable" });
const referralDisable = (ctx) => referralStatus({ ...ctx, status: "disabled", action: "referral.disable" });
const referralRevoke = (ctx) => referralStatus({ ...ctx, status: "revoked", action: "referral.revoke" });

async function referralDefault({ request, env, session, params }) {
  requireProfessor(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);
  const id = parseId(params[1]);
  const referral = await env.DB.prepare("SELECT * FROM referral_codes WHERE id = ?").bind(id).first();
  if (!referral) fail(404, "NOT_FOUND", "Referral not found.");
  if (!referralView(referral).usable) fail(400, "REFERRAL_NOT_USABLE", "Only an active, unexpired, non-exhausted referral can be default.");
  const now = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare("UPDATE referral_codes SET is_default = 0, updated_at = ? WHERE is_default = 1").bind(now),
    env.DB.prepare("UPDATE referral_codes SET is_default = 1, updated_at = ? WHERE id = ?").bind(now, id),
  ]);
  await writeAudit(env, session.user.id, "referral.default", "referral", id, { code: referral.code });
  return json({ success: true, default_referral_code: referral.code });
}

async function referralClearDefault({ request, env, session }) {
  requireProfessor(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);
  await env.DB.prepare("UPDATE referral_codes SET is_default = 0, updated_at = ? WHERE is_default = 1")
    .bind(new Date().toISOString())
    .run();
  await writeAudit(env, session.user.id, "referral.default_clear", "referral", null, {});
  return json({ success: true });
}

async function referralUsers({ env, session, params, url }) {
  requireProfessor(session);
  const id = parseId(params[1]);
  const referral = await env.DB.prepare("SELECT id, code FROM referral_codes WHERE id = ?").bind(id).first();
  if (!referral) fail(404, "NOT_FOUND", "Referral not found.");
  const { page, limit, offset } = parsePagination(url, { defaultLimit: 20, maxLimit: 100 });
  const totalRow = await env.DB.prepare("SELECT COUNT(*) AS total FROM users WHERE referral_code_id = ?").bind(id).first();
  const rows = await env.DB.prepare(
    `SELECT id, username, status, created_at FROM users WHERE referral_code_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?`,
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
