const encoder = new TextEncoder();
const BASE64URL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

export function bytesToHex(bytes) {
  let out = "";
  for (const byte of bytes) out += byte.toString(16).padStart(2, "0");
  return out;
}

export function base64UrlEncode(bytes) {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function base64UrlDecode(value) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (value.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; ++i) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function randomBytes(length) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}

export function randomToken(byteLength = 32) {
  return base64UrlEncode(randomBytes(byteLength));
}

export function randomFromAlphabet(length, alphabet = BASE64URL) {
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

export async function sha256Hex(input) {
  const data = typeof input === "string" ? encoder.encode(input) : input;
  const digest = await crypto.subtle.digest("SHA-256", data);
  return bytesToHex(new Uint8Array(digest));
}

export function constantTimeEqualBytes(a, b) {
  if (!(a instanceof Uint8Array) || !(b instanceof Uint8Array) || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; ++i) diff |= a[i] ^ b[i];
  return diff === 0;
}

export function constantTimeEqualString(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  return constantTimeEqualBytes(encoder.encode(a), encoder.encode(b));
}

function parseIterations(env) {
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

export async function hashPassword(password, env = {}) {
  const iterations = parseIterations(env);
  const salt = randomBytes(16);
  const pepper = env.PASSWORD_PEPPER ? `:${env.PASSWORD_PEPPER}` : "";
  const derived = await pbkdf2(password + pepper, salt, iterations, 256);
  return `pbkdf2_sha256$${iterations}$${base64UrlEncode(salt)}$${base64UrlEncode(derived)}`;
}

export async function verifyPassword(password, stored, env = {}) {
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

export async function hashApiKey(env, key) {
  const pepper = env.KEY_PEPPER ? `${env.KEY_PEPPER}:` : "";
  return sha256Hex(pepper + key);
}
