// Profile overview, activity and password routes.

async function overview({ env, session }) {
  requireAuth(session);
  const uid = session.user.id;
  const premium = isPremiumUser(session.user);
  const day = istDayKey();
  const [appCount, keyCount, usage, recentApps, activity] = await Promise.all([
    env.DB.prepare("SELECT COUNT(*) AS total FROM apps WHERE user_id = ?").bind(uid).first(),
    env.DB.prepare("SELECT COUNT(*) AS total FROM user_keys WHERE user_id = ? AND status = 'active'").bind(uid).first(),
    env.DB.prepare("SELECT count FROM resolve_usage WHERE user_id = ? AND day = ?").bind(uid, day).first(),
    env.DB.prepare(
      `SELECT id, app_name, package_name, lib_name, url, status, created_at
         FROM apps WHERE user_id = ? ORDER BY created_at DESC LIMIT 3`,
    )
      .bind(uid)
      .all(),
    env.DB.prepare(
      `SELECT action, target_type, target_id, created_at
         FROM audit_logs WHERE actor_user_id = ? ORDER BY created_at DESC LIMIT 8`,
    )
      .bind(uid)
      .all(),
  ]);
  return json({
    success: true,
    user: session.user,
    stats: {
      apps: Number(appCount?.total || 0),
      active_keys: Number(keyCount?.total || 0),
      max_active_keys: MAX_ACTIVE_KEYS,
      member_since: session.user.created_at,
      premium,
      premium_until: premium ? session.user.premium_until || null : null,
      app_limit: premium ? null : FREE_APP_LIMIT,
      resolves_today: premium ? 0 : Number(usage?.count || 0),
      daily_resolve_limit: premium ? null : FREE_DAILY_RESOLVE_LIMIT,
      resolves_remaining: premium ? null : Math.max(0, FREE_DAILY_RESOLVE_LIMIT - Number(usage?.count || 0)),
      usage_day: day,
    },
    recent_apps: recentApps.results || [],
    activity: activity.results || [],
  });
}

async function activity({ env, session, url }) {
  requireAuth(session);
  const { limit } = parsePagination(url, { defaultLimit: 20, maxLimit: 100 });
  const rows = await env.DB.prepare(
    `SELECT action, target_type, target_id, created_at, safe_metadata
       FROM audit_logs WHERE actor_user_id = ? ORDER BY created_at DESC LIMIT ?`,
  )
    .bind(session.user.id, limit)
    .all();
  return json({ success: true, items: rows.results || [] });
}

async function changePassword({ request, env, session }) {
  requireAuth(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);
  const body = await readPayload(request, 16 * 1024);
  const current = String(body.current_password ?? "");
  const next = validatePassword(body.new_password);
  const user = await env.DB.prepare("SELECT password_hash FROM users WHERE id = ?").bind(session.user.id).first();
  if (!user || !(await verifyPassword(current, user.password_hash, env))) {
    fail(400, "INVALID_PASSWORD", "Current password is incorrect.");
  }
  const hash = await hashPassword(next, env);
  await env.DB.batch([
    env.DB.prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?").bind(
      hash,
      new Date().toISOString(),
      session.user.id,
    ),
    env.DB.prepare("DELETE FROM sessions WHERE user_id = ? AND id != ?").bind(session.user.id, session.sessionId),
  ]);
  await writeAudit(env, session.user.id, "password.change", "user", session.user.id, {});
  return json({ success: true });
}
