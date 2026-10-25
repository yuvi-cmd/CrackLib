// Public configuration route.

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
    free_app_limit: FREE_APP_LIMIT,
    free_daily_resolve_limit: FREE_DAILY_RESOLVE_LIMIT,
    premium_plans: PREMIUM_PLANS,
    premium_contact: PREMIUM_CONTACT,
    premium_telegram_url: PREMIUM_TELEGRAM_URL,
    default_referral_code: referral ? referral.code : null,
    default_referral_valid: referral ? referralView(referral).usable : false,
    default_admin_warning: Boolean(professor && professor.username.toLowerCase() === DEFAULT_PROFESSOR_USERNAME),
  });
}
