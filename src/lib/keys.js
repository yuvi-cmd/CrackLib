import {
  randomToken,
  randomBytes,
  hashApiKey,
  base64UrlEncode,
  base64UrlDecode,
} from "./crypto.js";

export const MAX_ACTIVE_KEYS = 2;

const KEY_RE = /^ARC-[A-Za-z0-9_-]{20,64}$/;
const KEY_VAULT_PREFIX = "enc:v1:";
const encoder = new TextEncoder();
const decoder = new TextDecoder();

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

async function keyVaultCipher(env) {
  const secret = env.KEY_VAULT_SECRET || env.KEY_PEPPER;
  if (!secret) return null;
  const digest = await crypto.subtle.digest(
    "SHA-256",
    encoder.encode(`arc-key-vault:${secret}`),
  );
  return crypto.subtle.importKey("raw", digest, "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
}

export async function sealUniqueKey(env, key) {
  const cipher = await keyVaultCipher(env);
  if (!cipher) return key;
  const iv = randomBytes(12);
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    cipher,
    encoder.encode(key),
  );
  return `${KEY_VAULT_PREFIX}${base64UrlEncode(iv)}:${base64UrlEncode(
    new Uint8Array(encrypted),
  )}`;
}

export async function openUniqueKey(env, stored) {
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
