import { randomToken, hashApiKey } from "./crypto.js";

export const MAX_ACTIVE_KEYS = 2;

const KEY_RE = /^ARC-[A-Za-z0-9_-]{20,64}$/;

export function generateUniqueKey() {
  return `ARC-${randomToken(24)}`;
}

export function isKeyFormatValid(key) {
  return typeof key === "string" && KEY_RE.test(key);
}

export function keyPrefix(key) {
  return key.slice(0, 8);
}

export async function hashUniqueKey(env, key) {
  return hashApiKey(env, key);
}
