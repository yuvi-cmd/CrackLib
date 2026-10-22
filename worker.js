// ============================================================================
// worker.js — CRACK portal backend (Cloudflare Worker + D1)
//
// Model:
//   Professor (login: admin/admin123, auto-seeded) creates TENANTS.
//   Users self-register with username + password + tenant code.
//   Users add APPS (pkg_name, replace_url, optional lib_name) and paste their
//   device UUID (Download/serial.txt) under Devices → server maps
//   (installation_id + package_name) to that user's app record.
//
//   The universal .so posts to:
//     POST /api/v1/check { installation_id, package_name }
//   and receives { found, enabled, replace_url, lib_name } to drive the hook.
// ============================================================================

const SESSION_COOKIE = 'aris_session';
const SESSION_TTL = 7 * 24 * 3600;   // 7 days

const UUID_RE = /^[0-9a-f]{32,64}$/;
const CODE_RE = /^[A-Z2-9]{8}$/;
const PKG_RE = /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/;
const LIB_RE = /^[a-zA-Z0-9_.-]{1,64}$/;
const USER_RE = /^[a-z0-9_]{3,32}$/;
const PASSWORD_MIN = 8;

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

// ---------------------------------------------------------------------------
// utils
// ---------------------------------------------------------------------------
const enc = (s) => new TextEncoder().encode(s);

function bytesToHex(bytes) {
  let s = '';
  for (const b of bytes) s += b.toString(16).padStart(2, '0');
  return s;
}
function hexToBytes(hex) {
  const out = new Uint8Array(hex.length >> 1);
  for (let i = 0; i < out.length; ++i) out[i] = parseInt(hex.substr(i * 2, 2), 16);
  return out;
}
function rndHex(n) {
  const b = new Uint8Array(n);
  crypto.getRandomValues(b);
  return bytesToHex(b);
}
const idOf = (p) => p + '-' + rndHex(12);
const isoNow = () => new Date().toISOString();
// app_code: kam-confusion alphabet, 6 chars — device check me ye device ko own karta hai
const APP_CODE_RE = /^[a-hj-km-np-z2-9]{6}$/;
const genAppCode = () => {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  const b = new Uint8Array(6);
  crypto.getRandomValues(b);
  let s = '';
  for (const x of b) s += alphabet[x % alphabet.length];
  return s;
};
const tenantCode = () => {
  const b = new Uint8Array(8);
  crypto.getRandomValues(b);
  let s = '';
  for (const v of b) s += CODE_ALPHABET[v % CODE_ALPHABET.length];
  return s;
};
function constEq(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; ++i) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

async function sha256Hex(str) {
  const d = await crypto.subtle.digest('SHA-256', enc(str));
  return bytesToHex(new Uint8Array(d));
}

// ---------------------------------------------------------------------------
// passwords (PBKDF2-SHA256; Cloudflare Workers PBKDF2 cap = 100000 iterations)
// ---------------------------------------------------------------------------
const PBKDF2_ITER = 100000;

async function pbkdf2Hash(password, saltHex) {
  const key = await crypto.subtle.importKey('raw', enc(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: hexToBytes(saltHex), iterations: PBKDF2_ITER },
    key, 256);
  return bytesToHex(new Uint8Array(bits));
}
async function makePasswordHash(password) {
  const saltHex = rndHex(16);
  return 'pbkdf2$100000$' + saltHex + '$' + await pbkdf2Hash(password, saltHex);
}
async function checkPassword(stored, password) {
  const p = String(stored || '').split('$');
  if (p.length !== 4 || p[0] !== 'pbkdf2') return false;
  const storedIter = parseInt(p[1], 10);
  if (!(storedIter > 0 && storedIter <= PBKDF2_ITER)) return false;
  // iterate at the STORED count (backward compatible), capped by runtime limit
  const key = await crypto.subtle.importKey('raw', enc(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: hexToBytes(p[2]), iterations: storedIter }, key, 256);
  return constEq(bytesToHex(new Uint8Array(bits)), p[3]);
}

// ---------------------------------------------------------------------------
// response helpers
// ---------------------------------------------------------------------------
const jResp = (status, obj, headers) => new Response(JSON.stringify(obj), {
  status: status,
  headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, headers || {}),
});
const okResp = (extra = {}, headers) => jResp(200, Object.assign({ success: true }, extra), headers);
const errResp = (status, code, message) =>
  jResp(status, { success: false, code, message });

function html(text, type) {
  return new Response(text, {
    headers: {
      'Content-Type': type,
      'Cache-Control': 'no-store',
    },
  });
}

// ---------------------------------------------------------------------------
// audit
// ---------------------------------------------------------------------------
async function logAudit(env, tenantId, userId, type, status, detail) {
  try {
    await env.DB.prepare(
      `INSERT INTO audit_logs (id, tenant_id, user_id, event_type, event_status, detail, created_at)
       VALUES (?,?,?,?,?,?,?)`)
      .bind(idOf('A'), tenantId || null, userId || null, type, status, String(detail || ''), isoNow())
      .run();
  } catch { /* audit must never break a request */ }
}

// ---------------------------------------------------------------------------
// professor auto-seed (admin/admin123)
// ---------------------------------------------------------------------------
async function ensureProfessor(env) {
  const row = await env.DB.prepare(`SELECT id FROM users WHERE role='professor' LIMIT 1`).first();
  if (row) return row;
  const now = isoNow();
  const userId = idOf('U');
  const tenantId = idOf('T');
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO tenants (id, name, code, register_limit, read_only, is_default, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?)`)
      .bind(tenantId, 'Professor (system)', tenantCode(), 1, 1, 0, now, now),
    env.DB.prepare(
      `INSERT INTO users (id, tenant_id, username, password_hash, role, active, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?)`)
      .bind(userId, tenantId, 'admin', await makePasswordHash('admin123'), 'professor', 1, now, now),
  ]);
  await logAudit(env, tenantId, userId, 'professor_seeded', 'success', 'admin/admin123 auto-created');
  return { id: userId };
}

// ---------------------------------------------------------------------------
// session helpers
// ---------------------------------------------------------------------------
function readSessionCookie(request) {
  const raw = request.headers.get('Cookie') || '';
  const m = raw.match(new RegExp('(?:^|;\\s*)' + SESSION_COOKIE + '=([^;]+)'));
  return m ? decodeURIComponent(m[1]) : null;
}

async function createSession(env, userId) {
  const token = rndHex(32);
  await env.DB.prepare(
    `INSERT INTO sessions (id, user_id, token_hash, created_at, expires_at)
     VALUES (?,?,?,?,?)`)
    .bind(idOf('S'), userId, await sha256Hex(token), isoNow(),
      new Date(Date.now() + SESSION_TTL * 1000).toISOString())
    .run();
  return token;
}

async function authUser(request, env) {
  const token = readSessionCookie(request);
  if (!token) return null;
  const row = await env.DB.prepare(
    `SELECT u.* FROM users u
     WHERE u.id = (SELECT s.user_id FROM sessions s
                   WHERE s.token_hash = ? AND s.expires_at > ? LIMIT 1)
       AND u.active = 1`)
    .bind(await sha256Hex(token), isoNow())
    .first();
  return row || null;
}

const sessionCookieHeader = (token) =>
  SESSION_COOKIE + '=' + encodeURIComponent(token) +
  '; Path=/; Max-Age=' + SESSION_TTL + '; HttpOnly; SameSite=Lax';

const clearCookieHeader = () =>
  SESSION_COOKIE + '=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax';

// ---------------------------------------------------------------------------
// json body reader (safe)
// ---------------------------------------------------------------------------
async function readJson(request) {
  try {
    const t = await request.text();
    if (!t || t.length > 65536) return null;
    return JSON.parse(t);
  } catch { return null; }
}
const str = (v) => (typeof v === 'string' ? v : '');

// normalizers
function normalizeUuid(v) {
  return str(v).trim().toLowerCase().replace(/^installation_id[=:]?\s*/i, '').replace(/[^0-9a-f]/g, '');
}
function normalizePkg(v) {
  return str(v).trim().toLowerCase();
}
function validHttpsUrl(v) {
  const s = str(v).trim();
  if (!/^https:\/\//.test(s) || s.length >= 400) return null;
  try {
    const u = new URL(s);
    if (!u.hostname) return null;
    return s;
  } catch { return null; }
}

// ---------------------------------------------------------------------------
// simple in-memory rate limiter (per isolate — light concurrency guard)
// ---------------------------------------------------------------------------
const gBuckets = new Map();
function rateLimit(name, key, limit, windowMs) {
  const k = name + ':' + key;
  const now = Date.now();
  let b = gBuckets.get(k);
  if (!b || now - b.t > windowMs) { b = { t: now, n: 0 }; gBuckets.set(k, b); }
  if (++b.n > limit) return false;
  return true;
}
function reqIp(request) {
  const cf = request.cf;
  return (cf && cf.ip) || 'local';
}

// ---------------------------------------------------------------------------
// tenant/user lookups
// ---------------------------------------------------------------------------
async function tenantById(env, id) {
  return env.DB.prepare(`SELECT * FROM tenants WHERE id = ?`).bind(id).first();
}
async function countUsers(env, tenantId) {
  const r = await env.DB.prepare(
    `SELECT COUNT(*) AS n FROM users WHERE tenant_id = ? AND role = 'user'`)
    .bind(tenantId).first();
  return r ? r.n : 0;
}

// ============================================================================
// AUTO-RUN SQL (schema bootstrap; stale-DB safe, idempotent, data-preserving)
// ============================================================================
const SCHEMA_VERSION = '6';

const SCHEMA_DDL = [
  `CREATE TABLE IF NOT EXISTS tenants (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, code TEXT NOT NULL UNIQUE,
    register_limit INTEGER NOT NULL DEFAULT 25, read_only INTEGER NOT NULL DEFAULT 0,
    is_default INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY, tenant_id TEXT, username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL, role TEXT NOT NULL CHECK (role IN ('professor','user')),
    active INTEGER NOT NULL DEFAULT 1, is_enabled INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  'CREATE INDEX IF NOT EXISTS idx_users_tenant ON users(tenant_id)',
  `CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, token_hash TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL, expires_at TEXT NOT NULL)`,
  'CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)',
  `CREATE TABLE IF NOT EXISTS apps (
    id TEXT PRIMARY KEY, tenant_id TEXT, user_id TEXT NOT NULL, pkg_name TEXT NOT NULL,
    lib_name TEXT DEFAULT '', replace_url TEXT NOT NULL,
    name TEXT DEFAULT '', app_code TEXT,
    is_enabled INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
    UNIQUE (user_id, pkg_name))`,
  'CREATE INDEX IF NOT EXISTS idx_apps_code ON apps(app_code)',
  'CREATE INDEX IF NOT EXISTS idx_apps_user ON apps(user_id)',
  'CREATE INDEX IF NOT EXISTS idx_apps_tenant ON apps(tenant_id)',
  `CREATE TABLE IF NOT EXISTS devices (
    id TEXT PRIMARY KEY, installation_id TEXT NOT NULL UNIQUE, tenant_id TEXT, user_id TEXT,
    status TEXT NOT NULL DEFAULT 'pending', last_pkg TEXT DEFAULT '',
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  'CREATE INDEX IF NOT EXISTS idx_devices_tenant ON devices(tenant_id)',
  'CREATE INDEX IF NOT EXISTS idx_devices_user ON devices(user_id)',
  `CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY, tenant_id TEXT, user_id TEXT, event_type TEXT NOT NULL,
    event_status TEXT NOT NULL, detail TEXT DEFAULT '', created_at TEXT NOT NULL)`,
  'CREATE INDEX IF NOT EXISTS idx_audit_tenant ON audit_logs(tenant_id)',
  "CREATE TABLE IF NOT EXISTS worker_meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)",
];

// old-era tables (challenge/response design) — nuked during rebuild
const LEGACY_DROPS = [
  'audit_logs', 'used_nonces', 'enrollment_challenges', 'installation_credentials',
  'installations', 'app_settings', 'panel_sessions', 'panel_users',
  'devices', 'sessions', 'users', 'tenants', 'apps',
];

// probe: fails (throws) when any core table/column mismatches current schema
const SCHEMA_PROBE =
  `SELECT (SELECT count(*) FROM audit_logs WHERE tenant_id IS NOT NULL) +
          (SELECT count(*) FROM devices    WHERE installation_id IS NOT NULL) +
          (SELECT count(*) FROM users      WHERE password_hash IS NOT NULL) +
          (SELECT count(*) FROM apps       WHERE replace_url IS NOT NULL) +
          (SELECT count(*) FROM sessions   WHERE token_hash IS NOT NULL) +
          (SELECT count(is_default) FROM tenants) AS ok`;

let gSchemaReady = false;
async function ensureSchema(env) {
  if (gSchemaReady || !env || !env.DB) return;
  let version = null;
  try {
    const row = await env.DB.prepare("SELECT v FROM worker_meta WHERE k='schema_v'").first();
    version = row && row.v ? row.v : null;
  } catch {
    version = null;
    // worker_meta itself missing -> create it before any stamp attempt
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS worker_meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)").all();
  }

  if (version === SCHEMA_VERSION) { gSchemaReady = true; return; }

  if (version === '2') {
    // v2 -> v5 (in-place, data preserved): tenants.is_default + users.is_enabled + stamp
    try {
      await env.DB.prepare('ALTER TABLE tenants ADD COLUMN is_default INTEGER NOT NULL DEFAULT 0').all();
    } catch (e) {
      if (!/duplicate column/i.test(String(e && e.message || e))) {
        throw new Error('V2_MIGRATION: ' + String(e && e.message || e));
      }
    }
    try {
      await env.DB.prepare('ALTER TABLE users ADD COLUMN is_enabled INTEGER NOT NULL DEFAULT 1').all();
    } catch (e) {
      if (!/duplicate column/i.test(String(e && e.message || e))) {
        throw new Error('V2_MIGRATION: ' + String(e && e.message || e));
      }
    }
    await env.DB.batch([
      env.DB.prepare("UPDATE tenants SET register_limit = 1 WHERE name = 'Professor (system)' AND register_limit > 1"),
      env.DB.prepare("UPDATE tenants SET is_default = 0 WHERE name = 'Professor (system)' AND is_default = 1"),
        env.DB.prepare("UPDATE tenants SET read_only = 1 WHERE name = 'Professor (system)' AND read_only = 0"),
      env.DB.prepare("INSERT OR REPLACE INTO worker_meta (k, v) VALUES ('schema_v', ?)").bind(SCHEMA_VERSION),
    ]);
    gSchemaReady = true;
    return;
  }

  if (version === '3') {
    // v3 -> v5: professor tenant normalization + users.is_enabled + stamp
    try {
      await env.DB.prepare('ALTER TABLE users ADD COLUMN is_enabled INTEGER NOT NULL DEFAULT 1').all();
    } catch (e) {
      if (!/duplicate column/i.test(String(e && e.message || e))) {
        throw new Error('V3_MIGRATION: ' + String(e && e.message || e));
      }
    }
    await env.DB.batch([
      env.DB.prepare("UPDATE tenants SET register_limit = 1 WHERE name = 'Professor (system)' AND register_limit > 1"),
      env.DB.prepare("UPDATE tenants SET is_default = 0 WHERE name = 'Professor (system)' AND is_default = 1"),
        env.DB.prepare("UPDATE tenants SET read_only = 1 WHERE name = 'Professor (system)' AND read_only = 0"),
      env.DB.prepare("INSERT OR REPLACE INTO worker_meta (k, v) VALUES ('schema_v', ?)").bind(SCHEMA_VERSION),
    ]);
    gSchemaReady = true;
    return;
  }

  if (version === '4') {
    // v4 -> v5: per-user lib kill switch column + stamp
    try {
      await env.DB.prepare('ALTER TABLE users ADD COLUMN is_enabled INTEGER NOT NULL DEFAULT 1').all();
    } catch (e) {
      if (!/duplicate column/i.test(String(e && e.message || e))) {
        throw new Error('V4_MIGRATION: ' + String(e && e.message || e));
      }
    }
    await env.DB.prepare("INSERT OR REPLACE INTO worker_meta (k, v) VALUES ('schema_v', ?)").bind(SCHEMA_VERSION).run();
    gSchemaReady = true;
    return;
  }

  if (version === '5') {
    // v5 -> v6: apps.name + apps.app_code (same-pkg ko sellers me disambiguate karo)
    try {
      await env.DB.prepare("ALTER TABLE apps ADD COLUMN name TEXT DEFAULT ''").all();
    } catch (e) {
      if (!/duplicate column/i.test(String(e && e.message || e))) {
        throw new Error('V6_MIGRATION: ' + String(e && e.message || e));
      }
    }
    try {
      await env.DB.prepare('ALTER TABLE apps ADD COLUMN app_code TEXT').all();
    } catch (e) {
      if (!/duplicate column/i.test(String(e && e.message || e))) {
        throw new Error('V6_MIGRATION: ' + String(e && e.message || e));
      }
    }
    // backfill: bina-code rows ko random code dedo (panel me user buzz lesakta)
    const pending = await env.DB.prepare(`SELECT id FROM apps WHERE app_code IS NULL OR app_code = ''`).all();
    for (const row of (pending.results || [])) {
      let code = null;
      for (let tries = 0; tries < 8; tries++) {
        const c = genAppCode();
        const clash = await env.DB.prepare('SELECT id FROM apps WHERE app_code = ?').bind(c).first();
        if (!clash) { code = c; break; }
      }
      if (!code) throw new Error('V6_MIGRATION: app_code generation clash');
      await env.DB.prepare(`UPDATE apps SET app_code = ? WHERE id = ?`).bind(code, row.id).run();
    }
    await env.DB.prepare("INSERT OR REPLACE INTO worker_meta (k, v) VALUES ('schema_v', ?)").bind(SCHEMA_VERSION).run();
    gSchemaReady = true;
    return;
  }

  if (!version) {
    // no tracked version: compatible-but-untracked schema -> just stamp version
    let probeOk = false;
    try {
      const r = await env.DB.prepare(SCHEMA_PROBE).first();
      probeOk = r && typeof r.ok === 'number';
    } catch { probeOk = false; }
    if (probeOk) {
      try {
        await env.DB.prepare('ALTER TABLE users ADD COLUMN is_enabled INTEGER NOT NULL DEFAULT 1').all();
      } catch (e) {
        if (!/duplicate column/i.test(String(e && e.message || e))) {
          throw new Error('PROBE_MIGRATION: ' + String(e && e.message || e));
        }
      }
      await env.DB.batch([
        env.DB.prepare("UPDATE tenants SET register_limit = 1 WHERE name = 'Professor (system)' AND register_limit > 1"),
        env.DB.prepare("UPDATE tenants SET is_default = 0 WHERE name = 'Professor (system)' AND is_default = 1"),
        env.DB.prepare("UPDATE tenants SET read_only = 1 WHERE name = 'Professor (system)' AND read_only = 0"),
        env.DB.prepare("INSERT OR REPLACE INTO worker_meta (k, v) VALUES ('schema_v', ?)").bind(SCHEMA_VERSION),
      ]);
      gSchemaReady = true;
      return;
    }
  } // version mismatch (older SCHEMA_VERSION) or broken probe -> rebuild

  // stale/missing schema: full rebuild (drops legacy + current, recreates all)
  const stmts = [];
  for (const t of LEGACY_DROPS) stmts.push(env.DB.prepare('DROP TABLE IF EXISTS ' + t));
  for (const sql of SCHEMA_DDL) stmts.push(env.DB.prepare(sql));
  stmts.push(env.DB.prepare("INSERT OR REPLACE INTO worker_meta (k, v) VALUES ('schema_v', ?)").bind(SCHEMA_VERSION));
  await env.DB.batch(stmts);
  gSchemaReady = true;
}

// ============================================================================
// ROUTES
// ============================================================================
async function routeRequest(request, env, ctx) {
    const method = request.method;
    let path;
    try { path = new URL(request.url).pathname; } catch { return errResp(400, 'BAD_PATH', 'bad url'); }

    const needsDb = !!(method === 'GET' && path !== '/panel.css' && path !== '/panel.js' && (path === '/' || path.startsWith('/api')));
    if (needsDb) {
      try { await ensureSchema(env); } catch (e) {
        return jResp(503, { success: false, code: 'SCHEMA_INIT_FAILED', error: String(e && e.message || e).slice(0, 200) });
      }
    }

    // ---------------- assets / health ----------------
    if (method === 'GET' && path === '/') return html(PANEL_HTML, 'text/html; charset=utf-8');
    if (method === 'GET' && path === '/panel.css') return html(PANEL_CSS, 'text/css; charset=utf-8');
    if (method === 'GET' && path === '/panel.js') return html(PANEL_JS, 'text/javascript; charset=utf-8');
    if (method === 'GET' && path === '/api/v1/health') {
      await ensureProfessor(env);
      return okResp({ service: 'crack-api', time: isoNow() });
    }
    if (!path.startsWith('/api/')) return jResp(404, { success: false, code: 'NOT_FOUND' });

    // ---------------- device lookup (native, no auth) ----------------
    if (method === 'POST' && path === '/api/v1/check') return deviceCheck(request, env);

    // ---------------- auth ----------------
    if (method === 'POST' && path === '/api/v1/auth/register') return authRegister(request, env);
    if (method === 'POST' && path === '/api/v1/auth/login') return authLogin(request, env);
    if (method === 'POST' && path === '/api/v1/auth/logout') return authLogout(request, env);
    if (method === 'GET' && path === '/api/v1/auth/default-tenant') return defaultTenantInfo(request, env);

    // ---------------- panel (session) ----------------
    const me = await authUser(request, env);
    if (!me) return errResp(401, 'UNAUTHORIZED', 'Session expired or missing.');

    if (method === 'GET' && path === '/api/v1/me') return apiMe(request, env, me);
    if (path.startsWith('/api/v1/prof/')) {
      if (me.role !== 'professor') return errResp(403, 'FORBIDDEN', 'Professor only.');
      return profRoutes(request, env, me, method, path);
    }

    // personal (user + professor both use the same persona flow)
    if (path === '/api/v1/apps' && method === 'GET') return listApps(env, me);
    if (path === '/api/v1/apps' && method === 'POST') return createApp(request, env, me);
    if (path.startsWith('/api/v1/apps/')) return appItem(request, env, me, method, path);
    if (path === '/api/v1/devices' && method === 'GET') return listDevices(env, me);
    if (path === '/api/v1/devices' && method === 'POST') return syncDevice(request, env, me);
    if (path.startsWith('/api/v1/devices/')) return deviceItem(request, env, me, method, path);
    if (path === '/api/v1/settings/password' && method === 'POST') return changePassword(request, env, me);
    if (path === '/api/v1/audit/mine' && method === 'GET') return myAudit(env, me);

    return jResp(404, { success: false, code: 'NOT_FOUND' });
}

export default {
  async fetch(request, env, ctx) {
    try {
      return await routeRequest(request, env, ctx);
    } catch (e) {
      return jResp(500, {
        success: false, code: "INTERNAL",
        error: String(e && e.message || e).slice(0, 300),
      });
    }
  },
};

// ---------------------------------------------------------------------------
// device lookup for the .so
// ---------------------------------------------------------------------------
// PUBLIC: register page auto-fill — code of the DEFAULT tenant (no session)
async function defaultTenantInfo(request, env) {
  if (!rateLimit('dft', reqIp(request), 60, 60000)) {
    return errResp(429, 'RATE_LIMITED', 'Too many requests.');
  }
  let row = await env.DB.prepare(
    `SELECT name, code FROM tenants WHERE is_default = 1 ORDER BY created_at LIMIT 1`).first();
  if (!row) {
    await ensureProfessor(env);   // fresh DB: seed first
    row = await env.DB.prepare(
      `SELECT name, code FROM tenants WHERE is_default = 1 ORDER BY created_at LIMIT 1`).first();
  }
  if (!row) return errResp(404, 'NO_DEFAULT_TENANT', 'No default tenant set. Professor chooses one.');
  return okResp({ code: row.code, name: row.name });
}

// ---------------------------------------------------------------------------
// ARCSEC: encrypted transport for /api/v1/check (.so side AES-256-GCM + HKDF).
// envelope (b64url): 0x01 | nonce(12) | ct | tag(16); AAD = installation_id.
//   key = HKDF-SHA256(master, salt="arcsec/v1/<ctx>|<id>", info=<nonce>, 32B)
//   inner req  JSON: {installation_id, package_name, ts, rnd(8hex)}
//   inner resp JSON: {found, enabled, replace_url, lib_name, ts, rnd}
// Replay/stale rejected server-side (ts window + per-id monotonic map).
// Rotate ARCSEC_MASTER together with the .so build.
// ---------------------------------------------------------------------------
const ARCSEC_MASTER = 'ARCSEC-KEY-2026-11|9f3b1d7a6c2a4e8f9b1f8d4e2a6c5b7d|Wq8Tz4KmR';
const ARC_SEC_FRESH_S = 300;   // device clock skew tolerance (5 min; replay-guard protects)
const ARC_SEC_LAST = new Map();   // id -> { ts, rnd } — monotonic replay guard (per isolate)

function arcB64uEnc(u8) {
  let s = '';
  for (let i = 0; i < u8.length; ++i) s += String.fromCharCode(u8[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function arcB64uDec(s) {
  let t = String(s).replace(/-/g, '+').replace(/_/g, '/');
  if (t.indexOf('=') !== -1) return null;             // canonical (no padding)
  while (t.length % 4 !== 0) t += '=';
  let raw;
  try { raw = atob(t); } catch { return null; }
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; ++i) out[i] = raw.charCodeAt(i);
  return out;
}
async function arcDeriveKey(ctx, idStr, nonce12) {
  const enc = new TextEncoder();
  const mk = await crypto.subtle.importKey(
    'raw', enc.encode(ARCSEC_MASTER), 'HKDF', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({
    name: 'HKDF', hash: 'SHA-256',
    salt: enc.encode('arcsec/v1/' + ctx + '|' + idStr),
    info: nonce12,
  }, mk, 256);
  return crypto.subtle.importKey('raw', bits, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
const arcEnc = new TextEncoder();

async function deviceCheck(request, env) {
  if (!rateLimit('check', reqIp(request), 240, 60000)) {
    return errResp(429, 'RATE_LIMITED', 'Too many requests.');
  }
  const b = await readJson(request);
  if (!b || typeof b.p !== 'string' || typeof b.d !== 'string' || !UUID_RE.test(b.d)) {
    return errResp(400, 'ARCSEC_REJECT', 'Secure envelope required.');
  }
  const aad = arcEnc.encode(b.d);

  // ---- decrypt request envelope ----
  let env8;
  try {
    const raw = arcB64uDec(b.p);
    if (!raw || raw.length < 29 || raw[0] !== 1) throw new Error('ver');
    const nonce = raw.slice(1, 13);
    const ct = raw.slice(13);
    const key = await arcDeriveKey('req', b.d, nonce);
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: nonce, additionalData: aad }, key, ct);
    env8 = JSON.parse(new TextDecoder().decode(plain));
  } catch (e) {
    return errResp(400, 'ARCSEC_REJECT', 'Envelope undecryptable.');
  }
  if (!env8 || env8.installation_id !== b.d) {
    return errResp(400, 'ARCSEC_REJECT', 'Binding failed.');
  }

  const uuid = normalizeUuid(env8.installation_id);
  const pkg = normalizePkg(env8.package_name);
  if (!UUID_RE.test(uuid) || !PKG_RE.test(pkg)) {
    return jResp(200, { success: true, found: false, enabled: false, reason: 'invalid_input' });
  }

  // ---- freshness + replay guard ----
  const nowSec = Math.floor(Date.now() / 1000);
  const ts = Number(env8.ts);
  if (!Number.isFinite(ts) || Math.abs(nowSec - ts) > ARC_SEC_FRESH_S) {
    return errResp(400, 'STALE_TS', 'Request window expired.');
  }
  const rnd = String(env8.rnd || '');
  if (!/^[0-9a-f]{8}$/.test(rnd)) return errResp(400, 'ARCSEC_REJECT', 'Bad nonce field.');
  const seen = ARC_SEC_LAST.get(uuid);
  if (seen && (ts < seen.ts || (ts === seen.ts && rnd === seen.rnd))) {
    return errResp(409, 'REPLAY', 'Replayed check request.');
  }
  ARC_SEC_LAST.set(uuid, { ts, rnd });
  if (ARC_SEC_LAST.size > 10000) {
    for (const k of ARC_SEC_LAST) {
      if (ARC_SEC_LAST.size <= 8000) break;
      ARC_SEC_LAST.delete(k[0]);
    }
  }

  // ---- device/app resolution (unchanged logic) ----
  const respond = async () => {
    const dev = await env.DB.prepare(`SELECT * FROM devices WHERE installation_id = ?`)
      .bind(uuid).first();

    const foundR = !!(dev && dev.user_id);
    if (!foundR) {
      // ---- AUTO-REGISTER (universal .so): device UUID manual NAHI likhte —
      // jis user ka app row (pkg + enabled) match kare, same waqt bind ho jaata.
      // app_code me null hai to pkg+code EXACT match; warna pkg ka earliest row
      // (kaafi pakka nahi — same-pkg sellers ko code dena hi hota hai).
      const code = str(env8.app_code).trim().toLowerCase();
      let auto = null;
      if (code && APP_CODE_RE.test(code)) {
        auto = await env.DB.prepare(
          `SELECT a.tenant_id, a.user_id, a.replace_url, a.lib_name
             FROM apps a JOIN users u ON u.id = a.user_id
            WHERE a.pkg_name = ? AND a.is_enabled = 1 AND u.is_enabled = 1 AND a.app_code = ?
            ORDER BY a.created_at ASC LIMIT 1`)
          .bind(pkg, code).first();
      } else {
        auto = await env.DB.prepare(
          `SELECT a.tenant_id, a.user_id, a.replace_url, a.lib_name
             FROM apps a JOIN users u ON u.id = a.user_id
            WHERE a.pkg_name = ? AND a.is_enabled = 1 AND u.is_enabled = 1
            ORDER BY a.created_at ASC LIMIT 1`)
          .bind(pkg).first();
      }
      if (!auto) {
        if (dev && dev.last_pkg !== pkg) {
          await env.DB.prepare(
            `UPDATE devices SET status='pending', last_pkg=?, updated_at=? WHERE id=?`)
            .bind(pkg, isoNow(), dev.id).run();
        }
        return { found: false, enabled: false, reason: 'no-app-match' };
      }
      const now = isoNow();
      if (dev) {
        await env.DB.prepare(
          `UPDATE devices SET tenant_id=?, user_id=?, status='active', last_pkg=?, updated_at=? WHERE id=?`)
          .bind(auto.tenant_id, auto.user_id, pkg, now, dev.id).run();
      } else {
        await env.DB.prepare(
          `INSERT INTO devices (id, installation_id, tenant_id, user_id, status, last_pkg, created_at, updated_at)
           VALUES (?,?,?,?, 'active', ?, ?, ?)`)
          .bind(idOf('D'), uuid, auto.tenant_id, auto.user_id, pkg, now, now).run();
      }
      await logAudit(env, auto.tenant_id, auto.user_id, 'device_auto_register', 'info', uuid + ' -> ' + pkg + (code ? ' [code ' + code + ']' : ''));
      return { found: true, enabled: true, replace_url: auto.replace_url, lib_name: auto.lib_name || '' };
    }
    // global kill switch: server OFF => sab registered devices enabled:false
    const kill = await env.DB.prepare(`SELECT v FROM worker_meta WHERE k = 'lib_off'`).first();
    if (kill && kill.v === '1') {
      return { found: true, enabled: false, reason: 'server-off' };
    }
    // per-user kill: professor ne user OFF kiya => uska lib band
    const ur = await env.DB.prepare(`SELECT is_enabled FROM users WHERE id = ?`).bind(dev.user_id).first();
    if (!ur || ur.is_enabled === 0) {
      return { found: true, enabled: false, reason: 'user-off' };
    }

    const update = env.DB.prepare(
      `UPDATE devices SET status = 'active', last_pkg = ?, updated_at = ? WHERE id = ?`);

    const app = await env.DB.prepare(
      `SELECT * FROM apps WHERE user_id = ? AND pkg_name = ? AND is_enabled = 1`)
      .bind(dev.user_id, pkg).first();

    if (!app) {
      if (dev.last_pkg !== pkg) {
        await update.bind(pkg, isoNow(), dev.id).run();
        await logAudit(env, dev.tenant_id, dev.user_id, 'device_check', 'info', 'no app matched: ' + pkg);
      }
      return { found: true, enabled: false, reason: 'no-app-match' };
    }

    // throttle last-seen write (15 min)
    const lastAt = Date.parse(dev.updated_at) || 0;
    if (dev.last_pkg !== pkg || (Date.now() - lastAt) > 15 * 60 * 1000) {
      await update.bind(pkg, isoNow(), dev.id).run();
    }
    return { found: true, enabled: true, replace_url: app.replace_url, lib_name: app.lib_name || '' };
  };

  const inner = await respond();

  // ---- encrypt response envelope (fresh nonce, binds ts + rnd echo) ----
  const rn = crypto.getRandomValues(new Uint8Array(12));
  const rKey = await arcDeriveKey('resp', b.d, rn);
  const rPlain = arcEnc.encode(JSON.stringify({
    found: !!inner.found,
    enabled: !!inner.enabled,
    replace_url: inner.replace_url || '',
    lib_name: inner.lib_name || '',
    ts: ts,
    rnd: rnd,
  }));
  const rCt = new Uint8Array(await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: rn, additionalData: aad }, rKey, rPlain));
  const payload = new Uint8Array(1 + 12 + rCt.length);
  payload[0] = 1;
  payload.set(rn, 1);
  payload.set(rCt, 13);
  return jResp(200, { p: arcB64uEnc(payload) });
}

// ---------------------------------------------------------------------------
// registration
// ---------------------------------------------------------------------------
async function authRegister(request, env) {
  if (!rateLimit('register', reqIp(request), 30, 60000)) {
    return errResp(429, 'RATE_LIMITED', 'Too many attempts. Try later.');
  }
  const b = await readJson(request);
  if (!b) return errResp(400, 'MALFORMED_INPUT', 'Invalid JSON body.');

  const username = str(b.username).trim().toLowerCase();
  const password = str(b.password);
  const code = str(b.tenant_code).trim().toUpperCase();

  if (!USER_RE.test(username)) return errResp(400, 'BAD_USERNAME', 'Username: 3-32 chars (lowercase letters, digits, _)');
  if (username === 'admin') return errResp(400, 'BAD_USERNAME', 'This username is reserved.');
  if (password.length < PASSWORD_MIN) return errResp(400, 'BAD_PASSWORD', 'Password must be at least ' + PASSWORD_MIN + ' characters.');
  if (!CODE_RE.test(code)) return errResp(400, 'TENANT_CODE_INVALID', 'Tenant code must be 8 characters.');

  const tenant = await env.DB.prepare(`SELECT * FROM tenants WHERE code = ?`).bind(code).first();
  if (!tenant) return errResp(403, 'TENANT_CODE_INVALID', 'Unknown tenant code. Ask your professor.');
  if (tenant.read_only) return errResp(403, 'TENANT_READ_ONLY', 'New registration is disabled for this tenant.');
  if (await countUsers(env, tenant.id) >= tenant.register_limit) {
    return errResp(403, 'LIMIT_REACHED', 'Account limit reached for this tenant.');
  }

  const exists = await env.DB.prepare(`SELECT id FROM users WHERE username = ?`).bind(username).first();
  if (exists) return errResp(409, 'USERNAME_TAKEN', 'Username already in use.');

  const id = idOf('U');
  const now = isoNow();
  await env.DB.prepare(
    `INSERT INTO users (id, tenant_id, username, password_hash, role, active, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?)`)
    .bind(id, tenant.id, username, await makePasswordHash(password), 'user', 1, now, now)
    .run();
  await logAudit(env, tenant.id, id, 'user_registered', 'success', username);

  const token = await createSession(env, id);
  return okResp({
    user: { id, username, role: 'user', tenant_id: tenant.id, created_at: now },
    tenant: { id: tenant.id, name: tenant.name, code: tenant.code },
    token,   // also returned for non-cookie clients
  }, { 'Set-Cookie': sessionCookieHeader(token) });
}

// ---------------------------------------------------------------------------
// login / logout
// ---------------------------------------------------------------------------
async function authLogin(request, env) {
  if (!rateLimit('login', reqIp(request), 20, 60000)) {
    return errResp(429, 'RATE_LIMITED', 'Too many attempts. Try later.');
  }
  await ensureProfessor(env);
  const b = await readJson(request);
  if (!b) return errResp(400, 'MALFORMED_INPUT', 'Invalid JSON body.');

  const username = str(b.username).trim().toLowerCase();
  const password = str(b.password);
  const user = await env.DB.prepare(`SELECT * FROM users WHERE username = ?`)
    .bind(username).first();

  if (!user || !(await checkPassword(user.password_hash, password))) {
    return errResp(401, 'INVALID_CREDENTIAL', 'Invalid username or password.');
  }
  if (!user.active) return jResp(403, { success: false, code: 'ACCOUNT_DISABLED', message: 'Account disabled.' });

  let tenant = null;
  if (user.tenant_id) tenant = await tenantById(env, user.tenant_id);

  const token = await createSession(env, user.id);
  await logAudit(env, user.tenant_id, user.id, 'login', 'success', username);
  return okResp({
    user: { id: user.id, username: user.username, role: user.role, tenant_id: user.tenant_id, created_at: user.created_at },
    tenant: tenant ? { id: tenant.id, name: tenant.name, code: tenant.code, register_limit: tenant.register_limit } : null,
    token,
  }, { 'Set-Cookie': sessionCookieHeader(token) });
}

async function authLogout(request, env) {
  const token = readSessionCookie(request);
  if (token) {
    await env.DB.prepare(`DELETE FROM sessions WHERE token_hash = ?`)
      .bind(await sha256Hex(token)).run();
  }
  return okResp({}, { headers: { 'Set-Cookie': clearCookieHeader() } });
}

// ---------------------------------------------------------------------------
// me / personal audit
// ---------------------------------------------------------------------------
async function apiMe(request, env, me) {
  let tenant = null;
  if (me.tenant_id) tenant = await tenantById(env, me.tenant_id);
  const appsN = await env.DB.prepare(`SELECT COUNT(*) AS n FROM apps WHERE user_id = ?`).bind(me.id).first();
  const devN = await env.DB.prepare(`SELECT COUNT(*) AS n FROM devices WHERE user_id = ?`).bind(me.id).first();
  return okResp({
    user: { id: me.id, username: me.username, role: me.role, tenant_id: me.tenant_id, created_at: me.created_at },
    tenant: tenant ? { id: tenant.id, name: tenant.name, code: tenant.code,
      register_limit: tenant.register_limit, read_only: !!tenant.read_only } : null,
    counts: { apps: appsN ? appsN.n : 0, devices: devN ? devN.n : 0 },
  });
}

async function myAudit(env, me) {
  const rows = await env.DB.prepare(
    `SELECT * FROM audit_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 12`)
    .bind(me.id).all();
  return okResp({ items: rows.results || [] });
}

// ---------------------------------------------------------------------------
// apps
// ---------------------------------------------------------------------------
async function listApps(env, user) {
  const rows = await env.DB.prepare(
    `SELECT * FROM apps WHERE user_id = ? ORDER BY created_at DESC`).bind(user.id).all();
  return okResp({ items: rows.results || [] });
}

async function createApp(request, env, user) {
  const b = await readJson(request);
  if (!b) return errResp(400, 'MALFORMED_INPUT', 'Invalid JSON body.');

  const pkg = normalizePkg(b.pkg_name);
  const lib = str(b.lib_name).trim();
  const url = validHttpsUrl(b.replace_url);
  const name = str(b.name).trim().slice(0, 64);
  const code = str(b.app_code).trim().toLowerCase();

  if (!PKG_RE.test(pkg)) return errResp(400, 'BAD_PKG', 'Package name like com.example.app');
  if (lib && !LIB_RE.test(lib)) return errResp(400, 'BAD_LIB', 'Lib name chars: letters, digits, _ . -');
  if (!url) return errResp(400, 'BAD_URL', 'replace_url must be a valid https:// URL');
  if (code && !APP_CODE_RE.test(code)) {
    return errResp(400, 'BAD_CODE', 'app_code: exactly 6 chars (letters/digits, no l,1,0,o,i)');
  }

  const dup = await env.DB.prepare(`SELECT id FROM apps WHERE user_id = ? AND pkg_name = ?`)
    .bind(user.id, pkg).first();
  if (dup) return errResp(409, 'PKG_EXISTS', 'You already added this package name.');

  let appCode = code;
  if (appCode) {
    const dupCode = await env.DB.prepare(`SELECT id FROM apps WHERE app_code = ?`).bind(appCode).first();
    if (dupCode) return errResp(409, 'APP_CODE_TAKEN', 'That app_code is already used by another app.');
  } else {
    for (let tries = 0; tries < 8; tries++) {
      const c = genAppCode();
      const clash = await env.DB.prepare(`SELECT id FROM apps WHERE app_code = ?`).bind(c).first();
      if (!clash) { appCode = c; break; }
    }
    if (!appCode) return errResp(500, 'CODE_FAIL', 'app_code generation failed, try again.');
  }

  const id = idOf('AP');
  const now = isoNow();
  await env.DB.prepare(
    `INSERT INTO apps (id, tenant_id, user_id, pkg_name, lib_name, replace_url, name, app_code, is_enabled, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,1,?,?)`)
    .bind(id, user.tenant_id, user.id, pkg, lib, url, name, appCode, now, now).run();
  await logAudit(env, user.tenant_id, user.id, 'app_added', 'success', pkg + ' -> ' + url + ' [code ' + appCode + ']');
  return okResp({ id, app_code: appCode, created_at: now });
}

async function appOwned(env, user, id) {
  const row = await env.DB.prepare(`SELECT * FROM apps WHERE id = ?`).bind(id).first();
  if (!row || row.user_id !== user.id) return null;
  return row;
}

async function appItem(request, env, user, method, path) {
  const appId = path.slice('/api/v1/apps/'.length);
  if (method === 'PATCH') {
    const row = await appOwned(env, user, appId);
    if (!row) return errResp(404, 'APP_NOT_FOUND', 'Not found among your apps.');
    const b = await readJson(request);
    if (!b) return errResp(400, 'MALFORMED_INPUT', 'Invalid JSON body.');

    let update = [];
    const params = [];
    if (b.pkg_name !== undefined) {
      const pkg = normalizePkg(b.pkg_name);
      if (!PKG_RE.test(pkg)) return errResp(400, 'BAD_PKG', 'Package name like com.example.app');
      update.push('pkg_name = ?'); params.push(pkg);
    }
    if (b.lib_name !== undefined) {
      const lib = str(b.lib_name).trim();
      if (lib && !LIB_RE.test(lib)) return errResp(400, 'BAD_LIB', 'Lib name chars: letters, digits, _ . -');
      update.push('lib_name = ?'); params.push(lib);
    }
    if (b.replace_url !== undefined) {
      const url = validHttpsUrl(b.replace_url);
      if (!url) return errResp(400, 'BAD_URL', 'replace_url must be a valid https:// URL');
      update.push('replace_url = ?'); params.push(url);
    }
    if (b.name !== undefined) {
      update.push('name = ?'); params.push(str(b.name).trim().slice(0, 64));
    }
    if (b.app_code !== undefined) {
      const code = str(b.app_code).trim().toLowerCase();
      if (code && !APP_CODE_RE.test(code)) {
        return errResp(400, 'BAD_CODE', 'app_code: exactly 6 chars (letters/digits, no l,1,0,o,i)');
      }
      if (!code) return errResp(400, 'BAD_CODE', 'app_code cannot be cleared — keep or set a new one.');
      const dupCode = await env.DB.prepare(
        `SELECT id FROM apps WHERE app_code = ? AND id != ?`).bind(code, appId).first();
      if (dupCode) return errResp(409, 'APP_CODE_TAKEN', 'That app_code is already used by another app.');
      update.push('app_code = ?'); params.push(code);
    }
    if (b.is_enabled !== undefined) {
      update.push('is_enabled = ?'); params.push(b.is_enabled ? 1 : 0);
    }
    if (!update.length) return errResp(400, 'NOTHING_TO_UPDATE', 'No fields to update.');
    update.push('updated_at = ?'); params.push(isoNow());

    // uniqueness if pkg changed
    const newPkg = params[update.indexOf('pkg_name = ?')] || row.pkg_name;
    const dup = await env.DB.prepare(`SELECT id FROM apps WHERE user_id = ? AND pkg_name = ? AND id != ?`)
      .bind(user.id, newPkg, appId).first();
    if (dup) return errResp(409, 'PKG_EXISTS', 'Another app already uses that package.');

    await env.DB.prepare(`UPDATE apps SET ` + update.join(', ') + ` WHERE id = ?`)
      .bind(...params, appId).run();
    await logAudit(env, user.tenant_id, user.id, 'app_updated', 'success', row.pkg_name);
    return okResp({});
  }
  if (method === 'DELETE') {
    const row = await appOwned(env, user, appId);
    if (!row) return errResp(404, 'APP_NOT_FOUND', 'Not found among your apps.');
    await env.DB.prepare(`DELETE FROM apps WHERE id = ?`).bind(appId).run();
    await logAudit(env, user.tenant_id, user.id, 'app_deleted', 'success', row.pkg_name);
    return okResp({});
  }
  return errResp(405, 'METHOD', 'Method not allowed.');
}

// ---------------------------------------------------------------------------
// devices
// ---------------------------------------------------------------------------
async function listDevices(env, user) {
  const rows = await env.DB.prepare(
    `SELECT * FROM devices WHERE user_id = ? ORDER BY created_at DESC`).bind(user.id).all();
  return okResp({ items: rows.results || [] });
}

async function syncDevice(request, env, user) {
  const b = await readJson(request);
  if (!b) return errResp(400, 'MALFORMED_INPUT', 'Invalid JSON body.');
  const uuid = normalizeUuid(b.installation_id);
  if (!UUID_RE.test(uuid)) return errResp(400, 'BAD_UUID', 'Device UUID (from Download/serial.txt) expected as 32 hex characters.');

  const existing = await env.DB.prepare(`SELECT * FROM devices WHERE installation_id = ?`)
    .bind(uuid).first();

  if (existing && existing.user_id === user.id) return okResp({ id: existing.id, reassigned: false });

  const id = (existing && existing.id) || idOf('D');
  const now = isoNow();
  if (existing) {
    await env.DB.prepare(
      `UPDATE devices SET tenant_id = ?, user_id = ?, status = 'pending', updated_at = ? WHERE id = ?`)
      .bind(user.tenant_id, user.id, now, id).run();
    if (existing.user_id) {
      await logAudit(env, existing.tenant_id, existing.user_id, 'device_reassigned', 'info', uuid);
    }
  } else {
    await env.DB.prepare(
      `INSERT INTO devices (id, installation_id, tenant_id, user_id, status, created_at, updated_at)
       VALUES (?,?,?,?,?, ?,?)`)
      .bind(id, uuid, user.tenant_id, user.id, 'pending', now, now).run();
  }
  await logAudit(env, user.tenant_id, user.id, 'device_synced', 'success', uuid);
  return okResp({ id, reassigned: !!existing });
}

async function deviceItem(request, env, user, method, path) {
  const devId = path.slice('/api/v1/devices/'.length);
  if (method === 'DELETE') {
    const row = await env.DB.prepare(`SELECT * FROM devices WHERE id = ?`).bind(devId).first();
    if (!row || row.user_id !== user.id) return errResp(404, 'DEVICE_NOT_FOUND', 'Not found among your devices.');
    await env.DB.prepare(`DELETE FROM devices WHERE id = ?`).bind(devId).run();
    await logAudit(env, user.tenant_id, user.id, 'device_deleted', 'success', row.installation_id);
    return okResp({});
  }
  return errResp(405, 'METHOD', 'Method not allowed.');
}

// ---------------------------------------------------------------------------
// settings
// ---------------------------------------------------------------------------
async function changePassword(request, env, me) {
  const b = await readJson(request);
  if (!b) return errResp(400, 'MALFORMED_INPUT', 'Invalid JSON body.');
  const oldPw = str(b.old_password);
  const newPw = str(b.new_password);
  if (newPw.length < PASSWORD_MIN) return errResp(400, 'BAD_PASSWORD', 'Password must be at least ' + PASSWORD_MIN + ' characters.');
  if (!(await checkPassword(me.password_hash, oldPw))) {
    return errResp(401, 'INVALID_CREDENTIAL', 'Current password incorrect.');
  }
  await env.DB.prepare(`UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`)
    .bind(await makePasswordHash(newPw), isoNow(), me.id).run();
  await logAudit(env, me.tenant_id, me.id, 'password_changed', 'success', me.username);
  return okResp({});
}

// ---------------------------------------------------------------------------
// professor area
// ---------------------------------------------------------------------------
async function profRoutes(request, env, me, method, path) {
  if (path === '/api/v1/prof/overview' && method === 'GET') return profOverview(env, me);

  if (path === '/api/v1/prof/tenants' && method === 'GET') return profTenants(env, me);
  if (path === '/api/v1/prof/tenants' && method === 'POST') return profTenantCreate(request, env, me);
  if (path.startsWith('/api/v1/prof/tenants/')) return profTenantItem(request, env, me, method, path);

  if (path === '/api/v1/prof/users' && method === 'GET') return profUsers(env);
  if (path.startsWith('/api/v1/prof/users/')) return profUserItem(request, env, me, method, path);
  if (path === '/api/v1/prof/lib-off' && method === 'POST') return profLibOff(request, env, me);
  if (path === '/api/v1/prof/audit' && method === 'GET') return profAudit(env);
  if (path === '/api/v1/prof/devices' && method === 'GET') return profDevices(env);
  if (path === '/api/v1/prof/apps' && method === 'GET') return profApps(env);

  return jResp(404, { success: false, code: 'NOT_FOUND' });
}

async function profOverview(env) {
  const [tenants, users, apps, devices] = await Promise.all([
    env.DB.prepare(`SELECT COUNT(*) AS c FROM tenants`).first(),
    env.DB.prepare(`SELECT COUNT(*) AS c FROM users WHERE role='user'`).first(),
    env.DB.prepare(`SELECT COUNT(*) AS c FROM apps`).first(),
    env.DB.prepare(`SELECT COUNT(*) AS c FROM devices`).first(),
  ]);
  const recentAudit = await env.DB.prepare(
    `SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 6`).all();
  return okResp({
    counts: {
      tenants: tenants.c, users: users.c, apps: apps.c, devices: devices.c,
    },
    recent_audit: recentAudit.results || [],
  });
}

async function profTenants(env) {
  const rows = await env.DB.prepare(
    `SELECT t.*,
        (SELECT COUNT(*) FROM users u WHERE u.tenant_id = t.id AND u.role='user') AS users_count,
        (SELECT COUNT(*) FROM apps a WHERE a.tenant_id = t.id) AS apps_count,
        (SELECT COUNT(*) FROM devices d WHERE d.tenant_id = t.id) AS devices_count
     FROM tenants t ORDER BY t.created_at DESC`).all();
  return okResp({ items: rows.results || [] });
}

async function profTenantCreate(request, env, me) {
  const b = await readJson(request);
  if (!b) return errResp(400, 'MALFORMED_INPUT', 'Invalid JSON body.');
  const name = str(b.name).trim();
  if (name.length < 2 || name.length > 64) return errResp(400, 'BAD_NAME', 'Tenant name: 2-64 chars.');
  let limit = b.register_limit === undefined ? 25 : parseInt(b.register_limit, 10);
  if (!Number.isFinite(limit) || limit < 1 || limit > 1000) return errResp(400, 'BAD_LIMIT', 'Limit must be between 1 and 1000.');

  const id = idOf('T');
  const now = isoNow();
  const code = tenantCode();
  await env.DB.prepare(
    `INSERT INTO tenants (id, name, code, register_limit, read_only, created_at, updated_at)
     VALUES (?,?,?,?,0,?,?)`)
    .bind(id, name, code, limit, now, now).run();
  await logAudit(env, id, me.id, 'tenant_created', 'success', name);
  return okResp({ id, code, name, register_limit: limit, read_only: false });
}

async function profTenantItem(request, env, me, method, path) {
  const rest = path.slice('/api/v1/prof/tenants/'.length);
  let sub = '';
  let tid = rest;
  const di = rest.indexOf('/');
  if (di > 0) { tid = rest.slice(0, di); sub = rest.slice(di + 1); }

  if (sub === 'details' && method === 'GET') {
    const t = await tenantById(env, tid);
    if (!t) return errResp(404, 'TENANT_NOT_FOUND', 'Tenant not found.');
    const [users, apps, devices] = await Promise.all([
      env.DB.prepare(
        `SELECT u.id, u.username, u.created_at,
            (SELECT COUNT(*) FROM apps a WHERE a.user_id = u.id) AS apps_count,
            (SELECT COUNT(*) FROM devices d WHERE d.user_id = u.id) AS devices_count
         FROM users u WHERE u.tenant_id = ? ORDER BY u.created_at DESC`).bind(tid).all(),
      env.DB.prepare(`SELECT * FROM apps WHERE tenant_id = ? ORDER BY created_at DESC`).bind(tid).all(),
      env.DB.prepare(`SELECT * FROM devices WHERE tenant_id = ? ORDER BY updated_at DESC`).bind(tid).all(),
    ]);
    return okResp({ tenant: t, users: users.results || [], apps: apps.results || [], devices: devices.results || [] });
  }

  const t = await tenantById(env, tid);
  if (!t) return errResp(404, 'TENANT_NOT_FOUND', 'Tenant not found.');

  if (sub === 'default' && method === 'POST') {
    const on = t.is_default !== 1;
    if (on) {
      await env.DB.batch([
        env.DB.prepare(`UPDATE tenants SET is_default = 0`),
        env.DB.prepare(`UPDATE tenants SET is_default = 1, updated_at = ? WHERE id = ?`).bind(isoNow(), tid),
      ]);
    } else {
      await env.DB.prepare(`UPDATE tenants SET is_default = 0, updated_at = ? WHERE id = ?`).bind(isoNow(), tid).run();
    }
    await logAudit(env, tid, me.id, on ? 'tenant_default_set' : 'tenant_default_unset', 'success', t.name);
    return okResp({ is_default: on ? 1 : 0 });
  }

  if (method === 'PATCH') {
    const b = await readJson(request);
    if (!b) return errResp(400, 'MALFORMED_INPUT', 'Invalid JSON body.');
    let set = [];
    const params = [];
    if (b.name !== undefined) {
      const name = str(b.name).trim();
      if (name.length < 2 || name.length > 64) return errResp(400, 'BAD_NAME', 'Tenant name: 2-64 chars.');
      set.push('name = ?'); params.push(name);
    }
    if (b.register_limit !== undefined) {
      const limit = parseInt(b.register_limit, 10);
      if (!Number.isFinite(limit) || limit < 1 || limit > 1000) return errResp(400, 'BAD_LIMIT', 'Limit must be between 1 and 1000.');
      set.push('register_limit = ?'); params.push(limit);
    }
    if (b.read_only !== undefined) {
      set.push('read_only = ?'); params.push(b.read_only ? 1 : 0);
    }
    if (!set.length) return errResp(400, 'NOTHING_TO_UPDATE', 'No fields to update.');
    set.push('updated_at = ?'); params.push(isoNow());
    await env.DB.prepare(`UPDATE tenants SET ` + set.join(', ') + ` WHERE id = ?`)
      .bind(...params, tid).run();
    await logAudit(env, tid, me.id, 'tenant_updated', 'success', t.name);
    return okResp({});
  }

  if (method === 'DELETE') {
    if (t.name === 'Professor (system)') return errResp(400, 'PROTECTED', 'The system tenant cannot be deleted.');
    const userIds = await env.DB.prepare(`SELECT id FROM users WHERE tenant_id = ?`).bind(tid).all();
    const sessionsDel = (userIds.results || []).map(u =>
      env.DB.prepare(`DELETE FROM sessions WHERE user_id = ?`).bind(u.id));
    const stmts = [
      env.DB.prepare(`DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE tenant_id = ?)`).bind(tid),
      env.DB.prepare(`DELETE FROM users WHERE tenant_id = ?`).bind(tid),
      env.DB.prepare(`DELETE FROM apps WHERE tenant_id = ?`).bind(tid),
      env.DB.prepare(`DELETE FROM devices WHERE tenant_id = ?`).bind(tid),
      env.DB.prepare(`DELETE FROM tenants WHERE id = ?`).bind(tid),
      ...sessionsDel,
    ];
    await env.DB.batch(stmts);
    // deleted tenant was the default -> fall back to another user-facing tenant (system never)
    if (t.is_default) {
      const any = await env.DB.prepare(
        `SELECT id FROM tenants WHERE name != 'Professor (system)' ORDER BY created_at LIMIT 1`).first();
      if (any) await env.DB.prepare(`UPDATE tenants SET is_default = 1 WHERE id = ?`).bind(any.id).run();
    }
    await logAudit(env, tid, me.id, 'tenant_deleted', 'success', t.name);
    return okResp({});
  }
  return errResp(405, 'METHOD', 'Method not allowed.');
}

async function profUsers(env) {
  const rows = await env.DB.prepare(
    `SELECT u.id, u.username, u.role, u.active, u.is_enabled, u.created_at,
            t.name AS tenant_name, t.code AS tenant_code,
            (SELECT COUNT(*) FROM apps a WHERE a.user_id = u.id) AS apps_count,
            (SELECT COUNT(*) FROM devices d WHERE d.user_id = u.id) AS devices_count
     FROM users u LEFT JOIN tenants t ON t.id = u.tenant_id
     ORDER BY u.created_at DESC`).all();
  const meta = await env.DB.prepare(`SELECT v FROM worker_meta WHERE k = 'lib_off'`).first();
  return okResp({ items: rows.results || [], lib_off: !!(meta && meta.v === '1') });
}

// global lib kill switch (server OFF): sab users ke checks enabled:false
async function profLibOff(request, env, me) {
  const row = await env.DB.prepare(`SELECT v FROM worker_meta WHERE k = 'lib_off'`).first();
  const on = !!(row && row.v === '1');           // currently switched OFF?
  await env.DB.prepare(`INSERT OR REPLACE INTO worker_meta (k, v) VALUES ('lib_off', ?)`)
    .bind(on ? '0' : '1').run();
  await logAudit(env, null, me.id, on ? 'server_lib_on' : 'server_lib_off', 'success', 'global kill switch');
  return okResp({ lib_off: on ? 0 : 1 });
}

// professor: manage one user (/api/v1/prof/users/:id[...])
async function profUserItem(request, env, me, method, path) {
  const rest = path.slice('/api/v1/prof/users/'.length);
  let sub = '';
  let uid = rest;
  const di = rest.indexOf('/');
  if (di > 0) { uid = rest.slice(0, di); sub = rest.slice(di + 1); }

  if (method === 'POST' && sub === 'enabled') {
    // per-user lib kill: OFF => user ka lib /api/v1/check pe enabled:false milega
    const u = await env.DB.prepare(`SELECT * FROM users WHERE id = ?`).bind(uid).first();
    if (!u || u.role === 'professor') return errResp(404, 'USER_NOT_FOUND', 'User not found.');
    const on = u.is_enabled ? 0 : 1;
    const stmts = [env.DB.prepare(`UPDATE users SET is_enabled = ?, updated_at = ? WHERE id = ?`)
      .bind(on, isoNow(), uid)];
    if (!on) stmts.push(env.DB.prepare(`DELETE FROM sessions WHERE user_id = ?`).bind(uid));
    await env.DB.batch(stmts);
    await logAudit(env, u.tenant_id, me.id, on ? 'user_on' : 'user_off', 'success', u.username);
    return okResp({ is_enabled: on });
  }

  if (method === 'PATCH' && sub === 'password') {
    const u = await env.DB.prepare(`SELECT * FROM users WHERE id = ?`).bind(uid).first();
    if (!u || u.role === 'professor') return errResp(404, 'USER_NOT_FOUND', 'User not found.');
    const b = await readJson(request);
    if (!b) return errResp(400, 'MALFORMED_INPUT', 'Invalid JSON body.');
    const pw = str(b.new_password);
    if (pw.length < PASSWORD_MIN) return errResp(400, 'BAD_PASSWORD', 'Password must be at least ' + PASSWORD_MIN + ' characters.');
    await env.DB.prepare(`UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`)
      .bind(await makePasswordHash(pw), isoNow(), uid).run();
    await logAudit(env, u.tenant_id, me.id, 'user_password_reset', 'success', u.username);
    return okResp({});
  }

  if (method === 'DELETE') {
    const u = await env.DB.prepare(`SELECT * FROM users WHERE id = ?`).bind(uid).first();
    if (!u) return errResp(404, 'USER_NOT_FOUND', 'User not found.');
    if (u.role === 'professor') return errResp(400, 'PROTECTED', 'The professor account cannot be deleted here.');
    await env.DB.batch([
      env.DB.prepare(`DELETE FROM sessions WHERE user_id = ?`).bind(uid),
      env.DB.prepare(`DELETE FROM apps WHERE user_id = ?`).bind(uid),
      env.DB.prepare(`DELETE FROM devices WHERE user_id = ?`).bind(uid),
      env.DB.prepare(`DELETE FROM users WHERE id = ?`).bind(uid),
    ]);
    await logAudit(env, u.tenant_id, me.id, 'user_deleted', 'success', u.username);
    return okResp({});
  }
  return errResp(405, 'METHOD', 'Method not allowed.');
}

async function profDevices(env) {  const rows = await env.DB.prepare(
    `SELECT d.*, u.username AS owner_name, t.name AS tenant_name
     FROM devices d LEFT JOIN users u ON u.id = d.user_id
                    LEFT JOIN tenants t ON t.id = d.tenant_id
     ORDER BY d.updated_at DESC`).all();
  return okResp({ items: rows.results || [] });
}

async function profApps(env) {
  const rows = await env.DB.prepare(
    `SELECT a.*, u.username AS owner_name, t.name AS tenant_name
     FROM apps a LEFT JOIN users u ON u.id = a.user_id
                 LEFT JOIN tenants t ON t.id = a.tenant_id
     ORDER BY a.created_at DESC`).all();
  return okResp({ items: rows.results || [] });
}

async function profAudit(env) {
  const rows = await env.DB.prepare(
    `SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 200`).all();
  return okResp({ items: rows.results || [] });
}

//
// ---- embedded panel assets (HTML/CSS/JS) ----
//
// ============================================================================
// panel_assets.js — served panel (premium blue/white, mobile-first).
// NOTE: keep code free of backticks and ${} — assets live in template literals.
// ============================================================================
const PANEL_HTML = [
  '<!DOCTYPE html>',
  '<html lang="en"><head>',
  '<meta charset="utf-8"/>',
  '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"/>',
  '<meta name="theme-color" content="#2563eb"/>',
  '<title>YUVI crack Panel</title>',
  '<link rel="stylesheet" href="/panel.css"/>',
  '</head><body>',
  '<div id="appRoot"></div>',
  '<div id="modalRoot"></div>',
  '<div id="toastRoot"></div>',
  '<script src="/panel.js"></script>',
  '</body></html>',
].join('');

 const PANEL_CSS = `
:root{
  --blue:#2563eb; --blue-2:#1d4ed8; --blue-3:#3b82f6; --blue-4:#60a5fa;
  --blue-soft:#eff6ff; --blue-100:#dbeafe; --blue-200:#bfdbfe;
  --bg:#f4f7fd; --surface:#ffffff; --line:#e4ebf5; --ink:#0e1a33;
  --ink-2:#5b6b8a; --ink-3:#93a5c6; --ok:#0e9f6e; --ok-soft:#e6f7f1;
  --warn:#b45309; --warn-soft:#fef3e2; --bad:#dc2626; --bad-soft:#fdecec;
  --r-lg:20px; --r-md:16px; --r-sm:11px;
  --shadow:0 18px 44px rgba(37,99,235,.12), 0 4px 12px rgba(15,23,42,.06);
  --shadow-sm:0 6px 18px rgba(37,99,235,.09), 0 1.5px 4px rgba(15,23,42,.05);
}
*{ box-sizing:border-box; margin:0; padding:0; -webkit-tap-highlight-color:transparent; }
html,body{ height:100%; }
body{
  font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Inter,"Helvetica Neue",Arial,sans-serif;
  background:
    radial-gradient(1200px 420px at 50% -160px, rgba(96,165,250,.28), rgba(96,165,250,0) 60%),
    linear-gradient(160deg,#f6faff 0%,#eaf2fe 50%,#f6f9fd 100%);
  background-attachment:fixed;
  color:var(--ink); font-size:15px; line-height:1.45; min-height:100%;
}
button{ font:inherit; cursor:pointer; border:0; background:none; color:inherit; }
a{ color:var(--blue); text-decoration:none; }

/* ============================== auth ============================== */
.auth-wrap{ min-height:100%; display:flex; flex-direction:column; align-items:center;
  justify-content:center; padding:28px 16px 52px; }
.brand-lock{ display:flex; align-items:center; gap:13px; margin-bottom:24px; }
.logo-badge{ width:52px; height:52px; border-radius:16px;
  background:linear-gradient(135deg,var(--blue-2) 0%,var(--blue-3) 55%,var(--blue-4) 100%); color:#fff;
  display:flex; align-items:center; justify-content:center; font-weight:800; font-size:22px;
  box-shadow:0 10px 26px rgba(37,99,235,.38), inset 0 1px 0 rgba(255,255,255,.35); }
.brand-name{ font-size:23px; font-weight:800; letter-spacing:-.02em; }
.brand-sub{ font-size:11.5px; color:var(--ink-3); font-weight:700; letter-spacing:.14em; text-transform:uppercase; }
.auth-card{ width:100%; max-width:420px; background:var(--surface); border-radius:26px;
  box-shadow:var(--shadow); border:1px solid var(--line); overflow:hidden; }
.auth-card::before{ content:""; display:block; height:5px;
  background:linear-gradient(90deg,var(--blue),var(--blue-4),var(--blue-2)); }
.auth-tabs{ display:flex; padding:10px; gap:6px; background:linear-gradient(180deg,var(--blue-soft),#fff);
  border-bottom:1px solid var(--line); }
.auth-tab{ flex:1; text-align:center; padding:12px 6px; font-weight:800; font-size:13.5px;
  color:var(--ink-2); border-radius:14px; transition:.18s; }
.auth-tab.active{ color:#fff; background:linear-gradient(135deg,var(--blue),var(--blue-2));
  box-shadow:0 6px 16px rgba(37,99,235,.30); }
.auth-body{ padding:22px 20px 26px; }
.form-col{ display:flex; flex-direction:column; gap:15px; }
.field{ display:flex; flex-direction:column; gap:7px; }
.field label{ font-size:12px; font-weight:800; color:var(--ink-2); letter-spacing:.05em; text-transform:uppercase; }
.field input{ width:100%; padding:13px 15px; border:1.5px solid var(--line); border-radius:14px;
  font-size:15px; color:var(--ink); background:#fbfdff; outline:none;
  transition:border .15s, box-shadow .15s, background .15s; }
.field input:focus{ border-color:var(--blue); background:#fff; box-shadow:0 0 0 4px rgba(37,99,235,.13); }
.hint{ font-size:12px; color:var(--ink-3); font-weight:600; }

/* ============================== buttons ============================== */
.btn{ display:inline-flex; align-items:center; justify-content:center; gap:8px; padding:0 18px;
  height:46px; border-radius:14px; font-weight:800; font-size:14.5px; letter-spacing:.01em;
  transition:transform .08s, box-shadow .18s, opacity .18s, filter .18s; width:100%; }
.btn:active{ transform:scale(.975); }
.btn-primary{ color:#fff; background:linear-gradient(135deg,var(--blue) 0%,var(--blue-2) 100%);
  box-shadow:0 10px 24px rgba(37,99,235,.35); }
.btn-primary:hover{ filter:brightness(1.05); }
.btn-ghost{ color:var(--blue-2); background:var(--blue-soft); }
.btn-danger{ color:#fff; background:linear-gradient(135deg,#ef4444,#dc2626);
  box-shadow:0 10px 24px rgba(239,68,68,.30); }
.btn-outline{ color:var(--ink-2); background:#fff; border:1.5px solid var(--line); }
.btn-sm{ width:auto; height:38px; padding:0 14px; font-size:13px; border-radius:11px; }
.form-err{ background:var(--bad-soft); color:var(--bad); border:1px solid #fbcfcf;
  padding:10px 12px; border-radius:12px; font-size:13px; font-weight:700; display:none; }
.form-err.show{ display:block; }

/* ============================== shell ============================== */
.shell{ min-height:100%; padding-bottom:104px; }
.topbar{ position:sticky; top:0; z-index:30; background:rgba(255,255,255,.82);
  backdrop-filter:blur(16px); -webkit-backdrop-filter:blur(16px);
  border-bottom:1px solid var(--line); }
.topbar-in{ max-width:760px; margin:0 auto; padding:11px 16px; display:flex; align-items:center; gap:11px; }
.topbar .logo-badge{ width:40px; height:40px; border-radius:13px; font-size:18px; }
.topbar-title{ font-weight:800; font-size:16.5px; letter-spacing:-.01em; }
.topbar-sub{ font-size:10.5px; color:var(--ink-3); font-weight:700; letter-spacing:.1em; text-transform:uppercase; }
.topbar-role{ font-size:10.5px; font-weight:800; color:var(--blue-2); background:var(--blue-soft);
  border:1px solid var(--blue-100); padding:4px 10px; border-radius:999px; text-transform:uppercase; letter-spacing:.07em; }
.topbar-spacer{ flex:1; }
.icon-btn{ width:38px; height:38px; border-radius:12px; display:flex; align-items:center; justify-content:center;
  background:var(--blue-soft); color:var(--blue-2); font-size:15px; font-weight:800; transition:.15s; }
.icon-btn:active{ transform:scale(.92); }
.content{ max-width:760px; margin:0 auto; padding:16px 16px 8px; display:flex; flex-direction:column; gap:14px; }

/* ============================== bottom nav ============================== */
.bottomnav{ position:fixed; left:12px; right:12px; bottom:12px; z-index:40;
  max-width:560px; margin:0 auto; display:flex; gap:4px; padding:7px;
  background:rgba(255,255,255,.93); backdrop-filter:blur(18px); -webkit-backdrop-filter:blur(18px);
  border:1px solid var(--line); border-radius:24px;
  box-shadow:0 18px 44px rgba(15,23,42,.16), 0 2px 8px rgba(15,23,42,.06);
  padding-bottom:max(7px, env(safe-area-inset-bottom)); }
.navitem{ flex:1; display:flex; flex-direction:column; align-items:center; gap:3px;
  padding:9px 2px 7px; border-radius:17px; color:var(--ink-3); font-size:10.5px; font-weight:800;
  letter-spacing:.02em; transition:color .18s, background .18s, transform .18s; }
.navitem svg{ width:20px; height:20px; }
.navitem:active{ transform:scale(.94); }
.navitem.active{ color:#fff; background:linear-gradient(135deg,var(--blue),var(--blue-2));
  box-shadow:0 8px 18px rgba(37,99,235,.32); }

/* ============================== hero ============================== */
.hero{ position:relative; overflow:hidden; border-radius:24px; color:#fff; padding:20px;
  background:linear-gradient(135deg,var(--blue-2) 0%,var(--blue) 55%,var(--blue-3) 100%);
  box-shadow:0 18px 44px rgba(37,99,235,.35); }
.hero::after{ content:""; position:absolute; right:-40px; top:-52px; width:170px; height:170px;
  border-radius:50%; background:rgba(255,255,255,.14); }
.hero::before{ content:""; position:absolute; right:44px; bottom:-70px; width:130px; height:130px;
  border-radius:50%; background:rgba(255,255,255,.08); }
.hero .h1{ font-size:19px; font-weight:800; letter-spacing:-.01em; position:relative; z-index:1; }
.hero .h2{ font-size:12.5px; opacity:.92; margin-top:3px; position:relative; z-index:1; font-weight:600; }
.hero .h-chips{ display:flex; gap:6px; margin-top:12px; flex-wrap:wrap; position:relative; z-index:1; }
.hero .h-chip{ font-size:11px; font-weight:800; padding:4px 11px; border-radius:999px;
  background:rgba(255,255,255,.18); border:1px solid rgba(255,255,255,.25); }
.hero .h-chip b{ opacity:.95; }

/* ============================== cards / stats ============================== */
.section-title{ font-size:12px; font-weight:800; color:var(--ink-2); text-transform:uppercase;
  letter-spacing:.09em; margin:6px 2px 2px; }
.stat-grid{ display:grid; grid-template-columns:repeat(2,1fr); gap:12px; }
.stat{ background:linear-gradient(180deg,#fff,#fbfdff); border:1px solid var(--line);
  border-radius:var(--r-lg); padding:15px 16px; box-shadow:var(--shadow-sm);
  position:relative; overflow:hidden; }
.stat::before{ content:""; position:absolute; left:14px; top:14px; width:34px; height:34px;
  border-radius:11px; background:var(--blue-soft); transform:none; }
.stat .t{ font-size:11px; font-weight:800; color:var(--ink-3); margin-top:40px;
  text-transform:uppercase; letter-spacing:.06em; }
.stat .k{ font-size:24px; font-weight:800; letter-spacing:-.02em; color:var(--ink);
  margin-top:1px; position:relative; z-index:1; }
.stat::after{ content:""; display:none; }
.card{ background:linear-gradient(180deg,#fff,#fbfdff); border:1px solid var(--line);
  border-radius:var(--r-lg); box-shadow:var(--shadow-sm); padding:16px; }
.card-title{ font-weight:800; font-size:15px; display:flex; align-items:center; gap:8px; }
.card-sub{ font-size:12.5px; color:var(--ink-2); margin-top:3px; font-weight:500; }
.btn-row{ display:flex; gap:10px; flex-wrap:wrap; margin-top:12px; }
.btn-row .btn{ width:auto; }

/* ============================== rows ============================== */
.rows{ display:flex; flex-direction:column; gap:10px; }
.row{ background:linear-gradient(180deg,#fff,#fbfdff); border:1px solid var(--line);
  border-radius:var(--r-md); padding:12px 14px; display:flex; align-items:center; gap:12px;
  box-shadow:var(--shadow-sm); transition:transform .12s; }
.row:active{ transform:scale(.995); }
.row-main{ flex:1; min-width:0; }
.row-ico{ width:38px; height:38px; border-radius:12px; flex:none;
  background:linear-gradient(135deg,var(--blue-soft),var(--blue-100)); color:var(--blue-2);
  display:flex; align-items:center; justify-content:center; font-weight:800; font-size:14.5px; }
.row-title{ font-weight:800; font-size:14.5px; word-break:break-all; }
.row-sub{ font-size:12.5px; color:var(--ink-2); margin-top:2px; word-break:break-all; font-weight:500; }
.chip{ display:inline-flex; align-items:center; gap:5px; padding:4px 10px; border-radius:999px;
  font-size:11px; font-weight:800; letter-spacing:.02em; white-space:nowrap; }
.chip-blue{ color:var(--blue-2); background:var(--blue-soft); border:1px solid var(--blue-100); }
.chip-green{ color:var(--ok); background:var(--ok-soft); border:1px solid #c8ecdd; }
.chip-amber{ color:var(--warn); background:var(--warn-soft); border:1px solid #f9e2c4; }
.chip-red{ color:var(--bad); background:var(--bad-soft); border:1px solid #f9c9c9; }
.chip-slate{ color:var(--ink-2); background:#eef2f9; border:1px solid var(--line); }
.chip-blue-solid{ color:#fff; background:linear-gradient(135deg,var(--blue),var(--blue-2)); }
.row-actions{ display:flex; align-items:center; gap:6px; flex-wrap:wrap; justify-content:flex-end; }
.mini-btn{ padding:7px 12px; border-radius:10px; font-size:12px; font-weight:800;
  background:var(--blue-soft); color:var(--blue-2); transition:.15s; }
.mini-btn:active{ transform:scale(.94); }
.mini-btn.warn{ background:var(--warn-soft); color:var(--warn); }
.mini-btn.bad{ background:var(--bad-soft); color:var(--bad); }
.mini-btn.pk{ background:var(--ok-soft); color:var(--ok); }
.mono{ font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; font-size:12.5px; }
.code-box{ display:flex; align-items:center; gap:10px; background:var(--blue-soft);
  border:1.5px dashed var(--blue-200); border-radius:14px; padding:12px 14px; }
.code-box .val{ font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-weight:800; font-size:19px;
  letter-spacing:.14em; color:var(--blue-2); flex:1; word-break:break-all; }

/* tenant lock (register form) */
.tenant-lock{ background:linear-gradient(180deg,#fff,#fbfdff); border:1.5px dashed var(--blue-200);
  border-radius:16px; padding:14px; }
.tl-head{ display:flex; align-items:center; gap:11px; }
.tl-ico{ width:34px; height:34px; border-radius:11px; background:var(--blue-soft); color:var(--blue-2);
  display:flex; align-items:center; justify-content:center; flex:none; }
.tl-ico svg{ width:17px; height:17px; }
.tl-name{ font-weight:800; font-size:14.5px; }
.tl-sub{ font-size:11.5px; color:var(--ink-3); font-weight:700; }
.empty{ text-align:center; padding:36px 20px; color:var(--ink-3); }
.empty .big{ font-size:36px; margin-bottom:8px; color:var(--blue-200); font-weight:800; }
.empty p{ font-size:13.5px; max-width:340px; margin:0 auto; color:var(--ink-2); font-weight:500; }

/* ============================== modal / toast ============================== */
.modal-back{ position:fixed; inset:0; background:rgba(10,18,38,.45); backdrop-filter:blur(4px);
  z-index:60; display:flex; align-items:flex-end; justify-content:center; animation:fadeIn .15s ease; }
.modal-card{ width:100%; max-width:520px; border-radius:26px 26px 0 0; padding:20px 20px 24px;
  box-shadow:0 -14px 44px rgba(10,18,38,.25); animation:slideUp .22s cubic-bezier(.2,.9,.3,1.08);
  max-height:88vh; overflow-y:auto; background:#fff; }
.modal-card::before{ content:""; display:block; width:44px; height:5px; border-radius:99px;
  background:var(--blue-100); margin:0 auto 14px; }
@media (min-width:640px){ .modal-back{ align-items:center; padding:24px; } .modal-card{ border-radius:22px; } }
.modal-title{ font-size:17px; font-weight:800; display:flex; align-items:center; gap:10px; }
.modal-x{ margin-left:auto; }
.modal-body{ margin-top:14px; display:flex; flex-direction:column; gap:13px; }
.modal-foot{ display:flex; gap:10px; margin-top:18px; }
.grid2{ display:grid; grid-template-columns:1fr 1fr; gap:10px; }

#toastRoot{ position:fixed; left:0; right:0; bottom:96px; display:flex; flex-direction:column;
  align-items:center; gap:8px; z-index:80; pointer-events:none; padding-bottom:env(safe-area-inset-bottom); }
.toast{ background:#0f1a33; color:#fff; font-size:13.5px; font-weight:700; padding:11px 18px;
  border-radius:999px; box-shadow:0 12px 34px rgba(15,23,42,.4); animation:toastIn .2s ease;
  max-width:92vw; text-align:center; }
.toast.err{ background:linear-gradient(135deg,#7f1d1d,#991b1b); }
.toast.ok{ background:linear-gradient(135deg,#065f46,#059669); }

/* ============================== misc ============================== */
.ist{ font-size:11px; color:var(--ink-3); font-weight:700; }
.switch{ position:relative; width:44px; height:26px; border-radius:999px; background:#dbe3f2; transition:background .18s; }
.switch.on{ background:linear-gradient(135deg,#059669,#10b981); }
.switch .knob{ position:absolute; top:3px; left:3px; width:20px; height:20px; border-radius:999px; background:#fff;
  transition:left .18s; box-shadow:0 1px 5px rgba(15,23,42,.3); }
.switch.on .knob{ left:21px; }
.spin{ width:18px; height:18px; border:2.5px solid rgba(255,255,255,.4); border-top-color:#fff;
  border-radius:999px; animation:spin .7s linear infinite; display:inline-block; }
.skeleton{ height:64px; border-radius:var(--r-md);
  background:linear-gradient(90deg,#eef3fb 25%,#f6f9ff 40%,#eef3fb 60%);
  background-size:200% 100%; animation:shimmer 1.1s infinite; border:1px solid var(--line); }
.audit-row{ gap:10px; }
@keyframes spin{ to{ transform:rotate(360deg); } }
@keyframes shimmer{ 0%{background-position:200% 0;} 100%{background-position:-200% 0;} }
@keyframes fadeIn{ from{opacity:0;} to{opacity:1;} }
@keyframes slideUp{ from{ transform:translateY(30px); opacity:.35; } to{ transform:translateY(0); opacity:1; } }
@keyframes toastIn{ from{ transform:translateY(14px); opacity:0; } to{ transform:translateY(0); opacity:1; } }
@media (prefers-reduced-motion:reduce){ *{ animation:none !important; transition:none !important; } }
@media (min-width:720px){
  .content{ padding-top:20px; }
  .bottomnav{ bottom:18px; }
}
  .audit-row{padding:10px 12px}
  .audit-row .row-title{font-size:13px;font-weight:600}
  .audit-row .row-sub{font-size:11px;margin-top:1px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .audit-row .ist{font-size:10px}
  .audit-row .chip{font-size:9px;padding:2px 7px}
`;  // panel stylesheet (single template literal)

const PANEL_JS = `
(function () {
'use strict';

// ------------------------------------------------------------------ state --
var S = {
  user: null, tenant: null, defTenant: null,
  tab: 'home',
  apps: [], devices: [], audit: [],
  tenants: [], users: [], profApps: [], profDevices: [], overview: null
};
var LOADERS = {};   // per-tab fetch dedupe

// ---------------------------------------------------------------- helpers --
function $(sel) { return document.querySelector(sel); }
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function fmtIST(iso) {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short',
      hour: '2-digit', minute: '2-digit', hour12: true
    }).format(new Date(iso));
  } catch (e) { return String(iso || ''); }
}
async function api(path, opt) {
  opt = opt || {};
  var init = { method: opt.method || 'GET', credentials: 'same-origin' };
  if (opt.body !== undefined) {
    init.headers = { 'Content-Type': 'application/json' };
    init.body = JSON.stringify(opt.body);
  }
  var r = await fetch(path, init);
  var j = null;
  try { j = await r.json(); } catch (e) { j = null; }
  if (!r.ok || (j && j.success === false)) {
    throw (j && j.code) ? j : { code: 'HTTP_' + r.status, message: 'Request failed (' + r.status + ')' };
  }
  return j || {};
}
function toast(msg, type) {
  var root = $('#toastRoot');
  var el = document.createElement('div');
  el.className = 'toast' + (type ? ' ' + type : '');
  el.textContent = msg;
  root.appendChild(el);
  setTimeout(function () { el.remove(); }, 2600);
}
function openModal(innerHtml) {
  var root = $('#modalRoot');
  root.innerHTML = '<div class="modal-back"><div class="modal-card">' + innerHtml + '</div></div>';
}
function closeModal() { $('#modalRoot').innerHTML = ''; }
function modalHead(title) {
  return '<div class="modal-title"><span>' + esc(title) + '</span>' +
    '<button class="icon-btn modal-x" data-act="modal-x">&#10005;</button></div>';
}
function confirmModal(title, msg, confirmLabel, danger, onYes) {
  openModal(modalHead(title) + '<div class="modal-body"><p style="font-size:14px;color:var(--ink-2)">' + esc(msg) + '</p></div>' +
    '<div class="modal-foot"><button class="btn btn-outline" data-act="modal-x" style="flex:1">Cancel</button>' +
    '<button class="btn ' + (danger ? 'btn-danger' : 'btn-primary') + '" id="cfYes" style="flex:1">' + esc(confirmLabel) + '</button></div>');
  $('#cfYes').onclick = function () { closeModal(); onYes && onYes(); };
}
window.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });

function spinnerBtn(btn, busy, label) {
  if (busy) {
    btn.disabled = true; btn.dataset.prev = btn.innerHTML;
    btn.innerHTML = '<span class="spin"></span>';
  } else if (btn && btn.disabled) {
    btn.disabled = false; btn.innerHTML = btn.dataset.prev || label || btn.innerHTML;
  }
}

// ------------------------------------------------------------------- boot --
async function boot() {
  try {
    var me = await api('/api/v1/me');
    S.user = me.user; S.tenant = me.tenant;
    renderShell();
    setTab(S.user.role === 'professor' ? 'overview' : 'home');
  } catch (e) {
    renderAuth();
  }
}

// ------------------------------------------------------------ auth screen --
function renderAuth(mode) {
  document.getElementById('appRoot').innerHTML =
    '<div class="auth-wrap">' +
      '<div class="brand-lock"><div class="logo-badge">YV</div>' +
        '<div><div class="brand-name">YUVI crack Panel</div>' +
        '<div class="brand-sub">device sync and hooks</div></div></div>' +
      '<div class="auth-card">' +
        '<div class="auth-tabs">' +
          '<button class="auth-tab' + (mode !== 'register' ? ' active' : '') + '" data-act="auth-tab" data-tab="login">Sign in</button>' +
          '<button class="auth-tab' + (mode === 'register' ? ' active' : '') + '" data-act="auth-tab" data-tab="register">Create account</button>' +
        '</div>' +
        '<div class="auth-body">' + (mode === 'register' ? regFormHtml() : loginFormHtml()) + '</div>' +
      '</div>' +
      '<p class="hint" style="margin-top:14px;max-width:420px;text-align:center">' +
        'Universal lib .so hook setup ke liye device UUID (Download/serial.txt) panel ke Devices tab se sync karein.</p>' +
    '</div>';
  bindAuth(mode === 'register');
}

function loginFormHtml() {
  return '<div class="form-col" id="authForm">' +
      '<div class="form-err" id="authErr"></div>' +
      '<div class="field"><label>Username</label><input id="lUser" autocapitalize="none" autocomplete="username" placeholder="username" /></div>' +
      '<div class="field"><label>Password</label><input id="lPass" type="password" autocomplete="current-password" placeholder="password" /></div>' +
      '<button class="btn btn-primary" id="authGo">Sign in</button>' +
    '</div>';
}
function regFormHtml() {
  return '<div class="form-col" id="authForm">' +
      '<div class="form-err" id="authErr"></div>' +
      '<div class="field"><label>Username</label><input id="rUser" autocapitalize="none" placeholder="e.g. karan_dev" /></div>' +
      '<div class="field"><label>Password</label><input id="rPass" type="password" placeholder="min 8 characters" /></div>' +
      '<div class="field"><label>Confirm password</label><input id="rPass2" type="password" placeholder="same password" /></div>' +
      '<div id="tenantBoxT"></div>' +
      '<button class="btn btn-primary" id="authGo">Create account</button>' +
    '</div>';
}
function renderTenantBox() {
  var host = $('#tenantBoxT');
  if (!host) return;
  if (S.defTenant) {
    host.innerHTML =
      '<div class="field"><label>Tenant &#183; referral</label></div>' +
      '<div class="tenant-lock">' +
        '<div class="tl-head">' +
          '<div class="tl-ico">' + ICO_LOCK + '</div>' +
          '<div style="flex:1;min-width:0">' +
            '<div class="tl-name">' + esc(S.defTenant.name) + '</div>' +
            '<div class="tl-sub">default tenant &#183; code auto-set</div>' +
          '</div>' +
          chip('locked', 'chip-blue') +
        '</div>' +
        '<div class="code-box" style="margin-top:11px">' +
          '<span class="val">' + esc(S.defTenant.code) + '</span>' +
          '<span class="ist">auto</span>' +
        '</div>' +
      '</div>';
  } else {
    host.innerHTML =
      '<div class="field"><label>Tenant code</label>' +
        '<input id="rCode" placeholder="XXXXXXXX" autocapitalize="characters" />' +
        '<span class="hint" id="rCodeHint">Tenant code Professor deta hai.</span>' +
      '</div>';
  }
}
function bindAuth(isReg) {
  if (isReg) {
    // default tenant -> locked display box (edit disabled); fallback: manual input
    renderTenantBox();
    (async function () {
      try {
        var d = await api('/api/v1/auth/default-tenant');
        S.defTenant = d;
        renderTenantBox();
      } catch (e) { /* manual code entry rahega */ }
    })();
  }
  var btn = $('#authGo');
  btn.onclick = async function () {
    var err = $('#authErr');
    err.classList.remove('show');
    spinnerBtn(btn, true);
    try {
      if (isReg) {
        await api('/api/v1/auth/register', {
          method: 'POST',
          body: { username: $('#rUser').value, password: $('#rPass').value, tenant_code: S.defTenant ? S.defTenant.code : ($('#rCode') ? $('#rCode').value : '') }
        });
        toast('Account created', 'ok');
      } else {
        await api('/api/v1/auth/login', {
          method: 'POST',
          body: { username: $('#lUser').value, password: $('#lPass').value }
        });
        toast('Welcome back', 'ok');
      }
      await boot();
    } catch (j) {
      err.textContent = j.message || j.code || 'Request failed';
      err.classList.add('show');
    } finally { spinnerBtn(btn, false); }
  };
}

// ------------------------------------------------------------- app shell --

var NAV_ICONS = {
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V21h5v-6h4v6h5V9.5"/></svg>',
  apps: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/></svg>',
  devices: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><line x1="10.5" y1="18" x2="13.5" y2="18"/></svg>',
  settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="17" x2="20" y2="17"/><circle cx="9" cy="7" r="2.6" fill="var(--blue-soft)"/><circle cx="15" cy="17" r="2.6" fill="var(--blue-soft)"/></svg>',
  overview: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19h16"/><path d="M7 16v-6"/><path d="M12 16V5"/><path d="M17 16v-9"/></svg>',
  tenants: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13.5l9 5 9-5"/><path d="M3 17.5l9 5 9-5" opacity=".55"/></svg>',
  users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.4"/><path d="M2.5 20c.8-3.4 3.4-5.4 6.5-5.4s5.7 2 6.5 5.4"/><circle cx="17" cy="9" r="2.4"/><path d="M15.5 19.5c.6-2.4 2-3.9 4.5-3.9 1.1 0 2.1.3 3 1"/></svg>'
};
var ICO_LOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="10.5" width="15" height="10" rx="3"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg>';
var USER_TABS = [
  { id: 'home', label: 'Home', icon: NAV_ICONS.home },
  { id: 'apps', label: 'Apps', icon: NAV_ICONS.apps },
  { id: 'devices', label: 'Devices', icon: NAV_ICONS.devices },
  { id: 'settings', label: 'More', icon: NAV_ICONS.settings }
];
var PROF_TABS = [
  { id: 'overview', label: 'Home', icon: NAV_ICONS.overview },
  { id: 'tenants', label: 'Tenants', icon: NAV_ICONS.tenants },
  { id: 'users', label: 'Users', icon: NAV_ICONS.users },
  { id: 'apps', label: 'Apps', icon: NAV_ICONS.apps },
  { id: 'devices', label: 'Devices', icon: NAV_ICONS.devices },
  { id: 'settings', label: 'More', icon: NAV_ICONS.settings }
];

function tabsFor() {
  return S.user.role === 'professor' ? PROF_TABS : USER_TABS;
}
function renderShell() {
  var isProf = S.user.role === 'professor';
  var roleChip = isProf ? '<span class="topbar-role">Professor</span>'
    : '<span class="topbar-role">' + esc(S.tenant ? S.tenant.name : 'Tenant') + '</span>';
  var tabs = tabsFor();
  var nav = '<nav class="bottomnav" id="navBar">' + tabs.map(function (t) {
    return '<button class="navitem" data-act="tab" data-tab="' + t.id + '">' + t.icon +
      '<span>' + t.label + '</span></button>';
  }).join('') + '</nav>';
  document.getElementById('appRoot').innerHTML =
    '<div class="shell">' +
      '<header class="topbar">' +
        '<div class="topbar-in">' +
          '<div class="logo-badge">YV</div>' +
          '<div><div class="topbar-title">YUVI crack Panel</div>' +
          '<div class="topbar-sub">device sync &amp; hooks</div></div>' +
          '<div class="topbar-spacer"></div>' +
          roleChip +
          '<button class="icon-btn" data-act="logout" title="Logout">&#8618;</button>' +
        '</div>' +
      '</header>' +
      '<div class="content" id="viewRoot"></div>' +
      nav +
    '</div>';
}

// ------------------------------------------------------------- tab router --
function viewRoot(html) {
  document.getElementById('viewRoot').innerHTML = html;
}
function skeletonBlock(n) { var s = '<div class="rows">'; for (var i = 0; i < (n || 3); ++i) s += '<div class="skeleton"></div>'; return s + '</div>'; }

function setTab(t) {
  S.tab = t;
  var items = document.querySelectorAll('.navitem, .tab-pill');
  items.forEach(function (p) { p.classList.toggle('active', p.getAttribute('data-tab') === t); });
  renderTab();
}
function renderTab() {
  try {
    if (S.tab === 'home') return loadHome();
    if (S.tab === 'apps') return loadMyApps();
    if (S.tab === 'devices') return loadMyDevices();
    if (S.tab === 'settings') return renderSettings();
    if (S.tab === 'overview') return loadOverview();
    if (S.tab === 'tenants') return loadTenants();
    if (S.tab === 'users') return loadUsers();
  } catch (e) { toast('Render error', 'err'); }
}

// ---------------------------------------------------------- user screens --
function statHtml(k, t) {
  return '<div class="stat"><div class="k">' + esc(k) + '</div><div class="t">' + esc(t) + '</div></div>';
}
function chip(text, cls) { return '<span class="chip ' + cls + '">' + esc(text) + '</span>'; }
function emptyHtml(big, msg) {
  return '<div class="empty"><div class="big">' + big + '</div><p>' + esc(msg) + '</p></div>';
}
function auditRowHtml(a) {
  return '<div class="row audit-row"><div class="row-main">' +
    '<div class="row-title">' + esc(a.event_type.replace(/_/g, ' ')) + '</div>' +
    '<div class="row-sub">' + esc(a.detail || '') + '</div></div>' +
    '<div style="text-align:right"><div class="ist">' + esc(fmtIST(a.created_at)) + '</div>' +
    chip(a.event_status, a.event_status === 'success' ? 'chip-green' : (a.event_status === 'failure' || a.event_status === 'blocked' ? 'chip-red' : 'chip-slate')) +
    '</div></div>';
}

async function loadHome(force) {
  if (!S.apps.length || force) {
    try { var a = await api('/api/v1/apps'); S.apps = a.items; } catch (j) { return toast(j.message || 'Load failed', 'err'); }
  }
  if (!S.devices.length || force) {
    try { var d = await api('/api/v1/devices'); S.devices = d.items; } catch (j) { return toast(j.message || 'Load failed', 'err'); }
  }
  var actN = S.devices.filter(function (d) { return d.status === 'active'; }).length;
  try { var au = await api('/api/v1/audit/mine'); S.audit = au.items.slice(0, 4); } catch (e) { S.audit = []; }
  var quick =
    '<div class="card"><div class="card-title">Quick actions</div>' +
      '<div class="btn-row">' +
        '<button class="btn btn-primary btn-sm" data-act="app-add">+ Add app</button>' +
        '<button class="btn btn-ghost btn-sm" data-act="dev-add">+ Sync device</button>' +
        '<button class="btn btn-outline btn-sm" data-act="refresh-home">Refresh</button>' +
      '</div></div>';
  var stats = '<div class="stat-grid">' +
    statHtml(S.apps.length, 'Apps') +
    statHtml(S.devices.length, 'Devices') +
    statHtml(actN, 'Active devices') +
    statHtml(S.tenant ? S.tenant.name : '-', 'Tenant') + '</div>';
  var recent = '<div><div class="section-title">Recent activity</div><div class="rows">' +
    (S.audit.length ? S.audit.map(auditRowHtml).join('') : emptyHtml('&#128202;', 'No activity yet.')) + '</div></div>';
  var h = new Date().getHours();
  var hi = h < 12 ? 'Good morning' : (h < 17 ? 'Good afternoon' : 'Good evening');
  var hero = '<div class="hero">' +
    '<div class="h1">' + hi + ', ' + esc(S.user.username) + '</div>' +
    '<div class="h2">' + (S.tenant ? esc(S.tenant.name) + ' tenant &#183; ' : '') + 'hooks live via CRACK sync</div>' +
    '<div class="h-chips"><span class="h-chip"><b>' + S.apps.length + '</b> apps</span>' +
    '<span class="h-chip"><b>' + S.devices.length + '</b> devices</span>' +
    '<span class="h-chip"><b>' + actN + '</b> active</span></div></div>';
  viewRoot(hero + stats + quick + recent);
}

async function loadMyApps(force) {
  if (!S.apps.length || force) {
    viewRoot(skeletonBlock());
    try { var j = await api('/api/v1/apps'); S.apps = j.items; } catch (j) { return toast(j.message || 'Load failed', 'err'); }
  }
  var addCard =
    '<div class="card"><div class="card-title">Your apps <span style="flex:1"></span>' +
    '<button class="btn btn-primary btn-sm" data-act="app-add">+ Add app</button></div>' +
    '<div class="card-sub">Pkg name match hone par .so ko yahe se replace_url aur lib_name milta hai.</div></div>';
  var rows = '<div class="rows">' +
    (S.apps.length ? S.apps.map(function (a) {
      var initial = String(a.pkg_name || '?').replace(/[^a-z0-9]/gi, '').slice(0, 2).toUpperCase() || '&#60;/&#62;';
      return '<div class="row"><div class="row-ico">' + esc(initial) + '</div><div class="row-main">' +
        '<div class="row-title">' + esc(a.name ? a.name : a.pkg_name) + '</div>' +
        '<div class="row-sub mono">' + esc(a.replace_url) + '</div>' +
        '<div style="margin-top:4px">' + chip('code: ' + (a.app_code || '--------'), 'chip-blue') +
        (a.lib_name ? ' ' + chip('lib: ' + a.lib_name, 'chip-blue') : '') + '</div>' +
        '</div>' +
        '<div class="row-actions">' +
        (a.is_enabled ? chip('on', 'chip-green') : chip('off', 'chip-slate')) +
        '<button class="mini-btn" data-act="app-toggle" data-id="' + esc(a.id) + '">' + (a.is_enabled ? 'Off' : 'On') + '</button>' +
        '<button class="mini-btn" data-act="app-edit" data-id="' + esc(a.id) + '">Edit</button>' +
        '<button class="mini-btn bad" data-act="app-del" data-id="' + esc(a.id) + '">Del</button>' +
        '</div></div>';
    }).join('') : emptyHtml('&#128230;', 'Koi app nahi. Apna pehla app add karein — pkg name, replace URL aur (optional) lib name.')) +
    '</div>';
  viewRoot(addCard + rows);
}

async function loadMyDevices(force) {
  if (!S.devices.length || force) {
    viewRoot(skeletonBlock());
    try { var j = await api('/api/v1/devices'); S.devices = j.items; } catch (j) { return toast(j.message || 'Load failed', 'err'); }
  }
  var addCard =
    '<div class="card"><div class="card-title">Device sync <span style="flex:1"></span>' +
    '<button class="btn btn-primary btn-sm" data-act="dev-add">+ Add device</button></div>' +
    '<div class="card-sub">APK me .so run hone ke baad Download folder me serial.txt banta hai — isi ka UUID paste karein.</div></div>';
  var rows = '<div class="rows">' +
    (S.devices.length ? S.devices.map(function (d) {
      var stCls = d.status === 'active' ? 'chip-green' : 'chip-amber';
      var stTxt = d.status === 'active' ? 'active' : 'pending';
      return '<div class="row"><div class="row-ico">' + NAV_ICONS.devices + '</div><div class="row-main">' +
        '<div class="row-title mono">' + esc(d.installation_id) + '</div>' +
        '<div class="row-sub">last pkg: ' + esc(d.last_pkg || '-') + ' &#183; added ' + esc(fmtIST(d.created_at)) + '</div></div>' +
        '<div class="row-actions">' + chip(stTxt, stCls) +
        '<button class="mini-btn" data-act="copy-text" data-text="' + esc(d.installation_id) + '">Copy</button>' +
        '<button class="mini-btn bad" data-act="dev-del" data-id="' + esc(d.id) + '">Del</button>' +
        '</div></div>';
    }).join('') : emptyHtml('&#128241;', 'Koi device nahi. .so wala APK chalais, fir UUID yahan sync karein.')) + '</div>';
  viewRoot(addCard + rows);
}

function renderSettings() {
  var tenantCard = S.tenant ?
    '<div class="card"><div class="card-title">Tenant</div><div class="card-sub">' + esc(S.tenant.name) + '</div>' +
    '<div class="code-box" style="margin-top:12px"><span class="val" data-act="copy-text" data-text="' + esc(S.tenant.code) + '">' + esc(S.tenant.code) + '</span>' +
    '<button class="mini-btn" data-act="copy-text" data-text="' + esc(S.tenant.code) + '">Copy</button></div>' +
    '<div class="hint" style="margin-top:8px">Tenant code sirf read-only — registrations Professor ke generate kiye code par hoti hain.</div></div>' : '';
  var account =
    '<div class="card"><div class="card-title">Account</div><div class="card-sub">' +
    esc(S.user.username) + ' &#183; ' + esc(S.user.role) + ' &#183; joined ' + esc(fmtIST(S.user.created_at)) + '</div></div>';
  var pwCard =
    '<div class="card"><div class="card-title">Change password</div>' +
    '<div class="form-err" id="pwErr" style="margin-top:10px"></div>' +
    '<div class="form-col" style="margin-top:12px">' +
    '<div class="field"><label>Current password</label><input id="pwOld" type="password"/></div>' +
    '<div class="field"><label>New password</label><input id="pwNew" type="password"/></div>' +
    '<div class="field"><label>Confirm new password</label><input id="pwNew2" type="password"/></div>' +
    '<button class="btn btn-primary" id="pwBtn">Update password</button>' +
    '</div></div>';
  var logoutCard =
    '<div class="card"><button class="btn btn-danger" data-act="logout-yes">Log out</button></div>';
  viewRoot(tenantCard + account + pwCard + logoutCard);
  bindSettings();
}
function bindSettings() {
  var btn = $('#pwBtn');
  if (!btn) return;
  btn.onclick = async function () {
    var err = $('#pwErr');
    err.classList.remove('show');
    if ($('#pwNew').value !== $('#pwNew2').value) {
      err.textContent = 'New passwords do not match.'; err.classList.add('show'); return;
    }
    spinnerBtn(btn, true);
    try {
      await api('/api/v1/settings/password', {
        method: 'POST',
        body: { old_password: $('#pwOld').value, new_password: $('#pwNew').value }
      });
      toast('Password updated', 'ok');
      $('#pwOld').value = ''; $('#pwNew').value = ''; $('#pwNew2').value = '';
    } catch (j) {
      err.textContent = j.message || j.code || 'Failed'; err.classList.add('show');
    } finally { spinnerBtn(btn, false); }
  };
}

// -------------------------------------------------------- professor tabs --
async function loadOverview() {
  viewRoot(skeletonBlock(4));
  try {
    var j = await api('/api/v1/prof/overview');
    S.overview = j;
    var c = j.counts || {};
    var stats = '<div class="stat-grid">' +
      statHtml(c.tenants, 'Tenants') + statHtml(c.users, 'Users') +
      statHtml(c.apps, 'Apps') + statHtml(c.devices, 'Devices') + '</div>';
    var quick = '<div class="card"><div class="card-title">Quick actions</div><div class="btn-row">' +
      '<button class="btn btn-primary btn-sm" data-act="tab" data-tab="tenants">Manage tenants</button>' +
      '<button class="btn btn-ghost btn-sm" data-act="tab" data-tab="users">All users</button>' +
      '</div></div>';
    var rec = '<div><div class="section-title">Platform audit</div><div class="rows">' +
      ((j.recent_audit || []).map(auditRowHtml).join('') || emptyHtml('&#128220;', 'No audit events yet.')) + '</div></div>';
    var hero = '<div class="hero">' +
      '<div class="h1">Professor control center</div>' +
      '<div class="h2">' + esc(S.user.username) + ' &#183; tenants, users aur hooks ek jagah</div>' +
      '<div class="h-chips"><span class="h-chip"><b>' + (c.tenants || 0) + '</b> tenants</span>' +
      '<span class="h-chip"><b>' + (c.users || 0) + '</b> users</span>' +
      '<span class="h-chip"><b>' + (c.devices || 0) + '</b> devices</span></div></div>';
    viewRoot(hero + stats + quick + rec);
  } catch (j) { toast(j.message || 'Load failed', 'err'); }
}

async function loadTenants(force) {
  if (!S.tenants.length || force) {
    viewRoot(skeletonBlock(3));
    try { var j = await api('/api/v1/prof/tenants'); S.tenants = j.items; } catch (j) { return toast(j.message || 'Load failed', 'err'); }
  }
  var create =
    '<div class="card"><div class="card-title">New tenant</div>' +
    '<div class="form-col" style="margin-top:12px">' +
    '<div class="field"><label>Tenant name</label><input id="tenName" placeholder="e.g. Bhopal Squad"/></div>' +
    '<div class="field"><label>Account limit</label><input id="tenLimit" type="number" value="25" min="1" max="1000"/></div>' +
    '<button class="btn btn-primary" id="tenCreateBtn">Create tenant + generate code</button>' +
    '</div></div>';
  var list = '<div class="rows">' +
    (S.tenants.length ? S.tenants.map(function (t) {
      var sys = t.name === 'Professor (system)';
      return '<div class="row" style="align-items:flex-start">' +
        '<div class="row-main">' +
        '<div class="row-title">' + esc(t.name) + (sys ? ' ' + chip('system', 'chip-blue') : '') + '</div>' +
        '<div class="row-sub">' + esc(t.users_count) + ' users &#183; ' + esc(t.apps_count) + ' apps &#183; ' + esc(t.devices_count) + ' devices &#183; limit ' + esc(t.register_limit) + '</div>' +
        '<div class="code-box" style="margin-top:10px">' +
        '<span class="val" data-act="copy-text" data-text="' + esc(t.code) + '">' + esc(t.code) + '</span>' +
        '<button class="mini-btn" data-act="copy-text" data-text="' + esc(t.code) + '">Copy</button></div>' +
        '<div style="margin-top:10px">' + (t.read_only ? chip('read-only', 'chip-amber') : chip('registrations open', 'chip-green')) + (t.is_default ? ' ' + chip('&#9733; default', 'chip-blue') : '') + '</div>' +
        '</div>' +
        '<div class="row-actions" style="flex-direction:column;align-items:flex-end;gap:6px">' +
        (t.is_default
          ? '<button class="mini-btn bad" data-act="ten-default" data-id="' + esc(t.id) + '">remove default</button>'
          : '<button class="mini-btn warn" data-act="ten-default" data-id="' + esc(t.id) + '">set default</button>') +
        (!t.read_only ? '<button class="mini-btn warn" data-act="ten-ro" data-id="' + esc(t.id) + '">set read-only</button>' :
          '<button class="mini-btn" data-act="ten-ro" data-id="' + esc(t.id) + '">reopen</button>') +
        '<button class="mini-btn" data-act="ten-details" data-id="' + esc(t.id) + '">Details</button>' +
        (sys ? '' :
          '<button class="mini-btn" data-act="ten-edit" data-id="' + esc(t.id) + '">Edit</button>' +
          '<button class="mini-btn bad" data-act="ten-del" data-id="' + esc(t.id) + '">Del</button>') +
        '</div></div>';
    }).join('') : emptyHtml('&#127345;', 'Koi tenant nahi. Pehla tenant create karein.')) + '</div>';
  viewRoot(create + list);
  bindTenantCreate();
}
function bindTenantCreate() {
  var btn = $('#tenCreateBtn');
  if (!btn) return;
  btn.onclick = async function () {
    spinnerBtn(btn, true);
    try {
      var j = await api('/api/v1/prof/tenants', {
        method: 'POST',
        body: { name: $('#tenName').value, register_limit: parseInt($('#tenLimit').value, 10) }
      });
      toast('Tenant created', 'ok');
      openModal(modalHead('Tenant ready') +
        '<div class="modal-body">' +
        '<p style="font-size:14px">Yaha code users ko share karein (sirf read-only):</p>' +
        '<div class="code-box"><span class="val" data-act="copy-text" data-text="' + esc(j.code) + '">' + esc(j.code) + '</span>' +
        '<button class="mini-btn" data-act="copy-text" data-text="' + esc(j.code) + '">Copy</button></div>' +
        '</div>');
      await loadTenants(true);
    } catch (j2) { toast(j2.message || 'Create failed', 'err'); }
    finally { spinnerBtn(btn, false); }
  };
}

async function loadUsers() {
  viewRoot(skeletonBlock(3));
  try {
    var j = await api('/api/v1/prof/users');
    var rows = '<div class="card"><div class="card-title">All users <span style="flex:1"></span>' +
      '<button class="mini-btn ' + (j.lib_off ? 'pk' : 'bad') + '" data-act="lib-off">' + (j.lib_off ? 'Server ON' : 'Server OFF') + '</button>' +
      '<span style="width:8px"></span>' + chip(j.items.length + ' total', 'chip-blue-solid') + '</div></div>' +
      (j.lib_off ? '<div class="card" style="border-color:var(--bad-soft)">' + chip('&#9888; SERVER OFF hai &#8212; sab users ke libs band', 'chip-red') + '</div>' : '') +
      '<div class="rows">' + (j.items.length ? j.items.map(function (u) {
        var off = u.is_enabled === 0;
        return '<div class="row"><div class="row-main">' +
          '<div class="row-title">' + esc(u.username) + (u.role === 'professor' ? ' ' + chip('professor', 'chip-blue-solid') : '') + (off ? ' ' + chip('OFF', 'chip-red') : '') + '</div>' +
          '<div class="row-sub">' + esc(u.tenant_name || 'no tenant') + (u.tenant_code ? ' (' + esc(u.tenant_code) + ')' : '') + '</div>' +
          '<div class="row-sub ist">joined ' + esc(fmtIST(u.created_at)) + '</div></div>' +
          '<div class="row-actions">' + chip(u.apps_count + ' apps', 'chip-slate') + chip(u.devices_count + ' dev', 'chip-slate') +
          (u.role === 'professor' ? '' :
            '<button class="mini-btn ' + (off ? 'pk' : 'bad') + '" data-act="user-off" data-id="' + esc(u.id) + '" data-name="' + esc(u.username) + '">' + (off ? 'ON' : 'OFF') + '</button>' +
            '<button class="mini-btn" data-act="user-resetpw" data-id="' + esc(u.id) + '" data-username="' + esc(u.username) + '">Reset</button>' +
            '<button class="mini-btn bad" data-act="user-del" data-id="' + esc(u.id) + '">Del</button>') +
          '</div></div>';
      }).join('') : emptyHtml('&#128100;', 'No users yet.')) + '</div>';
    viewRoot(rows);
  } catch (j) { toast(j.message || 'Load failed', 'err'); }
}

// ------------------------------------------------------------------ modals --
function appModal(editId) {
  var a = null;
  if (editId) {
    for (var i = 0; i < S.apps.length; ++i) if (S.apps[i].id === editId) a = S.apps[i];
  }
  openModal(modalHead(a ? 'Edit app' : 'Add app') +
    '<div class="modal-body">' +
    '<div class="form-err" id="appErr"></div>' +
    '<div class="field"><label>Package name (pkg)</label><input id="apPkg" value="' + esc(a ? a.pkg_name : '') + '" autocapitalize="none" placeholder="com.example.game"/></div>' +
    '<div class="field"><label>App name (optional — display only)</label><input id="apName" value="' + esc(a ? (a.name || '') : '') + '" autocapitalize="none" placeholder="e.g. Luli Loader Pro"/></div>' +
    '<div class="field"><label>Replace URL (server will give the .so this URL)</label><input id="apUrl" value="' + esc(a ? a.replace_url : '') + '" autocapitalize="none" placeholder="https://yourserver.com/endpoint"/></div>' +
    '<div class="field"><label>Lib name (optional — required for curl hook targeting)</label><input id="apLib" value="' + esc(a ? a.lib_name : '') + '" autocapitalize="none" placeholder="e.g. libnative.so (blank = default)"/></div>' +
    '<div class="field"><label>App code (6 chars — ' + (a ? 'editable' : 'blank = auto-generate') + ', customers put it in arc_config.json)</label><input id="apCode" value="' + esc(a ? (a.app_code || '') : '') + '" autocapitalize="none" placeholder="e.g. k7vw29"/></div>' +
    '<label style="display:flex;align-items:center;gap:10px;font-size:14px;font-weight:600"><input type="checkbox" id="apOn"' + (a && a.is_enabled ? ' checked' : '') + '/> Enabled</label>' +
    '</div>' +
    '<div class="modal-foot"><button class="btn btn-outline" data-act="modal-x" style="flex:1">Cancel</button>' +
    '<button class="btn btn-primary" id="apSave" style="flex:1">' + (a ? 'Save changes' : 'Add app') + '</button></div>');
  $('#apSave').onclick = async function () {
    var btn = $('#apSave');
    var err = $('#appErr');
    err.classList.remove('show');
    spinnerBtn(btn, true);
    var body = {
      pkg_name: $('#apPkg').value,
      name: $('#apName') ? $('#apName').value : undefined,
      replace_url: $('#apUrl').value,
      lib_name: $('#apLib').value,
      app_code: $('#apCode') ? $('#apCode').value : undefined,
      is_enabled: $('#apOn').checked
    };
    try {
      if (editId) {
        await api('/api/v1/apps/' + encodeURIComponent(editId), { method: 'PATCH', body: body });
        toast('App updated', 'ok');
      } else {
        await api('/api/v1/apps', { method: 'POST', body: body });
        toast('App added', 'ok');
      }
      closeModal();
      await loadMyApps(true);
      if (S.tab === 'home') await loadHome(true);
    } catch (j) {
      err.textContent = j.message || j.code || 'Failed'; err.classList.add('show');
    } finally { spinnerBtn(btn, false); }
  };
}

function deviceModal() {
  openModal(modalHead('Sync device') +
    '<div class="modal-body">' +
    '<p class="hint">UUID Download folder ke serial.txt me hota hai (installation_id=... line). Ek ya zyada lines paste kar sakte hain — har line pe ek UUID. Device UUID fixed hota hai (first run). Same UUID dobara sync karoge to appendOnly triplet nahi banega, ownership tumari nahi rehti — ownership latest sync walte hai.</p>' +
    '<div class="form-err" id="devErr"></div>' +
    '<div class="field"><label>Device UUID(s)</label>' +
    '<textarea id="devUuids" rows="4" style="width:100%;padding:12px 14px;border:1.5px solid var(--line);border-radius:12px;font-family:ui-monospace,monospace;font-size:14px;background:#fbfdff;outline:none" placeholder="installation_id=0123456789abcdef0123456789abcdef"></textarea></div>' +
    '</div>' +
    '<div class="modal-foot"><button class="btn btn-outline" data-act="modal-x" style="flex:1">Cancel</button>' +
    '<button class="btn btn-primary" id="devSave" style="flex:1">Sync</button></div>');
  $('#devSave').onclick = async function () {
    var btn = $('#devSave');
    var err = $('#devErr');
    err.classList.remove('show');
    spinnerBtn(btn, true);
    var lines = $('#devUuids').value.split(/[\\n,]+/).map(function (s) { return s.replace(/installation_id[=:\\s]+/i, '').trim(); }).filter(Boolean);
    var done = 0, bad = [];
    for (var i = 0; i < lines.length && i < 100; ++i) {
      try { await api('/api/v1/devices', { method: 'POST', body: { installation_id: lines[i] } }); ++done; }
      catch (j) { bad.push(lines[i].slice(0, 12)); }
    }
    spinnerBtn(btn, false);
    if (done) { closeModal(); toast(done + ' device synced', 'ok'); await loadMyDevices(true); await loadMyApps(true); if (S.tab === 'home') await loadHome(true); }
    else { err.textContent = 'No device synced. ' + (bad.length ? 'Bad: ' + bad.join(', ') : 'Paste at least one UUID.'); err.classList.add('show'); }
  };
}

function tenantEditModal(id) {
  var t = null;
  for (var i = 0; i < S.tenants.length; ++i) if (S.tenants[i].id === id) t = S.tenants[i];
  if (!t) return;
  openModal(modalHead('Edit tenant') +
    '<div class="modal-body">' +
    '<div class="form-err" id="teErr"></div>' +
    '<div class="field"><label>Name</label><input id="teName" value="' + esc(t.name) + '"/></div>' +
    '<div class="field"><label>Account limit</label><input id="teLimit" type="number" value="' + esc(t.register_limit) + '" min="1" max="1000"/></div>' +
    '</div>' +
    '<div class="modal-foot"><button class="btn btn-outline" data-act="modal-x" style="flex:1">Cancel</button>' +
    '<button class="btn btn-primary" id="teSave" style="flex:1">Save</button></div>');
  $('#teSave').onclick = async function () {
    var btn = $('#teSave'), err = $('#teErr');
    err.classList.remove('show');
    spinnerBtn(btn, true);
    try {
      await api('/api/v1/prof/tenants/' + encodeURIComponent(id), {
        method: 'PATCH',
        body: { name: $('#teName').value, register_limit: parseInt($('#teLimit').value, 10) }
      });
      closeModal(); toast('Tenant updated', 'ok'); await loadTenants(true);
    } catch (j) { err.textContent = j.message || j.code || 'Failed'; err.classList.add('show'); }
    finally { spinnerBtn(btn, false); }
  };
}

async function tenantDetailsModal(id) {
  openModal(modalHead('Tenant details') + '<div class="modal-body" id="tdBody">' + skeletonBlock(3) + '</div>');
  var body = $('#tdBody');
  try {
    var j = await api('/api/v1/prof/tenants/' + encodeURIComponent(id) + '/details');
    body.innerHTML =
      '<p class="hint">Code: <span class="mono">' + esc(j.tenant.code) + '</span> &#183; limit ' + esc(j.tenant.register_limit) +
      ' &#183; ' + (j.tenant.read_only ? 'read-only' : 'open') + '</p>' +
      '<div class="section-title">Users (' + j.users.length + ')</div><div class="rows">' +
      (j.users.length ? j.users.map(function (u) {
        return '<div class="row"><div class="row-main"><div class="row-title">' + esc(u.username) + '</div>' +
          '<div class="row-sub">' + u.apps_count + ' apps &#183; ' + u.devices_count + ' devices</div></div></div>';
      }).join('') : emptyHtml('', 'No users registered yet.')) + '</div>' +
      '<div class="section-title">Apps (' + j.apps.length + ')</div><div class="rows">' +
      (j.apps.length ? j.apps.map(function (a) {
        return '<div class="row"><div class="row-main"><div class="row-title">' + esc(a.pkg_name) + '</div>' +
          '<div class="row-sub mono">' + esc(a.replace_url) + '</div></div>' + chip(a.is_enabled ? 'on' : 'off', a.is_enabled ? 'chip-green' : 'chip-slate') + '</div>';
      }).join('') : emptyHtml('', 'No apps in this tenant.')) + '</div>' +
      '<div class="section-title">Devices (' + j.devices.length + ')</div><div class="rows">' +
      (j.devices.length ? j.devices.map(function (d) {
        return '<div class="row"><div class="row-main"><div class="row-title mono">' + esc(d.installation_id) + '</div>' +
          '<div class="row-sub">last: ' + esc(d.last_pkg || '-') + '</div></div>' +
          chip(d.status, d.status === 'active' ? 'chip-green' : 'chip-amber') + '</div>';
      }).join('') : emptyHtml('', 'No devices in this tenant.')) + '</div>';
  } catch (j) { body.innerHTML = '<p class="hint">' + esc(j.message || 'Load failed') + '</p>'; }
}

function resetPwModal(id, username) {
  openModal(modalHead('Reset password') +
    '<div class="modal-body"><p class="hint">' + esc(username) + ' ke liye naya password set karein:</p>' +
    '<div class="form-err" id="rpErr"></div>' +
    '<div class="field"><label>New password</label><input id="rpNew" type="password" placeholder="min 8 chars"/></div>' +
    '</div>' +
    '<div class="modal-foot"><button class="btn btn-outline" data-act="modal-x" style="flex:1">Cancel</button>' +
    '<button class="btn btn-primary" id="rpSave" style="flex:1">Reset</button></div>');
  $('#rpSave').onclick = async function () {
    var btn = $('#rpSave'), err = $('#rpErr');
    err.classList.remove('show');
    spinnerBtn(btn, true);
    try {
      await api('/api/v1/prof/users/' + encodeURIComponent(id) + '/password', {
        method: 'PATCH', body: { new_password: $('#rpNew').value }
      });
      closeModal(); toast('Password reset', 'ok');
    } catch (j) { err.textContent = j.message || 'Failed'; err.classList.add('show'); }
    finally { spinnerBtn(btn, false); }
  };
}

// ---------------------------------------------------------------- actions --
async function doLogout() {
  confirmModal('Log out?', 'Session khatam ho jayega.', 'Log out', true, async function () {
    try { await api('/api/v1/auth/logout', { method: 'POST' }); } catch (e) { /* ok */ }
    S.user = null; S.tenant = null; S.apps = []; S.devices = [];
    renderAuth('login');
  });
}

document.addEventListener('click', function (e) {
  var el = e.target.closest('[data-act]');
  if (!el) return;
  var act = el.getAttribute('data-act');
  var id = el.getAttribute('data-id');
  switch (act) {
    case 'auth-tab': renderAuth(el.getAttribute('data-tab')); break;
    case 'tab': setTab(el.getAttribute('data-tab')); break;
    case 'modal-x': closeModal(); break;
    case 'logout': case 'logout-yes': doLogout(); break;
    case 'refresh-home': loadHome(true); break;
    case 'app-add': appModal(null); break;
    case 'app-edit': appModal(id); break;
    case 'app-del':
      confirmModal('Delete app?', 'Hook us pkg ke liye saaf band ho jayega.', 'Delete', true, async function () {
        try { await api('/api/v1/apps/' + encodeURIComponent(id), { method: 'DELETE' }); toast('App deleted', 'ok'); await loadMyApps(true); }
        catch (j) { toast(j.message || 'Failed', 'err'); }
      }); break;
    case 'app-toggle': (async function () {
      var a = null;
      for (var i = 0; i < S.apps.length; ++i) if (S.apps[i].id === id) a = S.apps[i];
      if (!a) return;
      try { await api('/api/v1/apps/' + encodeURIComponent(id), { method: 'PATCH', body: { is_enabled: !a.is_enabled } }); toast(a.is_enabled ? 'App disabled' : 'App enabled', 'ok'); await loadMyApps(true); }
      catch (j) { toast(j.message || 'Failed', 'err'); }
    })(); break;
    case 'dev-add': deviceModal(); break;
    case 'dev-del':
      confirmModal('Remove device?', 'Is UUID par hook mapping band ho jayegi.', 'Remove', true, async function () {
        try { await api('/api/v1/devices/' + encodeURIComponent(id), { method: 'DELETE' }); toast('Device removed', 'ok'); await loadMyDevices(true); }
        catch (j) { toast(j.message || 'Failed', 'err'); }
      }); break;
    case 'copy-text':
      (async function () {
        var txt = el.getAttribute('data-text') || '';
        try { await navigator.clipboard.writeText(txt); toast('Copied', 'ok'); }
        catch (e) {
          var ta = document.createElement('textarea');
          ta.value = txt; document.body.appendChild(ta); ta.select();
          try { document.execCommand('copy'); toast('Copied', 'ok'); } catch (e2) { toast('Copy failed', 'err'); }
          ta.remove();
        }
      })(); break;
    case 'ten-details': tenantDetailsModal(id); break;
    case 'ten-default': (async function () {
      if ((S.user && S.user.role) !== 'professor') return;
      try {
        var j = await api('/api/v1/prof/tenants/' + encodeURIComponent(id) + '/default', { method: 'POST' });
        toast(j.is_default ? 'Default tenant set — register page pe code auto-fill hoga'
                           : 'Default removed — register ab manual code maangega', 'ok');
        await loadTenants(true);
      } catch (j) { toast(j.message || 'Failed', 'err'); }
    })(); break;
    case 'ten-edit': tenantEditModal(id); break;
    case 'ten-ro': (async function () {
      var t = null;
      for (var i = 0; i < S.tenants.length; ++i) if (S.tenants[i].id === id) t = S.tenants[i];
      if (!t) return;
      try { await api('/api/v1/prof/tenants/' + encodeURIComponent(id), { method: 'PATCH', body: { read_only: !t.read_only } }); toast(t.read_only ? 'Registrations opened' : 'Tenant now read-only', 'ok'); await loadTenants(true); }
      catch (j) { toast(j.message || 'Failed', 'err'); }
    })(); break;
    case 'ten-del':
      confirmModal('Delete tenant?', 'Tenant ke saare users, apps aur devices delete ho jayenge. (Default Professor system tenant is protected.)', 'Delete tenant', true, async function () {
        try { await api('/api/v1/prof/tenants/' + encodeURIComponent(id), { method: 'DELETE' }); toast('Tenant deleted', 'ok'); await loadTenants(true); }
        catch (j) { toast(j.message || 'Failed', 'err'); }
      }); break;
    case 'user-resetpw': resetPwModal(id, el.getAttribute('data-username') || ''); break;
    case 'user-off': (async function () {
      var nm = el.getAttribute('data-name') || 'user';
      try {
        var j = await api('/api/v1/prof/users/' + encodeURIComponent(id) + '/enabled', { method: 'POST' });
        toast(j.is_enabled ? nm + ' — lib ON' : nm + ' — lib OFF kar diya', 'ok');
        await loadUsers();
      } catch (j) { toast(j.message || 'Failed', 'err'); }
    })(); break;
    case 'lib-off': (async function () {
      try {
        var j = await api('/api/v1/prof/lib-off', { method: 'POST' });
        toast(j.lib_off ? 'SERVER OFF — sab libs ab band' : 'Server ON — libs phir chalenge', j.lib_off ? 'err' : 'ok');
        await loadUsers();
      } catch (j) { toast(j.message || 'Failed', 'err'); }
    })(); break;
    case 'user-del':
      confirmModal('Delete user?', 'User ka account, apps aur devices hata diye jaayenge.', 'Delete user', true, async function () {
        try { await api('/api/v1/prof/users/' + encodeURIComponent(id), { method: 'DELETE' }); toast('User deleted', 'ok'); await loadUsers(); }
        catch (j) { toast(j.message || 'Failed', 'err'); }
      }); break;
  }
});

// ------------------------------------------------------------------- init --
boot();
})();`;
