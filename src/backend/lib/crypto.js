// PBKDF2 passwords, API key hashing and the key vault.

async function sha256Hex(input) {
  const data = typeof input === "string" ? encoder.encode(input) : input;
  const digest = await crypto.subtle.digest("SHA-256", data);
  return bytesToHex(new Uint8Array(digest));
}

function constantTimeEqualBytes(a, b) {
  if (!(a instanceof Uint8Array) || !(b instanceof Uint8Array) || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; ++i) diff |= a[i] ^ b[i];
  return diff === 0;
}

function constantTimeEqualString(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  return constantTimeEqualBytes(encoder.encode(a), encoder.encode(b));
}

function pbkdf2Iterations(env) {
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

async function hashPassword(password, env) {
  const iterations = pbkdf2Iterations(env);
  const salt = randomBytes(16);
  const pepper = env.PASSWORD_PEPPER ? `:${env.PASSWORD_PEPPER}` : "";
  const derived = await pbkdf2(password + pepper, salt, iterations, 256);
  return `pbkdf2_sha256$${iterations}$${base64UrlEncode(salt)}$${base64UrlEncode(derived)}`;
}

async function verifyPassword(password, stored, env) {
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

async function hashApiKey(env, key) {
  const pepper = env.KEY_PEPPER ? `${env.KEY_PEPPER}:` : "";
  return sha256Hex(pepper + key);
}

async function keyVaultCipher(env) {
  const secret = env.KEY_VAULT_SECRET || env.KEY_PEPPER;
  if (!secret) return null;
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(`arc-key-vault:${secret}`));
  return crypto.subtle.importKey("raw", digest, "AES-GCM", false, ["encrypt", "decrypt"]);
}

async function sealUniqueKey(env, key) {
  const cipher = await keyVaultCipher(env);
  if (!cipher) return key;
  const iv = randomBytes(12);
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, cipher, encoder.encode(key));
  return `${KEY_VAULT_PREFIX}${base64UrlEncode(iv)}:${base64UrlEncode(new Uint8Array(encrypted))}`;
}

async function openUniqueKey(env, stored) {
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

function generateUniqueKey() {
  return `ARC-${randomToken(24)}`;
}

function isKeyFormatValid(key) {
  return typeof key === "string" && KEY_RE.test(key);
}

function keyPrefix(key) {
  return key.slice(0, 8);
}
