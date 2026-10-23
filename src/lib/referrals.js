import { randomFromAlphabet } from "./crypto.js";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function normalizeReferralCode(value) {
  return String(value ?? "").trim().toUpperCase();
}

export function generateReferralCode() {
  return `ARC-${randomFromAlphabet(8, CODE_ALPHABET)}`;
}

export function referralRemaining(referral) {
  return Math.max(0, Number(referral.account_limit) - Number(referral.registrations_used));
}

export function referralIsExpired(referral, now = new Date()) {
  if (!referral.expires_at) return false;
  const expires = new Date(referral.expires_at);
  return Number.isNaN(expires.getTime()) || expires.getTime() <= now.getTime();
}

export function referralIsUsable(referral, now = new Date()) {
  return (
    referral &&
    referral.status === "active" &&
    !referralIsExpired(referral, now) &&
    Number(referral.registrations_used) < Number(referral.account_limit)
  );
}

export async function reserveReferral(env, code, nowIso) {
  return env.DB.prepare(
    `UPDATE referral_codes
        SET registrations_used = registrations_used + 1,
            updated_at = ?1
      WHERE code = ?2 COLLATE NOCASE
        AND status = 'active'
        AND (expires_at IS NULL OR expires_at > ?1)
        AND registrations_used < account_limit
      RETURNING id, code, account_limit, registrations_used, created_by`,
  )
    .bind(nowIso, code)
    .first();
}

export async function releaseReferral(env, referralId, nowIso) {
  if (!referralId) return;
  await env.DB.prepare(
    `UPDATE referral_codes
        SET registrations_used = CASE WHEN registrations_used > 0 THEN registrations_used - 1 ELSE 0 END,
            updated_at = ?
      WHERE id = ?`,
  )
    .bind(nowIso, referralId)
    .run();
}
