// Registration, login, logout and current user routes.

async function setupProfessor({ request, env }) {
  assertSameOrigin(request, env);
  const configuredToken = env.PROFESSOR_SETUP_TOKEN;
  if (!configuredToken) fail(503, "SETUP_DISABLED", "Professor setup is disabled.");
  await rateLimit(env, await ipBucket(env, "setup", request), 5, 3600);
  const existing = await env.DB.prepare("SELECT COUNT(*) AS total FROM users WHERE role = 'professor'").first();
  if (existing && Number(existing.total) > 0) fail(403, "SETUP_CLOSED", "A professor account already exists.");
  const token = request.headers.get("x-setup-token") || "";
  if (!constantTimeEqualString(token, configuredToken)) fail(403, "INVALID_SETUP_TOKEN", "Invalid setup token.");
  const body = await readPayload(request, 16 * 1024);
  const username = validateUsername(body.username);
  const password = validatePassword(body.password);
  const now = new Date().toISOString();
  const passwordHash = await hashPassword(password, env);
  const result = await env.DB.prepare(
    `INSERT INTO users (username, password_hash, role, status, referral_code_id, created_at, updated_at)
     VALUES (?, ?, 'professor', 'active', NULL, ?, ?)`,
  )
    .bind(username, passwordHash, now, now)
    .run();
  const userId = Number(result.meta.last_row_id);
  await writeAudit(env, userId, "professor.setup", "user", userId, {});
  return json({ success: true, user: { id: userId, username, role: "professor" } }, 201);
}

async function register({ request, env }) {
  assertSameOrigin(request, env);
  await rateLimit(env, await ipBucket(env, "register", request), 8, 3600);
  const body = await readPayload(request, 16 * 1024);
  const username = validateUsername(body.username);
  const password = validatePassword(body.password);
  const referralCode = validateReferralInput(body.referral_code);
  const existing = await env.DB.prepare("SELECT id FROM users WHERE username = ?").bind(username).first();
  if (existing) fail(409, "USERNAME_TAKEN", "That username is already taken.");
  const now = new Date().toISOString();
  const referral = await env.DB.prepare(
    `UPDATE referral_codes
        SET registrations_used = registrations_used + 1, updated_at = ?1
      WHERE code = ?2 COLLATE NOCASE AND status = 'active'
        AND (expires_at IS NULL OR expires_at > ?1)
        AND registrations_used < account_limit
      RETURNING id, code`,
  )
    .bind(now, referralCode)
    .first();
  if (!referral) fail(400, "INVALID_REFERRAL", "Referral code is invalid, disabled, expired, or fully used.");
  let insert;
  try {
    const passwordHash = await hashPassword(password, env);
    insert = await env.DB.prepare(
      `INSERT INTO users (username, password_hash, role, status, referral_code_id, created_at, updated_at)
       VALUES (?, ?, 'user', 'active', ?, ?, ?)`,
    )
      .bind(username, passwordHash, referral.id, now, now)
      .run();
  } catch (err) {
    await env.DB.prepare(
      `UPDATE referral_codes SET registrations_used = CASE WHEN registrations_used > 0 THEN registrations_used - 1 ELSE 0 END, updated_at = ? WHERE id = ?`,
    )
      .bind(new Date().toISOString(), referral.id)
      .run();
    if (/UNIQUE|constraint/i.test(String(err && err.message))) fail(409, "USERNAME_TAKEN", "That username is already taken.");
    throw err;
  }
  const userId = Number(insert.meta.last_row_id);
  const session = await createSession(env, request, userId);
  await writeAudit(env, userId, "register", "user", userId, { referral_code: referral.code });
  return json(
    {
      success: true,
      user: { id: userId, username, role: "user", premium: false, premium_until: null, created_at: now },
      csrf_token: session.csrf,
      max_active_keys: MAX_ACTIVE_KEYS,
    },
    201,
    sessionCookies(request, env, session),
  );
}

async function login({ request, env }) {
  assertSameOrigin(request, env);
  await rateLimit(env, await ipBucket(env, "login", request), 20, 900);
  const body = await readPayload(request, 16 * 1024);
  const username = String(body.username ?? "").trim();
  const password = String(body.password ?? "");
  if (!username || username.length > 64 || !password || password.length > 256) {
    fail(401, "INVALID_CREDENTIALS", "Invalid username or password.");
  }
  await rateLimit(env, `login:user:${username.toLowerCase()}`, 10, 900);
  const user = await env.DB.prepare(
    `SELECT id, username, password_hash, role, status, premium_until, created_at FROM users WHERE username = ?`,
  )
    .bind(username)
    .first();
  if (!user) fail(401, "INVALID_CREDENTIALS", "Invalid username or password.");
  const valid = await verifyPassword(password, user.password_hash, env);
  if (!valid) {
    await writeAudit(env, user.id, "login.failed", "user", user.id, {});
    fail(401, "INVALID_CREDENTIALS", "Invalid username or password.");
  }
  if (user.status !== "active") fail(403, "ACCOUNT_SUSPENDED", "This account is suspended.");
  const session = await createSession(env, request, user.id);
  await writeAudit(env, user.id, "login", "user", user.id, {});
  return json(
    {
      success: true,
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        premium: isPremiumUser(user),
        premium_until: isPremiumUser(user) && user.role !== "professor" ? user.premium_until || null : null,
        created_at: user.created_at,
      },
      csrf_token: session.csrf,
      max_active_keys: MAX_ACTIVE_KEYS,
    },
    200,
    sessionCookies(request, env, session),
  );
}

async function logout({ request, env, session }) {
  requireAuth(session);
  requireCsrf(request, session);
  await env.DB.prepare("DELETE FROM sessions WHERE id = ?").bind(session.sessionId).run();
  await writeAudit(env, session.user.id, "logout", "session", session.sessionId, {});
  return json({ success: true }, 200, clearedCookies(request, env));
}

async function me({ env, session }) {
  requireAuth(session);
  return json({
    success: true,
    user: {
      id: session.user.id,
      username: session.user.username,
      role: session.user.role,
      status: session.user.status,
      created_at: session.user.created_at,
      premium: isPremiumUser(session.user),
      premium_until: isPremiumUser(session.user) && session.user.role !== "professor" ? session.user.premium_until || null : null,
    },
    csrf_token: session.csrf,
    max_active_keys: MAX_ACTIVE_KEYS,
  });
}
