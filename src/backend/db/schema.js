// D1 schema and automatic migrations.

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
    premium_until TEXT,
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
  `CREATE TABLE IF NOT EXISTS resolve_usage (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    day TEXT NOT NULL,
    count INTEGER NOT NULL DEFAULT 0 CHECK (count >= 0),
    updated_at TEXT NOT NULL,
    PRIMARY KEY (user_id, day)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_resolve_usage_day ON resolve_usage(day)`,
  `CREATE TABLE IF NOT EXISTS rate_limits (
    bucket TEXT PRIMARY KEY,
    count INTEGER NOT NULL,
    window_start INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_rate_window ON rate_limits(window_start)`,
  `CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by INTEGER
  )`,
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

async function ensureUserPremiumColumn(env) {
  const columns = await tableColumns(env, "users");
  if (columns.has("premium_until")) return;
  try {
    await env.DB.prepare("ALTER TABLE users ADD COLUMN premium_until TEXT").run();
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
  await ensureUserPremiumColumn(env);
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
