import { randomToken, sha256Hex, constantTimeEqualString } from "./crypto.js";
import { ApiError, getCookie, serializeCookie, clientIp } from "./http.js";

export const SESSION_COOKIE = "arc_session";
export const CSRF_COOKIE = "arc_csrf";

function sessionTtl(env) {
  const requested = Number.parseInt(env.SESSION_TTL_SECONDS, 10);
  if (!Number.isFinite(requested)) return 604800;
  return Math.min(2592000, Math.max(3600, requested));
}

async function ipHash(request, env) {
  const pepper = env.IP_PEPPER || "arc-ip";
  const raw = clientIp(request);
  return sha256Hex(`${pepper}:${raw}`).then((hex) => hex.slice(0, 32));
}

export async function createSession(env, request, userId) {
  const token = randomToken(32);
  const csrf = randomToken(32);
  const id = await sha256Hex(token);
  const now = new Date();
  const ttl = sessionTtl(env);
  const expiresAt = new Date(now.getTime() + ttl * 1000).toISOString();
  const userAgent = (request.headers.get("user-agent") || "").slice(0, 200);
  const hashedIp = await ipHash(request, env);

  await env.DB.prepare(
    `INSERT INTO sessions (id, user_id, csrf_token, created_at, expires_at, user_agent, ip_hash)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(id, userId, csrf, now.toISOString(), expiresAt, userAgent, hashedIp)
    .run();

  return { token, csrf, maxAge: ttl };
}

export function sessionCookies(request, env, session) {
  return [
    serializeCookie(request, env, SESSION_COOKIE, session.token, {
      httpOnly: true,
      maxAge: session.maxAge,
    }),
    serializeCookie(request, env, CSRF_COOKIE, session.csrf, {
      httpOnly: false,
      maxAge: session.maxAge,
    }),
  ];
}

export function clearedCookies(request, env) {
  return [
    serializeCookie(request, env, SESSION_COOKIE, "", { httpOnly: true, maxAge: 0 }),
    serializeCookie(request, env, CSRF_COOKIE, "", { httpOnly: false, maxAge: 0 }),
  ];
}

export async function loadSession(request, env) {
  const token = getCookie(request, SESSION_COOKIE);
  if (!token) return null;
  const id = await sha256Hex(token);
  const row = await env.DB.prepare(
    `SELECT s.id AS session_id, s.csrf_token, s.expires_at,
            u.id AS user_id, u.username, u.role, u.status, u.created_at AS user_created_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
      WHERE s.id = ? AND s.expires_at > ?`,
  )
    .bind(id, new Date().toISOString())
    .first();

  if (!row) return null;
  return {
    sessionId: row.session_id,
    csrf: row.csrf_token,
    user: {
      id: row.user_id,
      username: row.username,
      role: row.role,
      status: row.status,
      created_at: row.user_created_at,
    },
  };
}

export function requireAuth(session) {
  if (!session) {
    throw new ApiError(401, "AUTH_REQUIRED", "Please sign in.");
  }
  if (session.user.status !== "active") {
    throw new ApiError(403, "ACCOUNT_SUSPENDED", "This account is suspended.");
  }
  return session;
}

export function requireProfessor(session) {
  requireAuth(session);
  if (session.user.role !== "professor") {
    throw new ApiError(403, "FORBIDDEN", "Professor access required.");
  }
  return session;
}

export function requireCsrf(request, session) {
  const header = request.headers.get("x-csrf-token");
  if (!header || !constantTimeEqualString(header, session.csrf)) {
    throw new ApiError(403, "FORBIDDEN", "Invalid CSRF token.");
  }
}
