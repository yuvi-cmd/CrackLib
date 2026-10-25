// AES-GCM envelopes for the native resolve and deadhand control APIs.
//
// The native client and the Worker share a static secret. The secret is
// obfuscated in the .so, so this is defence in depth on top of HTTPS rather
// than a substitute for it. Change RESOLVE_CRYPTO_SECRET on the Worker and
// rebuild the .so together when rotating it.

const ENVELOPE_VERSION = 2;
const ENVELOPE_MAX_SKEW_MS = 10 * 60 * 1000;
const ENVELOPE_MAX_PLAINTEXT = 8 * 1024;
const ENVELOPE_ID_RE = /^[A-Za-z0-9_-]{16,64}$/;
const DEFAULT_RESOLVE_CRYPTO_SECRET = "51f46202a1de2cf60e7483272b004187550f5e79dd8f2c59e65a079f91a76508";
const ENVELOPE_SCOPES = new Set(["resolve", "control"]);
const ENVELOPE_KINDS = new Set(["req", "res"]);

let envelopeCipherCache = { secret: "", promise: null };

function isEnvelopeBody(value) {
  return Boolean(
    value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Number(value.v) === ENVELOPE_VERSION &&
    typeof value.id === "string" &&
    typeof value.iv === "string" &&
    typeof value.data === "string",
  );
}

function resolveCryptoSecret(env) {
  return String(env.RESOLVE_CRYPTO_SECRET || DEFAULT_RESOLVE_CRYPTO_SECRET);
}

function resolveCipher(env) {
  const secret = resolveCryptoSecret(env);
  if (envelopeCipherCache.secret !== secret) {
    envelopeCipherCache.secret = secret;
    envelopeCipherCache.promise = (async () => {
      const digest = await crypto.subtle.digest("SHA-256", encoder.encode(`arc-resolve-v2:${secret}`));
      return crypto.subtle.importKey("raw", digest, "AES-GCM", false, ["encrypt", "decrypt"]);
    })();
  }
  return envelopeCipherCache.promise;
}

function envelopeAad(scope, kind, id) {
  if (!ENVELOPE_SCOPES.has(scope) || !ENVELOPE_KINDS.has(kind)) {
    throw new Error("Invalid envelope scope or kind.");
  }
  return encoder.encode(`arcresolve:v2:${scope}:${kind}:${id}`);
}

async function openEnvelope(env, body, scope) {
  if (!isEnvelopeBody(body)) {
    fail(400, "INVALID_ENVELOPE", "An encrypted request envelope is required.");
  }
  const id = body.id;
  if (!ENVELOPE_ID_RE.test(id)) {
    fail(400, "INVALID_ENVELOPE", "The envelope id is invalid.");
  }

  let iv;
  let data;
  try {
    iv = base64UrlDecode(body.iv);
    data = base64UrlDecode(body.data);
  } catch {
    fail(400, "INVALID_ENVELOPE", "The envelope encoding is invalid.");
  }
  if (iv.length !== 12 || data.length < 17) {
    fail(400, "INVALID_ENVELOPE", "The envelope is incomplete.");
  }

  let plaintext;
  try {
    const cipher = await resolveCipher(env);
    plaintext = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv, additionalData: envelopeAad(scope, "req", id), tagLength: 128 },
      cipher,
      data,
    );
  } catch {
    fail(400, "INVALID_ENVELOPE", "The encrypted request could not be opened.");
  }
  if (plaintext.byteLength > ENVELOPE_MAX_PLAINTEXT) {
    fail(413, "PAYLOAD_TOO_LARGE", "The encrypted request is too large.");
  }

  let payload;
  try {
    payload = JSON.parse(decoder.decode(plaintext));
  } catch {
    fail(400, "INVALID_ENVELOPE", "The encrypted request payload is malformed.");
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    fail(400, "INVALID_ENVELOPE", "The encrypted request payload is malformed.");
  }
  if (payload.id !== id) {
    fail(400, "INVALID_ENVELOPE", "The envelope id does not match.");
  }
  const timestamp = Number(payload.ts);
  if (!Number.isFinite(timestamp) || Math.abs(Date.now() - timestamp) > ENVELOPE_MAX_SKEW_MS) {
    fail(401, "STALE_ENVELOPE", "The encrypted request has expired. Check the device clock.");
  }
  return { id, payload };
}

async function sealEnvelope(env, scope, kind, id, payload) {
  if (!ENVELOPE_ID_RE.test(id)) {
    fail(500, "INTERNAL_ERROR", "Could not create an envelope id.");
  }
  const bytes = encoder.encode(JSON.stringify(payload));
  if (bytes.byteLength > ENVELOPE_MAX_PLAINTEXT) {
    fail(500, "INTERNAL_ERROR", "The encrypted response is too large.");
  }
  const iv = randomBytes(12);
  const cipher = await resolveCipher(env);
  const sealed = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: envelopeAad(scope, kind, id), tagLength: 128 },
    cipher,
    bytes,
  );
  return {
    v: ENVELOPE_VERSION,
    id,
    iv: base64UrlEncode(iv),
    data: base64UrlEncode(new Uint8Array(sealed)),
  };
}
