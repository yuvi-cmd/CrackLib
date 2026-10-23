const BLOCKED_KEYS = new Set([
  "password",
  "new_password",
  "current_password",
  "key",
  "unique_key",
  "api_key",
  "token",
  "session",
  "secret",
  "authorization",
  "cookie",
  "csrf",
  "hash",
]);

function sanitizeMetadata(metadata) {
  if (!metadata || typeof metadata !== "object") return null;
  const safe = {};
  for (const [rawKey, rawValue] of Object.entries(metadata)) {
    const key = String(rawKey).toLowerCase();
    if (BLOCKED_KEYS.has(key)) continue;
    if (rawValue === undefined || rawValue === null) continue;
    if (typeof rawValue === "string") {
      safe[rawKey] = rawValue.slice(0, 200);
    } else if (typeof rawValue === "number" || typeof rawValue === "boolean") {
      safe[rawKey] = rawValue;
    } else {
      safe[rawKey] = String(rawValue).slice(0, 200);
    }
  }
  const serialized = JSON.stringify(safe);
  return serialized.length > 2000 ? serialized.slice(0, 2000) : serialized;
}

export async function writeAudit(env, actorUserId, action, targetType, targetId, metadata) {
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
        sanitizeMetadata(metadata),
      )
      .run();
  } catch (err) {
    console.error("audit_write_failed", err && err.message);
  }
}
