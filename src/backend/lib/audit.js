// Audit log writer.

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
