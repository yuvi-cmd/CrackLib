// Shared API view models and route helpers.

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
  const premium = isPremiumUser(row);
  return {
    id: row.id,
    username: row.username,
    role: row.role,
    status: row.status,
    created_at: row.created_at,
    referral_code: row.referral_code || null,
    premium,
    premium_until: premium && row.role !== "professor" ? row.premium_until || null : null,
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
  SELECT u.id, u.username, u.role, u.status, u.premium_until, u.created_at,
         rc.code AS referral_code,
         (SELECT COUNT(*) FROM apps a WHERE a.user_id = u.id) AS app_count,
         (SELECT COUNT(*) FROM user_keys k WHERE k.user_id = u.id AND k.status = 'active') AS active_keys,
         (SELECT COUNT(*) FROM user_keys k WHERE k.user_id = u.id AND k.status = 'revoked') AS revoked_keys
    FROM users u LEFT JOIN referral_codes rc ON rc.id = u.referral_code_id`;
