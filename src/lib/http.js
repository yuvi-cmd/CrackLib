export class ApiError extends Error {
  constructor(status, code, message) {
    super(message || code);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export function fail(status, code, message) {
  throw new ApiError(status, code, message);
}

export function json(data, status = 200, options = {}) {
  const headers = new Headers(options.headers || {});
  headers.set("content-type", "application/json; charset=utf-8");
  headers.set("cache-control", "no-store");
  headers.set("x-content-type-options", "nosniff");
  for (const cookie of options.cookies || []) headers.append("set-cookie", cookie);
  return new Response(JSON.stringify(data), { status, headers });
}

export function noContent() {
  return new Response(null, {
    status: 204,
    headers: {
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

export async function readPayload(request, maxBytes = 64 * 1024) {
  const declared = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(declared) && declared > maxBytes) {
    fail(413, "PAYLOAD_TOO_LARGE", "Request body is too large.");
  }
  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > maxBytes) {
    fail(413, "PAYLOAD_TOO_LARGE", "Request body is too large.");
  }
  if (!text) return {};

  const type = (request.headers.get("content-type") || "").toLowerCase();
  try {
    if (type.includes("application/json")) {
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        fail(400, "BAD_REQUEST", "JSON body must be an object.");
      }
      return parsed;
    }
    if (type.includes("application/x-www-form-urlencoded")) {
      return Object.fromEntries(new URLSearchParams(text));
    }
    if (text.trim().startsWith("{")) {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
    }
  } catch (err) {
    if (err instanceof ApiError) throw err;
    fail(400, "BAD_REQUEST", "Malformed request body.");
  }
  return { raw: text };
}

export function getCookie(request, name) {
  const header = request.headers.get("cookie");
  if (!header) return null;
  const parts = header.split(";");
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      const value = part.slice(idx + 1).trim();
      try {
        return decodeURIComponent(value);
      } catch {
        return value;
      }
    }
  }
  return null;
}

export function isSecureRequest(request, env) {
  const mode = String(env.COOKIE_SECURE || "auto").toLowerCase();
  if (mode === "true" || mode === "1") return true;
  if (mode === "false" || mode === "0") return false;
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return false;
  }
}

export function serializeCookie(request, env, name, value, options = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`, "Path=/"];
  if (options.maxAge !== undefined) parts.push(`Max-Age=${Math.max(0, Math.floor(options.maxAge))}`);
  if (options.httpOnly) parts.push("HttpOnly");
  parts.push(`SameSite=${options.sameSite || "Lax"}`);
  if (options.secure !== false && isSecureRequest(request, env)) parts.push("Secure");
  return parts.join("; ");
}

export function appendSetCookies(headers, cookies) {
  for (const cookie of cookies) headers.append("set-cookie", cookie);
  return headers;
}

export function clientIp(request) {
  const cf = request.headers.get("cf-connecting-ip");
  if (cf) return cf.trim();
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return "0.0.0.0";
}

export function assertSameOrigin(request, env) {
  const origin = request.headers.get("origin");
  if (!origin) return;
  let expected = env.APP_ORIGIN ? String(env.APP_ORIGIN).replace(/\/+$/, "") : "";
  if (!expected) {
    try {
      expected = new URL(request.url).origin;
    } catch {
      fail(403, "FORBIDDEN", "Cross-origin request blocked.");
    }
  }
  if (origin !== expected) {
    fail(403, "FORBIDDEN", "Cross-origin request blocked.");
  }
}

export function requireMethod(request, method) {
  if (request.method !== method) {
    fail(405, "METHOD_NOT_ALLOWED", "Method not allowed.");
  }
}
