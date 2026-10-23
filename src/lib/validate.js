import { ApiError } from "./http.js";

const USERNAME_RE = /^[a-zA-Z0-9_]{3,24}$/;
const PACKAGE_RE = /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/;
const LIB_RE = /^[A-Za-z0-9._-]{1,128}\.so$/;
const REFERRAL_RE = /^[A-Z0-9_-]{3,64}$/;

const COMMON_PASSWORDS = new Set([
  "password",
  "password1",
  "password123",
  "12345678",
  "123456789",
  "qwerty12",
  "qwerty123",
  "admin123",
  "letmein1",
  "welcome1",
  "iloveyou",
  "abc12345",
  "changeme",
]);

function bad(message) {
  throw new ApiError(400, "VALIDATION_ERROR", message);
}

export function validateUsername(value) {
  const username = String(value ?? "").trim();
  if (!USERNAME_RE.test(username)) {
    bad("Username must be 3-24 characters using letters, numbers or underscore.");
  }
  return username;
}

export function validatePassword(value) {
  const password = String(value ?? "");
  if (password.length < 8 || password.length > 128) {
    bad("Password must be 8-128 characters.");
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    bad("Password must contain at least one letter and one number.");
  }
  if (COMMON_PASSWORDS.has(password.toLowerCase())) {
    bad("This password is too common. Choose a stronger password.");
  }
  return password;
}

export function validateReferralInput(value) {
  const code = String(value ?? "").trim().toUpperCase();
  if (!REFERRAL_RE.test(code)) {
    throw new ApiError(400, "VALIDATION_ERROR", "A valid referral code is required.");
  }
  return code;
}

export function validatePackageName(value) {
  let pkg = String(value ?? "").trim().replace(/^package\s*[:=]\s*/i, "").trim();
  if (
    pkg.length >= 2 &&
    ((pkg.startsWith('"') && pkg.endsWith('"')) ||
      (pkg.startsWith("'") && pkg.endsWith("'")))
  ) {
    pkg = pkg.slice(1, -1).trim();
  }
  if (!pkg || pkg.length > 255 || !PACKAGE_RE.test(pkg)) {
    bad("Package name must look like com.example.game.");
  }
  return pkg;
}

export function validateLibName(value) {
  let lib = String(value ?? "").trim();
  lib = lib.split(/[\\/]/).pop() || "";
  if (/\.so$/i.test(lib)) lib = `${lib.slice(0, -3)}.so`;
  else lib = `${lib}.so`;
  if (!lib || !LIB_RE.test(lib) || lib.includes("..") || lib.startsWith(".")) {
    bad("Library name must be a file name ending in .so, e.g. libarc.so.");
  }
  return lib;
}

export function validateAppName(value, fallback = "") {
  const name = String(value ?? "").trim();
  if (!name) return fallback;
  if (name.length > 64) bad("App name is too long (maximum 64 characters).");
  return name;
}

function isPrivateIpv4(host) {
  const match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!match) return false;
  const parts = match.slice(1).map((part) => Number(part));
  if (parts.some((part) => part > 255)) return true;
  const [a, b] = parts;
  if (a === 10 || a === 0 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

function isPrivateHost(hostname) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost")) return true;
  if (host.includes(":")) {
    return (
      host === "::1" ||
      host === "::" ||
      host.startsWith("fc") ||
      host.startsWith("fd") ||
      host.startsWith("fe80")
    );
  }
  if (!host.includes(".")) return true;
  if (isPrivateIpv4(host)) return true;
  return false;
}

export function validateUrl(value, env = {}) {
  let raw = String(value ?? "").trim();
  if (!raw || raw.length > 2048) bad("URL is required and must be at most 2048 characters.");
  if (raw.startsWith("//")) raw = raw.slice(2);
  if (!/^[a-z][a-z0-9+.-]*:/i.test(raw)) raw = `https://${raw}`;

  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    bad("Enter a valid URL, for example https://example.com/libgame.so.");
  }

  const allowHttp = String(env.ALLOW_HTTP_URLS || "false").toLowerCase() === "true";
  const allowPrivate = String(env.ALLOW_PRIVATE_URLS || "false").toLowerCase() === "true";

  if (parsed.protocol !== "https:" && !(allowHttp && parsed.protocol === "http:")) {
    bad("URL must use https://.");
  }
  if (parsed.username || parsed.password) {
    bad("URL must not contain credentials.");
  }
  if (!parsed.hostname) bad("URL must include a host.");
  if (!allowPrivate && isPrivateHost(parsed.hostname)) {
    bad("URL must not point to a local or private host.");
  }

  return parsed.toString();
}

export function parsePagination(url, options = {}) {
  const defaultLimit = options.defaultLimit ?? 20;
  const maxLimit = options.maxLimit ?? 100;
  const page = Math.max(1, Number.parseInt(url.searchParams.get("page") || "1", 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, Number.parseInt(url.searchParams.get("limit") || String(defaultLimit), 10) || defaultLimit));
  return { page, limit, offset: (page - 1) * limit };
}

export function validateAccountLimit(value) {
  const limit = Number(value);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100000) {
    bad("Account limit must be an integer between 1 and 100000.");
  }
  return limit;
}

export function validateExpiry(value, { requireFuture = false } = {}) {
  if (value === undefined || value === null || String(value).trim() === "") return null;
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) bad("Expiry must be a valid date/time.");
  if (requireFuture && date.getTime() <= Date.now()) bad("Expiry must be in the future.");
  return date.toISOString();
}

export function escapeLike(value) {
  return String(value ?? "").replace(/[\\%_]/g, (match) => `\\${match}`);
}

export function validateDescription(value) {
  const description = String(value ?? "").trim();
  if (description.length > 200) bad("Description is too long (maximum 200 characters).");
  return description;
}
