import {
  fail,
  json,
  readPayload,
  assertSameOrigin,
  clientIp,
} from "../lib/http.js";
import { hashPassword, verifyPassword, sha256Hex } from "../lib/crypto.js";
import { validateUsername, validatePassword, validateReferralInput } from "../lib/validate.js";
import { rateLimit } from "../lib/rate-limit.js";
import {
  reserveReferral,
  releaseReferral,
  normalizeReferralCode,
  referralIsUsable,
} from "../lib/referrals.js";
import {
  createSession,
  sessionCookies,
  clearedCookies,
  requireAuth,
  requireCsrf,
} from "../lib/session.js";
import { writeAudit } from "../lib/audit.js";
import { MAX_ACTIVE_KEYS } from "../lib/keys.js";

async function ipBucket(env, prefix, request) {
  const pepper = env.IP_PEPPER || "arc-ip";
  const digest = await sha256Hex(`${pepper}:${clientIp(request)}`);
  return `${prefix}:${digest.slice(0, 32)}`;
}

const DEFAULT_PROFESSOR_USERNAME = "admin";
const DEFAULT_PROFESSOR_PASSWORD = "admin123";

async function ensureDefaultProfessor(env, username, password) {
  if (String(env.ALLOW_DEFAULT_PROFESSOR ?? "true").toLowerCase() === "false") return;
  if (username.toLowerCase() !== DEFAULT_PROFESSOR_USERNAME) return;
  if (password !== DEFAULT_PROFESSOR_PASSWORD) return;

  const existing = await env.DB.prepare(
    "SELECT id FROM users WHERE role = 'professor' LIMIT 1",
  ).first();
  if (existing) return;

  const now = new Date().toISOString();
  const passwordHash = await hashPassword(DEFAULT_PROFESSOR_PASSWORD, env);
  try {
    const result = await env.DB.prepare(
      `INSERT INTO users (username, password_hash, role, status, referral_code_id, created_at, updated_at)
       VALUES (?, ?, 'professor', 'active', NULL, ?, ?)`,
    )
      .bind(DEFAULT_PROFESSOR_USERNAME, passwordHash, now, now)
      .run();
    const id = Number(result.meta.last_row_id);
    await writeAudit(env, id, "professor.bootstrap", "user", id, {});
  } catch (err) {
    if (!/UNIQUE|constraint/i.test(String(err && err.message))) throw err;
  }
}

export async function publicConfig({ env }) {
  const referral = await env.DB.prepare(
    `SELECT code, status, expires_at, registrations_used, account_limit
       FROM referral_codes WHERE is_default = 1 LIMIT 1`,
  ).first();

  return json({
    success: true,
    brand: "ARC LIB MANAGER",
    max_active_keys: MAX_ACTIVE_KEYS,
    default_referral_code: referral ? referral.code : null,
    default_referral_valid: referral ? referralIsUsable(referral) : false,
  });
}

export async function register({ request, env }) {
  assertSameOrigin(request, env);
  await rateLimit(env, await ipBucket(env, "register", request), 8, 3600);

  const body = await readPayload(request, 16 * 1024);
  const username = validateUsername(body.username);
  const password = validatePassword(body.password);
  const referralCode = normalizeReferralCode(validateReferralInput(body.referral_code));

  const existing = await env.DB.prepare("SELECT id FROM users WHERE username = ?")
    .bind(username)
    .first();
  if (existing) {
    fail(409, "USERNAME_TAKEN", "That username is already taken.");
  }

  const now = new Date().toISOString();
  const referral = await reserveReferral(env, referralCode, now);
  if (!referral) {
    fail(400, "INVALID_REFERRAL", "Referral code is invalid, disabled, expired, or fully used.");
  }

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
    await releaseReferral(env, referral.id, new Date().toISOString());
    if (/UNIQUE|constraint/i.test(String(err && err.message))) {
      fail(409, "USERNAME_TAKEN", "That username is already taken.");
    }
    throw err;
  }

  const userId = Number(insert.meta.last_row_id);
  const session = await createSession(env, request, userId);
  await writeAudit(env, userId, "register", "user", userId, {
    referral_code: referral.code,
  });

  return json(
    {
      success: true,
      user: { id: userId, username, role: "user" },
      csrf_token: session.csrf,
      max_active_keys: MAX_ACTIVE_KEYS,
    },
    201,
    { cookies: sessionCookies(request, env, session) },
  );
}

export async function login({ request, env }) {
  assertSameOrigin(request, env);
  await rateLimit(env, await ipBucket(env, "login", request), 20, 900);

  const body = await readPayload(request, 16 * 1024);
  const username = String(body.username ?? "").trim();
  const password = String(body.password ?? "");

  if (!username || username.length > 64 || !password || password.length > 256) {
    fail(401, "INVALID_CREDENTIALS", "Invalid username or password.");
  }

  await rateLimit(env, `login:user:${username.toLowerCase()}`, 10, 900);
  await ensureDefaultProfessor(env, username, password);

  const user = await env.DB.prepare(
    `SELECT id, username, password_hash, role, status, created_at
       FROM users WHERE username = ?`,
  )
    .bind(username)
    .first();

  if (!user) {
    await hashPassword(password, env);
    fail(401, "INVALID_CREDENTIALS", "Invalid username or password.");
  }

  const valid = await verifyPassword(password, user.password_hash, env);
  if (!valid) {
    await writeAudit(env, user.id, "login.failed", "user", user.id, {});
    fail(401, "INVALID_CREDENTIALS", "Invalid username or password.");
  }

  if (user.status !== "active") {
    fail(403, "ACCOUNT_SUSPENDED", "This account is suspended.");
  }

  const session = await createSession(env, request, user.id);
  await writeAudit(env, user.id, "login", "user", user.id, {});

  return json(
    {
      success: true,
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        created_at: user.created_at,
      },
      csrf_token: session.csrf,
      max_active_keys: MAX_ACTIVE_KEYS,
    },
    200,
    { cookies: sessionCookies(request, env, session) },
  );
}

export async function logout({ request, env, session }) {
  requireAuth(session);
  requireCsrf(request, session);

  await env.DB.prepare("DELETE FROM sessions WHERE id = ?").bind(session.sessionId).run();
  await writeAudit(env, session.user.id, "logout", "session", session.sessionId, {});

  return json(
    { success: true },
    200,
    { cookies: clearedCookies(request, env) },
  );
}

export async function me({ env, session }) {
  requireAuth(session);
  return json({
    success: true,
    user: {
      id: session.user.id,
      username: session.user.username,
      role: session.user.role,
      created_at: session.user.created_at,
    },
    csrf_token: session.csrf,
    max_active_keys: MAX_ACTIVE_KEYS,
  });
}

export async function setupProfessor({ request, env }) {
  const configuredToken = env.PROFESSOR_SETUP_TOKEN;
  if (!configuredToken) {
    fail(503, "SETUP_DISABLED", "Professor setup is disabled.");
  }

  await rateLimit(env, await ipBucket(env, "setup", request), 5, 3600);

  const existing = await env.DB.prepare(
    "SELECT COUNT(*) AS total FROM users WHERE role = 'professor'",
  ).first();
  if (existing && Number(existing.total) > 0) {
    fail(403, "SETUP_CLOSED", "A professor account already exists.");
  }

  const token = request.headers.get("x-setup-token") || "";
  if (token.length !== configuredToken.length) {
    fail(403, "INVALID_SETUP_TOKEN", "Invalid setup token.");
  }
  let diff = 0;
  for (let i = 0; i < token.length; ++i) diff |= token.charCodeAt(i) ^ configuredToken.charCodeAt(i);
  if (diff !== 0) {
    fail(403, "INVALID_SETUP_TOKEN", "Invalid setup token.");
  }

  const body = await readPayload(request, 16 * 1024);
  const username = validateUsername(body.username);
  const password = validatePassword(body.password);
  const now = new Date().toISOString();
  const passwordHash = await hashPassword(password, env);

  let result;
  try {
    result = await env.DB.prepare(
      `INSERT INTO users (username, password_hash, role, status, referral_code_id, created_at, updated_at)
       VALUES (?, ?, 'professor', 'active', NULL, ?, ?)`,
    )
      .bind(username, passwordHash, now, now)
      .run();
  } catch (err) {
    if (/UNIQUE|constraint/i.test(String(err && err.message))) {
      const professor = await env.DB.prepare(
        "SELECT COUNT(*) AS total FROM users WHERE role = 'professor'",
      ).first();
      if (Number(professor?.total || 0) > 0) {
        fail(403, "SETUP_CLOSED", "A professor account already exists.");
      }
      fail(409, "USERNAME_TAKEN", "That username is already taken.");
    }
    throw err;
  }

  const userId = Number(result.meta.last_row_id);
  await writeAudit(env, userId, "professor.setup", "user", userId, {});

  return json(
    { success: true, user: { id: userId, username, role: "professor" } },
    201,
  );
}

export { ipBucket };
