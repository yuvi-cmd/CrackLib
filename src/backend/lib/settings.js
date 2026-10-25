// Persistent key/value settings and the professor deadhand switch.

const DEADHAND_SETTING = "deadhand";

async function readSetting(env, key) {
  const row = await env.DB.prepare(
    `SELECT s.value, s.updated_at, s.updated_by, u.username AS updated_by_username
       FROM settings s LEFT JOIN users u ON u.id = s.updated_by
      WHERE s.key = ? LIMIT 1`,
  )
    .bind(key)
    .first();
  return row || null;
}

async function writeSetting(env, key, value, actorUserId) {
  const now = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO settings (key, value, updated_at, updated_by)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET
       value = excluded.value,
       updated_at = excluded.updated_at,
       updated_by = excluded.updated_by`,
  )
    .bind(key, String(value), now, actorUserId ?? null)
    .run();
  return { value: String(value), updated_at: now };
}

async function deadhandState(env) {
  const row = await readSetting(env, DEADHAND_SETTING);
  return {
    active: Boolean(row && row.value === "on"),
    updated_at: row ? row.updated_at : null,
    updated_by: row ? row.updated_by_username || null : null,
  };
}

async function isDeadhandActive(env) {
  const row = await env.DB.prepare("SELECT value FROM settings WHERE key = ? LIMIT 1")
    .bind(DEADHAND_SETTING)
    .first();
  return Boolean(row && row.value === "on");
}
