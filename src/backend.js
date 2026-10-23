const ASSETS = __ASSETS__;

const SESSION_COOKIE = "arc_session";
const CSRF_COOKIE = "arc_csrf";
const MAX_ACTIVE_KEYS = 2;
const DEFAULT_PROFESSOR_USERNAME = "admin";
const DEFAULT_PROFESSOR_PASSWORD = "admin123";
const DEFAULT_REFERRAL_CODE = "ARC-2026";
const KEY_RE = /^ARC-[A-Za-z0-9_-]{20,64}$/;
const USERNAME_RE = /^[a-zA-Z0-9_]{3,24}$/;
const PACKAGE_RE = /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/;
const LIB_RE = /^[A-Za-z0-9._-]{1,128}\.so$/;
const REFERRAL_RE = /^[A-Z0-9_-]{3,64}$/;
const KEY_VAULT_PREFIX = "enc:v1:";
const BASE64URL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const encoder = new TextEncoder();
const decoder = new TextDecoder();

const COMMON_PASSWORDS = new Set([
  "password", "password1", "password123", "12345678", "123456789",
  "qwerty12", "qwerty123", "admin123", "letmein1", "welcome1",
  "iloveyou", "abc12345", "changeme",
]);

class ApiError extends Error {
  constructor(status, code, message) {
    super(message || code);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

function fail(status, code, message) {
  throw new ApiError(status, code, message);
}

function json(data, status = 200, cookies = []) {
  const headers = new Headers();
  headers.set("content-type", "application/json; charset=utf-8");
  headers.set("cache-control", "no-store");
  headers.set("x-content-type-options", "nosniff");
  for (const cookie of cookies) headers.append("set-cookie", cookie);
  return new Response(JSON.stringify(data), { status, headers });
}

function noContent() {
  return new Response(null, {
    status: 204,
    headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" },
  });
}

function bytesToHex(bytes) {
  let out = "";
  for (const byte of bytes) out += byte.toString(16).padStart(2, "0");
  return out;
}

function base64UrlEncode(bytes) {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlDecode(value) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (value.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; ++i) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function randomBytes(length) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}

function randomToken(byteLength = 32) {
  return base64UrlEncode(randomBytes(byteLength));
}

function randomFromAlphabet(length, alphabet = BASE64URL) {
  let out = "";
  const max = Math.floor(256 / alphabet.length) * alphabet.length;
  const buffer = new Uint8Array(length * 2);
  while (out.length < length) {
    crypto.getRandomValues(buffer);
    for (const byte of buffer) {
      if (byte >= max) continue;
      out += alphabet[byte % alphabet.length];
      if (out.length === length) break;
    }
  }
  return out;
}

async function sha256Hex(input) {
  const data = typeof input === "string" ? encoder.encode(input) : input;
  const digest = await crypto.subtle.digest("SHA-256", data);
  return bytesToHex(new Uint8Array(digest));
}

function constantTimeEqualBytes(a, b) {
  if (!(a instanceof Uint8Array) || !(b instanceof Uint8Array) || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; ++i) diff |= a[i] ^ b[i];
  return diff === 0;
}

function constantTimeEqualString(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  return constantTimeEqualBytes(encoder.encode(a), encoder.encode(b));
}

function pbkdf2Iterations(env) {
  const requested = Number.parseInt(env.PBKDF2_ITERATIONS, 10);
  if (!Number.isFinite(requested)) return 100000;
  return Math.min(100000, Math.max(10000, requested));
}

async function pbkdf2(password, salt, iterations, bits = 256) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const derived = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    key,
    bits,
  );
  return new Uint8Array(derived);
}

async function hashPassword(password, env) {
  const iterations = pbkdf2Iterations(env);
  const salt = randomBytes(16);
  const pepper = env.PASSWORD_PEPPER ? `:${env.PASSWORD_PEPPER}` : "";
  const derived = await pbkdf2(password + pepper, salt, iterations, 256);
  return `pbkdf2_sha256$${iterations}$${base64UrlEncode(salt)}$${base64UrlEncode(derived)}`;
}

async function verifyPassword(password, stored, env) {
  if (typeof stored !== "string") return false;
  const parts = stored.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2_sha256") return false;
  const iterations = Number.parseInt(parts[1], 10);
  if (!Number.isFinite(iterations) || iterations < 1000 || iterations > 100000) return false;
  let salt;
  let expected;
  try {
    salt = base64UrlDecode(parts[2]);
    expected = base64UrlDecode(parts[3]);
  } catch {
    return false;
  }
  const pepper = env.PASSWORD_PEPPER ? `:${env.PASSWORD_PEPPER}` : "";
  const actual = await pbkdf2(password + pepper, salt, iterations, expected.length * 8);
  return constantTimeEqualBytes(actual, expected);
}

async function hashApiKey(env, key) {
  const pepper = env.KEY_PEPPER ? `${env.KEY_PEPPER}:` : "";
  return sha256Hex(pepper + key);
}

async function keyVaultCipher(env) {
  const secret = env.KEY_VAULT_SECRET || env.KEY_PEPPER;
  if (!secret) return null;
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(`arc-key-vault:${secret}`));
  return crypto.subtle.importKey("raw", digest, "AES-GCM", false, ["encrypt", "decrypt"]);
}

async function sealUniqueKey(env, key) {
  const cipher = await keyVaultCipher(env);
  if (!cipher) return key;
  const iv = randomBytes(12);
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, cipher, encoder.encode(key));
  return `${KEY_VAULT_PREFIX}${base64UrlEncode(iv)}:${base64UrlEncode(new Uint8Array(encrypted))}`;
}

async function openUniqueKey(env, stored) {
  if (!stored) return null;
  if (!stored.startsWith(KEY_VAULT_PREFIX)) return stored;
  const cipher = await keyVaultCipher(env);
  if (!cipher) return null;
  const parts = stored.slice(KEY_VAULT_PREFIX.length).split(":");
  if (parts.length !== 2) return null;
  try {
    const decrypted = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: base64UrlDecode(parts[0]) },
      cipher,
      base64UrlDecode(parts[1]),
    );
    return decoder.decode(decrypted);
  } catch {
    return null;
  }
}

function generateUniqueKey() {
  return `ARC-${randomToken(24)}`;
}

function isKeyFormatValid(key) {
  return typeof key === "string" && KEY_RE.test(key);
}

function keyPrefix(key) {
  return key.slice(0, 8);
}

function getCookie(request, name) {
  const header = request.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      const value = part.slice(idx + 1).trim();
      try {
        return decodeURIComponent(value);
      } catch {
        return value;
      }
    }
  }
  return null;
}

function isSecureRequest(request, env) {
  const mode = String(env.COOKIE_SECURE || "auto").toLowerCase();
  if (mode === "true" || mode === "1") return true;
  if (mode === "false" || mode === "0") return false;
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return false;
  }
}

function serializeCookie(request, env, name, value, options = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`, "Path=/"];
  if (options.maxAge !== undefined) parts.push(`Max-Age=${Math.max(0, Math.floor(options.maxAge))}`);
  if (options.httpOnly) parts.push("HttpOnly");
  parts.push(`SameSite=${options.sameSite || "Lax"}`);
  if (options.secure !== false && isSecureRequest(request, env)) parts.push("Secure");
  return parts.join("; ");
}

function clientIp(request) {
  const cf = request.headers.get("cf-connecting-ip");
  if (cf) return cf.trim();
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return "0.0.0.0";
}

function assertSameOrigin(request, env) {
  const origin = request.headers.get("origin");
  if (!origin) return;
  let expected = env.APP_ORIGIN ? String(env.APP_ORIGIN).replace(/\/+$/, "") : "";
  if (!expected) {
    try {
      expected = new URL(request.url).origin;
    } catch {
      fail(403, "FORBIDDEN", "Cross-origin request blocked.");
    }
  }
  if (origin !== expected) fail(403, "FORBIDDEN", "Cross-origin request blocked.");
}

async function readPayload(request, maxBytes = 64 * 1024) {
  const declared = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(declared) && declared > maxBytes) {
    fail(413, "PAYLOAD_TOO_LARGE", "Request body is too large.");
  }
  const text = await request.text();
  if (encoder.encode(text).byteLength > maxBytes) {
    fail(413, "PAYLOAD_TOO_LARGE", "Request body is too large.");
  }
  if (!text) return {};
  const type = (request.headers.get("content-type") || "").toLowerCase();
  try {
    if (type.includes("application/json")) {
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        fail(400, "BAD_REQUEST", "JSON body must be an object.");
      }
      return parsed;
    }
    if (type.includes("application/x-www-form-urlencoded")) {
      return Object.fromEntries(new URLSearchParams(text));
    }
    if (text.trim().startsWith("{")) {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
    }
  } catch (err) {
    if (err instanceof ApiError) throw err;
    fail(400, "BAD_REQUEST", "Malformed request body.");
  }
  return { raw: text };
}

function bad(message) {
  fail(400, "VALIDATION_ERROR", message);
}

function validateUsername(value) {
  const username = String(value ?? "").trim();
  if (!USERNAME_RE.test(username)) {
    bad("Username must be 3-24 characters using letters, numbers or underscore.");
  }
  return username;
}

function validatePassword(value) {
  const password = String(value ?? "");
  if (password.length < 8 || password.length > 128) bad("Password must be 8-128 characters.");
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    bad("Password must contain at least one letter and one number.");
  }
  if (COMMON_PASSWORDS.has(password.toLowerCase())) bad("This password is too common. Choose a stronger password.");
  return password;
}

function validateReferralInput(value) {
  const code = String(value ?? "").trim().toUpperCase();
  if (!REFERRAL_RE.test(code)) bad("A valid referral code is required.");
  return code;
}

function validatePackageName(value) {
  let pkg = String(value ?? "").trim().replace(/^package\s*[:=]\s*/i, "").trim();
  if (pkg.length >= 2 && ((pkg.startsWith('"') && pkg.endsWith('"')) || (pkg.startsWith("'") && pkg.endsWith("'")))) {
    pkg = pkg.slice(1, -1).trim();
  }
  if (!pkg || pkg.length > 255 || !PACKAGE_RE.test(pkg)) {
    bad("Package name must look like com.example.game.");
  }
  return pkg;
}

function validateLibName(value) {
  let lib = String(value ?? "").trim();
  lib = lib.split(/[\\/]/).pop() || "";
  if (/\.so$/i.test(lib)) lib = `${lib.slice(0, -3)}.so`;
  else lib = `${lib}.so`;
  if (!lib || !LIB_RE.test(lib) || lib.includes("..") || lib.startsWith(".")) {
    bad("Library name must be a file name ending in .so, e.g. libarc.so.");
  }
  return lib;
}

function validateAppName(value, fallback = "") {
  const name = String(value ?? "").trim();
  if (!name) return fallback;
  if (name.length > 64) bad("App name is too long (maximum 64 characters).");
  return name;
}

function isPrivateIpv4(host) {
  const match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!match) return false;
  const parts = match.slice(1).map((part) => Number(part));
  if (parts.some((part) => part > 255)) return true;
  const [a, b] = parts;
  if (a === 10 || a === 0 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

function isPrivateHost(hostname) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost")) return true;
  if (host.includes(":")) {
    return host === "::1" || host === "::" || host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80");
  }
  if (!host.includes(".")) return true;
  if (isPrivateIpv4(host)) return true;
  return false;
}

function validateUrl(value, env) {
  let raw = String(value ?? "").trim();
  if (!raw || raw.length > 2048) bad("URL is required and must be at most 2048 characters.");
  if (raw.startsWith("//")) raw = raw.slice(2);
  if (!/^[a-z][a-z0-9+.-]*:/i.test(raw)) raw = `https://${raw}`;
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    bad("Enter a valid URL, for example https://example.com/libgame.so.");
  }
  const allowHttp = String(env.ALLOW_HTTP_URLS ?? "true").toLowerCase() === "true";
  const allowPrivate = String(env.ALLOW_PRIVATE_URLS ?? "true").toLowerCase() === "true";
  if (parsed.protocol !== "https:" && !(allowHttp && parsed.protocol === "http:")) {
    bad("URL must use https://.");
  }
  if (parsed.username || parsed.password) bad("URL must not contain credentials.");
  if (!parsed.hostname) bad("URL must include a host.");
  if (!allowPrivate && isPrivateHost(parsed.hostname)) {
    bad("URL must not point to a local or private host.");
  }
  return parsed.toString();
}

function parsePagination(url, options = {}) {
  const defaultLimit = options.defaultLimit ?? 20;
  const maxLimit = options.maxLimit ?? 100;
  const page = Math.max(1, Number.parseInt(url.searchParams.get("page") || "1", 10) || 1);
  const limit = Math.min(
    maxLimit,
    Math.max(1, Number.parseInt(url.searchParams.get("limit") || String(defaultLimit), 10) || defaultLimit),
  );
  return { page, limit, offset: (page - 1) * limit };
}

function validateAccountLimit(value) {
  const limit = Number(value);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100000) {
    bad("Account limit must be an integer between 1 and 100000.");
  }
  return limit;
}

function validateExpiry(value, { requireFuture = false } = {}) {
  if (value === undefined || value === null || String(value).trim() === "") return null;
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) bad("Expiry must be a valid date/time.");
  if (requireFuture && date.getTime() <= Date.now()) bad("Expiry must be in the future.");
  return date.toISOString();
}

function escapeLike(value) {
  return String(value ?? "").replace(/[\\%_]/g, (match) => `\\${match}`);
}

function validateDescription(value) {
  const description = String(value ?? "").trim();
  if (description.length > 200) bad("Description is too long (maximum 200 characters).");
  return description;
}

const SCHEMA_SQL = [
  `CREATE TABLE IF NOT EXISTS referral_codes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL COLLATE NOCASE,
    description TEXT,
    account_limit INTEGER NOT NULL CHECK (account_limit >= 1),
    registrations_used INTEGER NOT NULL DEFAULT 0 CHECK (registrations_used >= 0),
    expires_at TEXT,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled', 'revoked')),
    is_default INTEGER NOT NULL DEFAULT 0 CHECK (is_default IN (0, 1)),
    created_by INTEGER,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    CHECK (registrations_used <= account_limit)
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_referrals_code ON referral_codes(code COLLATE NOCASE)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_referrals_one_default ON referral_codes(is_default) WHERE is_default = 1`,
  `CREATE INDEX IF NOT EXISTS idx_referrals_created ON referral_codes(created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'professor')),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
    referral_code_id INTEGER REFERENCES referral_codes(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username ON users(username COLLATE NOCASE)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_users_one_professor ON users(role) WHERE role = 'professor'`,
  `CREATE INDEX IF NOT EXISTS idx_users_created ON users(created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    csrf_token TEXT NOT NULL,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    user_agent TEXT,
    ip_hash TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at)`,
  `CREATE TABLE IF NOT EXISTS user_keys (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    key_hash TEXT NOT NULL UNIQUE,
    key_prefix TEXT NOT NULL,
    key_value TEXT,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
    created_at TEXT NOT NULL,
    revoked_at TEXT,
    last_used_at TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_keys_user_status ON user_keys(user_id, status)`,
  `CREATE INDEX IF NOT EXISTS idx_keys_last_used ON user_keys(last_used_at DESC)`,
  `CREATE TABLE IF NOT EXISTS apps (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    app_name TEXT,
    package_name TEXT NOT NULL COLLATE NOCASE,
    url TEXT NOT NULL,
    lib_name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_apps_user_pkg ON apps(user_id, package_name COLLATE NOCASE)`,
  `CREATE INDEX IF NOT EXISTS idx_apps_user ON apps(user_id)`,
  `CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    actor_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    target_type TEXT,
    target_id TEXT,
    created_at TEXT NOT NULL,
    safe_metadata TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_audit_actor_time ON audit_logs(actor_user_id, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_audit_time ON audit_logs(created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS rate_limits (
    bucket TEXT PRIMARY KEY,
    count INTEGER NOT NULL,
    window_start INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_rate_window ON rate_limits(window_start)`,
];

let schemaReady = false;
let schemaPromise = null;

async function tableExists(env, name) {
  const row = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ? LIMIT 1")
    .bind(name)
    .first();
  return Boolean(row);
}

async function tableColumns(env, name) {
  const result = await env.DB.prepare(`PRAGMA table_info(${name})`).all();
  return new Set((result.results || []).map((column) => column.name));
}

async function migrateLegacyTables(env) {
  const legacy = [
    ["users", ["status", "referral_code_id"]],
    ["sessions", ["csrf_token"]],
    ["apps", ["package_name"]],
    ["audit_logs", ["action"]],
  ];
  let needed = false;
  for (const [table, required] of legacy) {
    if (!(await tableExists(env, table))) continue;
    const columns = await tableColumns(env, table);
    if (!required.every((column) => columns.has(column))) {
      needed = true;
      break;
    }
  }
  if (!needed) return;
  const statements = [];
  for (const [table] of legacy) {
    if (!(await tableExists(env, table))) continue;
    let target = `legacy_${table}`;
    if (await tableExists(env, target)) target = `${target}_${Date.now().toString(36)}`;
    statements.push(`ALTER TABLE ${table} RENAME TO ${target}`);
  }
  statements.push("DROP INDEX IF EXISTS idx_sessions_user");
  statements.push("DROP INDEX IF EXISTS idx_apps_user");
  await env.DB.batch(statements.map((sql) => env.DB.prepare(sql)));
}

async function ensureKeyValueColumn(env) {
  const columns = await tableColumns(env, "user_keys");
  if (columns.has("key_value")) return;
  try {
    await env.DB.prepare("ALTER TABLE user_keys ADD COLUMN key_value TEXT").run();
  } catch (err) {
    if (!/duplicate column|already exists/i.test(String(err && err.message))) throw err;
  }
}

async function ensureDefaultProfessor(env) {
  if (String(env.ALLOW_DEFAULT_PROFESSOR ?? "true").toLowerCase() === "false") return;
  const existing = await env.DB.prepare("SELECT id FROM users WHERE role = 'professor' LIMIT 1").first();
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
    await writeAudit(env, Number(result.meta.last_row_id), "professor.bootstrap", "user", result.meta.last_row_id, {});
  } catch (err) {
    if (!/UNIQUE|constraint/i.test(String(err && err.message))) throw err;
  }
}

async function ensureDefaultReferral(env) {
  const existingDefault = await env.DB.prepare("SELECT id, code FROM referral_codes WHERE is_default = 1 LIMIT 1").first();
  if (existingDefault) return;
  const now = new Date().toISOString();
  const existingCode = await env.DB.prepare("SELECT id FROM referral_codes WHERE code = ? COLLATE NOCASE LIMIT 1")
    .bind(DEFAULT_REFERRAL_CODE)
    .first();
  try {
    if (existingCode) {
      await env.DB.prepare("UPDATE referral_codes SET is_default = 1, updated_at = ? WHERE id = ?")
        .bind(now, existingCode.id)
        .run();
    } else {
      await env.DB.prepare(
        `INSERT INTO referral_codes
           (code, description, account_limit, registrations_used, expires_at, status, is_default, created_by, created_at, updated_at)
         VALUES (?, ?, 1000, 0, NULL, 'active', 1, NULL, ?, ?)`,
      )
        .bind(DEFAULT_REFERRAL_CODE, "Auto-created default referral", now, now)
        .run();
    }
  } catch (err) {
    if (!/UNIQUE|constraint/i.test(String(err && err.message))) throw err;
  }
}

async function initialize(env) {
  if (!env || !env.DB) {
    throw new ApiError(500, "DB_NOT_READY", "Database binding is missing. Bind a D1 database as DB.");
  }
  await migrateLegacyTables(env);
  await env.DB.batch(SCHEMA_SQL.map((sql) => env.DB.prepare(sql)));
  await ensureKeyValueColumn(env);
  await ensureDefaultProfessor(env);
  await ensureDefaultReferral(env);
}

async function ensureSchema(env) {
  if (schemaReady) return;
  if (!schemaPromise) {
    schemaPromise = initialize(env)
      .then(() => {
        schemaReady = true;
      })
      .finally(() => {
        schemaPromise = null;
      });
  }
  await schemaPromise;
}

async function writeAudit(env, actorUserId, action, targetType, targetId, metadata) {
  const BLOCKED = new Set(["password", "new_password", "current_password", "key", "unique_key", "api_key", "token", "session", "secret", "authorization", "cookie", "csrf", "hash"]);
  let safeMetadata = null;
  if (metadata && typeof metadata === "object") {
    const safe = {};
    for (const [rawKey, rawValue] of Object.entries(metadata)) {
      if (BLOCKED.has(String(rawKey).toLowerCase())) continue;
      if (rawValue === undefined || rawValue === null) continue;
      safe[rawKey] = typeof rawValue === "string" ? rawValue.slice(0, 200) : rawValue;
    }
    safeMetadata = JSON.stringify(safe).slice(0, 2000);
  }
  try {
    await env.DB.prepare(
      `INSERT INTO audit_logs (actor_user_id, action, target_type, target_id, created_at, safe_metadata)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        actorUserId ?? null,
        String(action).slice(0, 80),
        targetType ? String(targetType).slice(0, 40) : null,
        targetId !== undefined && targetId !== null ? String(targetId).slice(0, 80) : null,
        new Date().toISOString(),
        safeMetadata,
      )
      .run();
  } catch (err) {
    console.error("audit_write_failed", err && err.message);
  }
}

async function rateLimit(env, bucket, limit, windowSeconds) {
  const now = Math.floor(Date.now() / 1000);
  const threshold = now - windowSeconds;
  const row = await env.DB.prepare(
    `INSERT INTO rate_limits (bucket, count, window_start)
     VALUES (?1, 1, ?2)
     ON CONFLICT(bucket) DO UPDATE SET
       count = CASE WHEN rate_limits.window_start <= ?3 THEN 1 ELSE rate_limits.count + 1 END,
       window_start = CASE WHEN rate_limits.window_start <= ?3 THEN ?2 ELSE rate_limits.window_start END
     RETURNING count, window_start`,
  )
    .bind(bucket, now, threshold)
    .first();
  if (!row) return;
  if (Number(row.count) > limit) {
    const retryAfter = Math.max(1, Number(row.window_start) + windowSeconds - now);
    fail(429, "RATE_LIMITED", `Too many attempts. Try again in ${retryAfter} seconds.`);
  }
}

async function ipBucket(env, prefix, request) {
  const pepper = env.IP_PEPPER || "arc-ip";
  const digest = await sha256Hex(`${pepper}:${clientIp(request)}`);
  return `${prefix}:${digest.slice(0, 32)}`;
}

async function createSession(env, request, userId) {
  const token = randomToken(32);
  const csrf = randomToken(32);
  const id = await sha256Hex(token);
  const now = new Date();
  const ttl = Math.min(
    2592000,
    Math.max(3600, Number.parseInt(env.SESSION_TTL_SECONDS || "604800", 10) || 604800),
  );
  const expiresAt = new Date(now.getTime() + ttl * 1000).toISOString();
  const userAgent = (request.headers.get("user-agent") || "").slice(0, 200);
  const ipHash = (await sha256Hex(`${env.IP_PEPPER || "arc-ip"}:${clientIp(request)}`)).slice(0, 32);
  await env.DB.prepare(
    `INSERT INTO sessions (id, user_id, csrf_token, created_at, expires_at, user_agent, ip_hash)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(id, userId, csrf, now.toISOString(), expiresAt, userAgent, ipHash)
    .run();
  return { token, csrf, maxAge: ttl };
}

function sessionCookies(request, env, session) {
  return [
    serializeCookie(request, env, SESSION_COOKIE, session.token, { httpOnly: true, maxAge: session.maxAge }),
    serializeCookie(request, env, CSRF_COOKIE, session.csrf, { httpOnly: false, maxAge: session.maxAge }),
  ];
}

function clearedCookies(request, env) {
  return [
    serializeCookie(request, env, SESSION_COOKIE, "", { httpOnly: true, maxAge: 0 }),
    serializeCookie(request, env, CSRF_COOKIE, "", { httpOnly: false, maxAge: 0 }),
  ];
}

async function loadSession(request, env) {
  const token = getCookie(request, SESSION_COOKIE);
  if (!token) return null;
  const id = await sha256Hex(token);
  const row = await env.DB.prepare(
    `SELECT s.id AS session_id, s.csrf_token, s.expires_at,
            u.id AS user_id, u.username, u.role, u.status, u.created_at AS user_created_at
       FROM sessions s JOIN users u ON u.id = s.user_id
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

function requireAuth(session) {
  if (!session) fail(401, "AUTH_REQUIRED", "Please sign in.");
  if (session.user.status !== "active") fail(403, "ACCOUNT_SUSPENDED", "This account is suspended.");
  return session;
}

function requireProfessor(session) {
  requireAuth(session);
  if (session.user.role !== "professor") fail(403, "FORBIDDEN", "Professor access required.");
  return session;
}

function requireCsrf(request, session) {
  const header = request.headers.get("x-csrf-token");
  if (!header || !constantTimeEqualString(header, session.csrf)) {
    fail(403, "FORBIDDEN", "Invalid CSRF token.");
  }
}

function parseId(value) {
  const id = Number.parseInt(value, 10);
  if (!Number.isInteger(id) || id <= 0) fail(404, "NOT_FOUND", "Record not found.");
  return id;
}

function safeDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function isLegacyResolvePath(pathname) {
  return /^\/[^/]+\|pkg=/.test(safeDecode(pathname));
}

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

function referralView(row) {
  const used = Number(row.registrations_used || 0);
  const limit = Number(row.account_limit || 0);
  const expired = row.expires_at ? new Date(row.expires_at).getTime() <= Date.now() : false;
  const usable = row.status === "active" && !expired && used < limit;
  return {
    id: row.id,
    code: row.code,
    description: row.description,
    account_limit: limit,
    registrations_used: used,
    remaining: Math.max(0, limit - used),
    expires_at: row.expires_at,
    status: row.status,
    is_default: Number(row.is_default) === 1,
    is_expired: expired,
    usable,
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
    FROM users u LEFT JOIN referral_codes rc ON rc.id = u.referral_code_id`;

async function publicConfig({ env }) {
  const referral = await env.DB.prepare(
    `SELECT code, status, expires_at, registrations_used, account_limit
       FROM referral_codes WHERE is_default = 1 LIMIT 1`,
  ).first();
  const professor = await env.DB.prepare("SELECT username FROM users WHERE role = 'professor' LIMIT 1").first();
  return json({
    success: true,
    brand: "CrackLib",
    max_active_keys: MAX_ACTIVE_KEYS,
    default_referral_code: referral ? referral.code : null,
    default_referral_valid: referral ? referralView(referral).usable : false,
    default_admin_warning: Boolean(professor && professor.username.toLowerCase() === DEFAULT_PROFESSOR_USERNAME),
  });
}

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
    { success: true, user: { id: userId, username, role: "user" }, csrf_token: session.csrf, max_active_keys: MAX_ACTIVE_KEYS },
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
    `SELECT id, username, password_hash, role, status, created_at FROM users WHERE username = ?`,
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
    { success: true, user: { id: user.id, username: user.username, role: user.role, created_at: user.created_at }, csrf_token: session.csrf, max_active_keys: MAX_ACTIVE_KEYS },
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
    user: { id: session.user.id, username: session.user.username, role: session.user.role, created_at: session.user.created_at },
    csrf_token: session.csrf,
    max_active_keys: MAX_ACTIVE_KEYS,
  });
}

async function overview({ env, session }) {
  requireAuth(session);
  const uid = session.user.id;
  const [appCount, keyCount, recentApps, activity] = await Promise.all([
    env.DB.prepare("SELECT COUNT(*) AS total FROM apps WHERE user_id = ?").bind(uid).first(),
    env.DB.prepare("SELECT COUNT(*) AS total FROM user_keys WHERE user_id = ? AND status = 'active'").bind(uid).first(),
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

async function appsList({ env, session, url }) {
  requireAuth(session);
  const { page, limit, offset } = parsePagination(url, { defaultLimit: 20, maxLimit: 100 });
  const q = String(url.searchParams.get("q") || "").trim();
  let where = "WHERE user_id = ?";
  const binds = [session.user.id];
  if (q) {
    where += " AND (package_name LIKE ? ESCAPE '\\' OR app_name LIKE ? ESCAPE '\\')";
    const needle = `%${escapeLike(q)}%`;
    binds.push(needle, needle);
  }
  const totalRow = await env.DB.prepare(`SELECT COUNT(*) AS total FROM apps ${where}`).bind(...binds).first();
  const rows = await env.DB.prepare(
    `SELECT id, app_name, package_name, url, lib_name, status, created_at, updated_at
       FROM apps ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
  )
    .bind(...binds, limit, offset)
    .all();
  return json({ success: true, page, limit, total: Number(totalRow?.total || 0), items: rows.results || [] });
}

async function appCreate({ request, env, session }) {
  requireAuth(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);
  const body = await readPayload(request, 16 * 1024);
  const packageName = validatePackageName(body.package_name);
  const appName = validateAppName(body.app_name, packageName);
  const url = validateUrl(body.url, env);
  const libName = validateLibName(body.lib_name);
  const now = new Date().toISOString();
  let result;
  try {
    result = await env.DB.prepare(
      `INSERT INTO apps (user_id, app_name, package_name, url, lib_name, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'active', ?, ?)`,
    )
      .bind(session.user.id, appName, packageName, url, libName, now, now)
      .run();
  } catch (err) {
    if (/UNIQUE|constraint/i.test(String(err && err.message))) fail(409, "DUPLICATE_PACKAGE", "You already have an app with this package name.");
    throw err;
  }
  const appId = Number(result.meta.last_row_id);
  await writeAudit(env, session.user.id, "app.create", "app", appId, { package_name: packageName });
  return json(
    { success: true, app: { id: appId, app_name: appName, package_name: packageName, url, lib_name: libName, status: "active", created_at: now, updated_at: now } },
    201,
  );
}

async function appGet({ env, session, params }) {
  requireAuth(session);
  const id = parseId(params[1]);
  const row = await env.DB.prepare(
    `SELECT id, app_name, package_name, url, lib_name, status, created_at, updated_at
       FROM apps WHERE id = ? AND user_id = ?`,
  )
    .bind(id, session.user.id)
    .first();
  if (!row) fail(404, "NOT_FOUND", "App not found.");
  return json({ success: true, app: row });
}

async function appUpdate({ request, env, session, params }) {
  requireAuth(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);
  const id = parseId(params[1]);
  const existing = await env.DB.prepare("SELECT id, created_at FROM apps WHERE id = ? AND user_id = ?").bind(id, session.user.id).first();
  if (!existing) fail(404, "NOT_FOUND", "App not found.");
  const body = await readPayload(request, 16 * 1024);
  const packageName = validatePackageName(body.package_name);
  const appName = validateAppName(body.app_name, packageName);
  const url = validateUrl(body.url, env);
  const libName = validateLibName(body.lib_name);
  const now = new Date().toISOString();
  try {
    await env.DB.prepare(
      `UPDATE apps SET app_name = ?, package_name = ?, url = ?, lib_name = ?, updated_at = ?
        WHERE id = ? AND user_id = ?`,
    )
      .bind(appName, packageName, url, libName, now, id, session.user.id)
      .run();
  } catch (err) {
    if (/UNIQUE|constraint/i.test(String(err && err.message))) fail(409, "DUPLICATE_PACKAGE", "You already have an app with this package name.");
    throw err;
  }
  await writeAudit(env, session.user.id, "app.update", "app", id, { package_name: packageName });
  return json({ success: true, app: { id, app_name: appName, package_name: packageName, url, lib_name: libName, status: "active", created_at: existing.created_at, updated_at: now } });
}

async function appRemove({ request, env, session, params }) {
  requireAuth(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);
  const id = parseId(params[1]);
  const row = await env.DB.prepare("SELECT package_name FROM apps WHERE id = ? AND user_id = ?").bind(id, session.user.id).first();
  if (!row) fail(404, "NOT_FOUND", "App not found.");
  await env.DB.prepare("DELETE FROM apps WHERE id = ? AND user_id = ?").bind(id, session.user.id).run();
  await writeAudit(env, session.user.id, "app.delete", "app", id, { package_name: row.package_name });
  return json({ success: true });
}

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

async function professorOverview({ env, session }) {
  requireProfessor(session);
  const [users, activeUsers, apps, keys, referrals, recent] = await Promise.all([
    env.DB.prepare("SELECT COUNT(*) AS total FROM users").first(),
    env.DB.prepare("SELECT COUNT(*) AS total FROM users WHERE status = 'active'").first(),
    env.DB.prepare("SELECT COUNT(*) AS total FROM apps").first(),
    env.DB.prepare("SELECT COUNT(*) AS total FROM user_keys WHERE status = 'active'").first(),
    env.DB.prepare("SELECT COUNT(*) AS total FROM referral_codes").first(),
    env.DB.prepare(
      `SELECT u.id, u.username, u.role, u.status, u.created_at,
              (SELECT COUNT(*) FROM apps a WHERE a.user_id = u.id) AS app_count
         FROM users u ORDER BY u.created_at DESC LIMIT 6`,
    ).all(),
  ]);
  return json({
    success: true,
    stats: {
      users: Number(users?.total || 0),
      active_users: Number(activeUsers?.total || 0),
      apps: Number(apps?.total || 0),
      active_keys: Number(keys?.total || 0),
      referrals: Number(referrals?.total || 0),
    },
    recent_users: recent.results || [],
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

async function resolveCore({ request, env, url, key = "", inlinePkg = "", prefetchedBody }) {
  let body = prefetchedBody;
  if (body === undefined) {
    body = {};
    if (request.method !== "GET" && request.method !== "HEAD") body = await readPayload(request, 8 * 1024);
  }
  const candidateKey = key || body.key || body.unique_key || body.unique_code;
  if (!isKeyFormatValid(candidateKey)) fail(401, "INVALID_OR_REVOKED_KEY", "Invalid or revoked key.");
  await rateLimit(env, `resolve:ip:${await ipBucket(env, "resolve", request)}`, 600, 60);
  const keyHash = await hashApiKey(env, candidateKey);
  await rateLimit(env, `resolve:key:${keyHash.slice(0, 32)}`, 180, 60);
  const rawPkg = body.pkg ?? body.package_name ?? body.package ?? url.searchParams.get("pkg") ?? inlinePkg;
  let pkg;
  try {
    pkg = validatePackageName(rawPkg);
  } catch {
    fail(400, "BAD_REQUEST", "A valid pkg value is required.");
  }
  const keyRow = await env.DB.prepare(
    `SELECT k.id AS key_id, k.status AS key_status, k.user_id, u.status AS user_status
       FROM user_keys k JOIN users u ON u.id = k.user_id
      WHERE k.key_hash = ? LIMIT 1`,
  )
    .bind(keyHash)
    .first();
  if (!keyRow || keyRow.key_status !== "active") fail(401, "INVALID_OR_REVOKED_KEY", "Invalid or revoked key.");
  if (keyRow.user_status !== "active") fail(403, "ACCOUNT_SUSPENDED", "This account is suspended.");
  const app = await env.DB.prepare(
    `SELECT id, lib_name, url, status FROM apps WHERE user_id = ? AND package_name = ? LIMIT 1`,
  )
    .bind(keyRow.user_id, pkg)
    .first();
  if (!app) fail(404, "PACKAGE_NOT_REGISTERED", "This package is not registered for the key owner.");
  if (app.status !== "active") fail(403, "APP_DISABLED", "This app is disabled.");
  const now = new Date().toISOString();
  const staleThreshold = new Date(Date.now() - 60 * 1000).toISOString();
  await env.DB.prepare(
    `UPDATE user_keys SET last_used_at = ? WHERE id = ? AND (last_used_at IS NULL OR last_used_at < ?)`,
  )
    .bind(now, keyRow.key_id, staleThreshold)
    .run();
  return json({ success: true, libname: app.lib_name, url: app.url });
}

async function resolveByRequest({ request, env, url }) {
  const header = request.headers.get("authorization") || "";
  const match = /^Bearer\s+(.+)$/i.exec(header);
  return resolveCore({ request, env, url, key: match ? match[1].trim() : "" });
}

async function resolveByCode({ request, env, url, params }) {
  return resolveCore({ request, env, url, key: params[1] });
}

async function resolveCompat({ request, env, url, params }) {
  return resolveCore({ request, env, url, key: params[1] });
}

async function resolveLegacy({ request, env, url }) {
  let decoded = url.pathname;
  try {
    decoded = decodeURIComponent(url.pathname);
  } catch {
    fail(400, "BAD_REQUEST", "Malformed path.");
  }
  const marker = decoded.indexOf("|pkg=");
  if (marker < 2) fail(400, "BAD_REQUEST", "Use /{unique_code}|pkg=<package>.");
  const key = decoded.slice(1, marker);
  const inlinePkg = decoded.slice(marker + 5);
  return resolveCore({ request, env, url, key, inlinePkg });
}

const ROUTES = [
  ["POST", /^\/api\/auth\/register$/, "none", register],
  ["POST", /^\/api\/auth\/login$/, "none", login],
  ["POST", /^\/api\/auth\/logout$/, "user", logout],
  ["GET", /^\/api\/auth\/me$/, "user", me],
  ["POST", /^\/api\/setup\/professor$/, "none", setupProfessor],
  ["GET", /^\/api\/public\/config$/, "none", publicConfig],
  ["GET", /^\/api\/me\/overview$/, "user", overview],
  ["GET", /^\/api\/me\/activity$/, "user", activity],
  ["POST", /^\/api\/me\/password$/, "user", changePassword],
  ["GET", /^\/api\/apps$/, "user", appsList],
  ["POST", /^\/api\/apps$/, "user", appCreate],
  ["GET", /^\/api\/apps\/(\d+)$/, "user", appGet],
  ["PUT", /^\/api\/apps\/(\d+)$/, "user", appUpdate],
  ["DELETE", /^\/api\/apps\/(\d+)$/, "user", appRemove],
  ["GET", /^\/api\/keys$/, "user", keysList],
  ["POST", /^\/api\/keys$/, "user", keyCreate],
  ["POST", /^\/api\/keys\/(\d+)\/revoke$/, "user", keyRevoke],
  ["POST", /^\/api\/keys\/(\d+)\/reveal$/, "user", keyReveal],
  ["DELETE", /^\/api\/keys\/(\d+)$/, "user", keyRemove],
  ["GET", /^\/api\/professor\/overview$/, "professor", professorOverview],
  ["GET", /^\/api\/professor\/users$/, "professor", professorUsers],
  ["GET", /^\/api\/professor\/users\/(\d+)$/, "professor", professorUserDetail],
  ["GET", /^\/api\/professor\/users\/(\d+)\/audit$/, "professor", professorUserAudit],
  ["POST", /^\/api\/professor\/users\/(\d+)\/suspend$/, "professor", suspendUser],
  ["POST", /^\/api\/professor\/users\/(\d+)\/reactivate$/, "professor", reactivateUser],
  ["POST", /^\/api\/professor\/users\/(\d+)\/revoke-keys$/, "professor", revokeUserKeys],
  ["GET", /^\/api\/professor\/referrals$/, "professor", referralsList],
  ["POST", /^\/api\/professor\/referrals$/, "professor", referralCreate],
  ["DELETE", /^\/api\/professor\/referrals\/default$/, "professor", referralClearDefault],
  ["PATCH", /^\/api\/professor\/referrals\/(\d+)$/, "professor", referralUpdate],
  ["POST", /^\/api\/professor\/referrals\/(\d+)\/enable$/, "professor", referralEnable],
  ["POST", /^\/api\/professor\/referrals\/(\d+)\/disable$/, "professor", referralDisable],
  ["POST", /^\/api\/professor\/referrals\/(\d+)\/revoke$/, "professor", referralRevoke],
  ["POST", /^\/api\/professor\/referrals\/(\d+)\/default$/, "professor", referralDefault],
  ["GET", /^\/api\/professor\/referrals\/(\d+)\/users$/, "professor", referralUsers],
  ["POST", /^\/api\/v1\/resolve$/, "none", resolveByRequest],
  ["POST", /^\/api\/v1\/resolve\/([^/]+)$/, "none", resolveByCode],
  ["POST", /^\/api\/v1\/compat\/([^/]+)$/, "none", resolveCompat],
];

function errorResponse(err) {
  if (err instanceof ApiError) {
    return json({ success: false, error: err.code, message: err.message }, err.status);
  }
  console.error("unhandled_api_error", err && err.message ? err.message : String(err));
  return json({ success: false, error: "INTERNAL_ERROR", message: "Something went wrong." }, 500);
}

async function handleApi(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.length > 1 && url.pathname.endsWith("/")
    ? url.pathname.replace(/\/+$/, "")
    : url.pathname;
  let match = null;
  let route = null;
  for (const candidate of ROUTES) {
    if (candidate[0] !== request.method) continue;
    const found = candidate[1].exec(path);
    if (found) {
      route = candidate;
      match = found;
      break;
    }
  }
  if (!route) return json({ success: false, error: "NOT_FOUND", message: "API route not found." }, 404);
  try {
    await ensureSchema(env);
    let session = null;
    if (route[2] !== "none") {
      session = await loadSession(request, env);
      if (route[2] === "professor") requireProfessor(session);
      else requireAuth(session);
      if (!["GET", "HEAD", "OPTIONS"].includes(request.method)) {
        requireCsrf(request, session);
        assertSameOrigin(request, env);
      }
    }
    return await route[3]({ request, env, ctx: null, url, params: match, session });
  } catch (err) {
    return errorResponse(err);
  }
}

function contentTypeFor(path) {
  if (path.endsWith(".css")) return "text/css; charset=utf-8";
  if (path.endsWith(".js")) return "text/javascript; charset=utf-8";
  if (path.endsWith(".svg")) return "image/svg+xml";
  if (path.endsWith(".txt")) return "text/plain; charset=utf-8";
  if (path.endsWith(".json")) return "application/json; charset=utf-8";
  return "text/html; charset=utf-8";
}

function withSecurityHeaders(response) {
  const headers = new Headers(response.headers);
  headers.set("x-frame-options", "DENY");
  headers.set("x-content-type-options", "nosniff");
  headers.set("referrer-policy", "no-referrer");
  headers.set("x-robots-tag", "noindex, nofollow");
  headers.set("permissions-policy", "geolocation=(), microphone=(), camera=()");
  headers.set("cross-origin-opener-policy", "same-origin");
  headers.set(
    "content-security-policy",
    "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  );
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      return handleApi(request, env);
    }
    if (request.method === "POST" && isLegacyResolvePath(url.pathname)) {
      try {
        await ensureSchema(env);
        return await resolveLegacy({ request, env, url });
      } catch (err) {
        return errorResponse(err);
      }
    }
    const assetPath = url.pathname === "/" ? "/" : url.pathname;
    const asset = ASSETS[assetPath] ?? ASSETS["/"];
    if (!asset) return new Response("Not found", { status: 404 });
    const headers = new Headers();
    headers.set("content-type", contentTypeFor(assetPath === "/" ? ".html" : assetPath));
    headers.set("cache-control", "no-cache");
    headers.set("content-length", String(encoder.encode(asset).byteLength));
    return withSecurityHeaders(new Response(request.method === "HEAD" ? null : asset, { headers }));
  },

  async scheduled(event, env, ctx) {
    const iso = new Date().toISOString();
    const rateCutoff = Math.floor(Date.now() / 1000) - 86400;
    const auditCutoff = new Date(Date.now() - 365 * 86400 * 1000).toISOString();
    ctx.waitUntil(
      env.DB.batch([
        env.DB.prepare("DELETE FROM rate_limits WHERE window_start < ?").bind(rateCutoff),
        env.DB.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(iso),
        env.DB.prepare("DELETE FROM audit_logs WHERE created_at < ?").bind(auditCutoff),
      ]),
    );
  },
};
