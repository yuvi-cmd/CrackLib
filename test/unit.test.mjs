import test from "node:test";
import assert from "node:assert/strict";

import {
  base64UrlDecode,
  base64UrlEncode,
  hashApiKey,
  hashPassword,
  randomToken,
  sha256Hex,
  verifyPassword,
} from "../src/lib/crypto.js";
import {
  validateAccountLimit,
  validateAppName,
  validateDescription,
  validateExpiry,
  validateLibName,
  validatePackageName,
  validatePassword,
  validateUrl,
  validateUsername,
  parsePagination,
  escapeLike,
} from "../src/lib/validate.js";
import {
  generateReferralCode,
  normalizeReferralCode,
  referralIsExpired,
  referralIsUsable,
  referralRemaining,
} from "../src/lib/referrals.js";
import {
  MAX_ACTIVE_KEYS,
  generateUniqueKey,
  isKeyFormatValid,
  keyPrefix,
  sealUniqueKey,
  openUniqueKey,
} from "../src/lib/keys.js";

const env = { PBKDF2_ITERATIONS: "10000", PASSWORD_PEPPER: "test-pepper", KEY_PEPPER: "test-key-pepper" };

test("base64url round-trips arbitrary bytes", () => {
  const bytes = Uint8Array.from([0, 1, 2, 250, 251, 252, 253, 254, 255]);
  const encoded = base64UrlEncode(bytes);
  assert.equal(encoded.includes("+"), false);
  assert.equal(encoded.includes("/"), false);
  assert.equal(encoded.includes("="), false);
  assert.deepEqual(base64UrlDecode(encoded), bytes);
});

test("randomToken produces URL-safe unique values", () => {
  const first = randomToken(24);
  const second = randomToken(24);
  assert.notEqual(first, second);
  assert.match(first, /^[A-Za-z0-9_-]+$/);
  assert.equal(base64UrlDecode(first).length, 24);
});

test("sha256Hex matches a known digest", async () => {
  assert.equal(
    await sha256Hex(""),
    "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  );
  assert.equal((await sha256Hex("arc")).length, 64);
  assert.equal(await sha256Hex("arc"), await sha256Hex("arc"));
  assert.notEqual(await sha256Hex("arc"), await sha256Hex("arc "));
});

test("password hashing uses PBKDF2 and verifies correctly", async () => {
  const stored = await hashPassword("StrongPass1", env);
  assert.match(stored, /^pbkdf2_sha256\$10000\$[A-Za-z0-9_-]+\$[A-Za-z0-9_-]+$/);
  assert.equal(await verifyPassword("StrongPass1", stored, env), true);
  assert.equal(await verifyPassword("WrongPass1", stored, env), false);
  assert.equal(await verifyPassword("StrongPass1", stored, { ...env, PASSWORD_PEPPER: "other" }), false);
  assert.equal(await verifyPassword("StrongPass1", "garbage", env), false);
});

test("password hashes use unique salts", async () => {
  const first = await hashPassword("StrongPass1", env);
  const second = await hashPassword("StrongPass1", env);
  assert.notEqual(first, second);
});

test("password hashing caps iterations at the Workers WebCrypto limit", async () => {
  const hash = await hashPassword("StrongPass1", {
    ...env,
    PBKDF2_ITERATIONS: "210000",
  });
  assert.match(hash, /^pbkdf2_sha256\$100000\$/);
});

test("verifyPassword rejects unsupported iteration counts", async () => {
  const salt = base64UrlEncode(new Uint8Array(16));
  const digest = base64UrlEncode(new Uint8Array(32));
  const stored = `pbkdf2_sha256$210000$${salt}$${digest}`;
  assert.equal(await verifyPassword("StrongPass1", stored, env), false);
});

test("API key hashing is deterministic and supports an optional pepper", async () => {
  const key = "ARC-abcdefghijklmnopqrstuvwxyz012345";
  const a = await hashApiKey(env, key);
  const b = await hashApiKey(env, key);
  const c = await hashApiKey({ ...env, KEY_PEPPER: "different" }, key);
  assert.equal(a, b);
  assert.notEqual(a, c);
  assert.equal(a.length, 64);
});

test("unique keys match the resolver format", () => {
  const key = generateUniqueKey();
  assert.match(key, /^ARC-/);
  assert.equal(isKeyFormatValid(key), true);
  assert.equal(keyPrefix(key).length, 8);
  assert.equal(MAX_ACTIVE_KEYS, 2);
  assert.equal(isKeyFormatValid("ARC-short"), false);
  assert.equal(isKeyFormatValid("not-a-key"), false);
  assert.equal(isKeyFormatValid(`${key}!`), false);
});

test("key vault seals and opens copyable keys", async () => {
  const key = generateUniqueKey();
  const plain = await sealUniqueKey({}, key);
  assert.equal(plain, key);
  assert.equal(await openUniqueKey({}, plain), key);

  const sealed = await sealUniqueKey({ KEY_VAULT_SECRET: "vault-secret" }, key);
  assert.notEqual(sealed, key);
  assert.match(sealed, /^enc:v1:/);
  assert.equal(await openUniqueKey({ KEY_VAULT_SECRET: "vault-secret" }, sealed), key);
  assert.equal(await openUniqueKey({ KEY_VAULT_SECRET: "wrong-secret" }, sealed), null);
  assert.equal(await openUniqueKey({}, sealed), null);
});

test("username validation", () => {
  assert.equal(validateUsername("  user_1  "), "user_1");
  assert.throws(() => validateUsername("ab"), /3-24/);
  assert.throws(() => validateUsername("bad name"), /3-24/);
  assert.throws(() => validateUsername("a".repeat(25)), /3-24/);
});

test("password policy", () => {
  assert.equal(validatePassword("ArcTest123"), "ArcTest123");
  assert.throws(() => validatePassword("short1"), /8-128/);
  assert.throws(() => validatePassword("onlyletters"), /letter and one number/);
  assert.throws(() => validatePassword("12345678"), /letter and one number/);
  assert.throws(() => validatePassword("password123"), /too common/);
  assert.throws(() => validatePassword("a1".repeat(70)), /8-128/);
});

test("package, library and app name validation", () => {
  assert.equal(validatePackageName("com.example.game"), "com.example.game");
  assert.equal(validatePackageName(" package:com.example.game "), "com.example.game");
  assert.equal(validatePackageName('"com.example.game"'), "com.example.game");
  assert.throws(() => validatePackageName("nodot"), /package/i);
  assert.throws(() => validatePackageName("com..double"), /package/i);
  assert.equal(validateLibName("libarc.so"), "libarc.so");
  assert.equal(validateLibName("libarc"), "libarc.so");
  assert.equal(validateLibName("libarc.SO"), "libarc.so");
  assert.equal(validateLibName("lib/arm64-v8a/libil2cpp.so"), "libil2cpp.so");
  assert.equal(validateLibName("../libarc.so"), "libarc.so");
  assert.equal(validateLibName("C:\\libs\\libarc.SO"), "libarc.so");
  assert.throws(() => validateLibName("lib/"), /\.so/);
  assert.equal(validateAppName(" My Game ", "fallback"), "My Game");
  assert.equal(validateAppName("", "com.example.game"), "com.example.game");
});

test("URL validation blocks insecure and private targets", () => {
  assert.equal(validateUrl("https://cdn.example.com/lib.so"), "https://cdn.example.com/lib.so");
  assert.equal(validateUrl("cdn.example.com/lib.so"), "https://cdn.example.com/lib.so");
  assert.equal(validateUrl("//cdn.example.com/lib.so"), "https://cdn.example.com/lib.so");
  assert.throws(() => validateUrl("http://cdn.example.com/lib.so"), /https/);
  assert.throws(() => validateUrl("ftp://cdn.example.com/lib.so"), /https/);
  assert.throws(() => validateUrl("https://localhost/lib.so"), /private/);
  assert.throws(() => validateUrl("https://127.0.0.1/lib.so"), /private/);
  assert.throws(() => validateUrl("https://192.168.1.5/lib.so"), /private/);
  assert.throws(() => validateUrl("https://10.1.2.3/lib.so"), /private/);
  assert.throws(() => validateUrl("https://user:pass@example.com/lib.so"), /credentials/);
  assert.equal(
    validateUrl("http://cdn.example.com/lib.so", { ALLOW_HTTP_URLS: "true" }),
    "http://cdn.example.com/lib.so",
  );
  assert.equal(
    validateUrl("https://localhost/lib.so", { ALLOW_PRIVATE_URLS: "true" }),
    "https://localhost/lib.so",
  );
});

test("referral helpers", () => {
  const active = {
    status: "active",
    account_limit: 5,
    registrations_used: 2,
    expires_at: new Date(Date.now() + 60000).toISOString(),
  };
  assert.equal(referralRemaining(active), 3);
  assert.equal(referralIsExpired(active), false);
  assert.equal(referralIsUsable(active), true);
  assert.equal(referralIsUsable({ ...active, status: "disabled" }), false);
  assert.equal(referralIsUsable({ ...active, registrations_used: 5 }), false);
  assert.equal(referralIsUsable({ ...active, expires_at: "2000-01-01T00:00:00.000Z" }), false);
  assert.equal(referralIsExpired({ expires_at: "not-a-date" }), true);
  assert.equal(normalizeReferralCode("  arc-abcd  "), "ARC-ABCD");
  assert.match(generateReferralCode(), /^ARC-[A-Z2-9]{8}$/);
});

test("referral code alphabet excludes ambiguous characters", () => {
  for (let i = 0; i < 50; ++i) {
    const code = generateReferralCode();
    assert.equal(/[IO01]/.test(code), false);
  }
});

test("account limits", () => {
  assert.equal(validateAccountLimit("10"), 10);
  assert.throws(() => validateAccountLimit("0"), /1 and 100000/);
  assert.throws(() => validateAccountLimit("1.5"), /1 and 100000/);
  assert.throws(() => validateAccountLimit("100001"), /1 and 100000/);
});

test("expiry validation", () => {
  assert.equal(validateExpiry(""), null);
  assert.equal(validateExpiry(null), null);
  assert.match(validateExpiry("2030-01-01T00:00:00Z"), /^2030-01-01T00:00:00\.000Z$/);
  assert.throws(() => validateExpiry("not-a-date"), /valid date/);
  assert.throws(() => validateExpiry("2000-01-01T00:00:00Z", { requireFuture: true }), /future/);
});

test("description and pagination", () => {
  assert.equal(validateDescription("  batch one  "), "batch one");
  assert.throws(() => validateDescription("x".repeat(201)), /200/);
  const url = new URL("https://example.com/api?page=3&limit=500");
  const paging = parsePagination(url, { defaultLimit: 20, maxLimit: 100 });
  assert.deepEqual(paging, { page: 3, limit: 100, offset: 200 });
  const fallback = parsePagination(new URL("https://example.com/api"), { defaultLimit: 20 });
  assert.deepEqual(fallback, { page: 1, limit: 20, offset: 0 });
  assert.equal(escapeLike("100%_ok\\"), "100\\%\\_ok\\\\");
});
