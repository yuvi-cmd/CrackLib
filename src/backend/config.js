// Backend configuration, limits and shared constants.

const SESSION_COOKIE = "arc_session";
const CSRF_COOKIE = "arc_csrf";
const MAX_ACTIVE_KEYS = 2;
const DEFAULT_PROFESSOR_USERNAME = "admin";
const DEFAULT_PROFESSOR_PASSWORD = "admin123";
const DEFAULT_REFERRAL_CODE = "ARC-2026";
const KEY_RE = /^ARC-[A-Za-z0-9_-]{20,64}$/;
const USERNAME_RE = /^[a-zA-Z0-9_]{3,24}$/;
const PACKAGE_RE = /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/;
const LIB_RE = /^[A-Za-z0-9._-]{1,128}\.so$/;
const REFERRAL_RE = /^[A-Z0-9_-]{3,64}$/;
const KEY_VAULT_PREFIX = "enc:v1:";
const BASE64URL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const encoder = new TextEncoder();
const decoder = new TextDecoder();

const COMMON_PASSWORDS = new Set([
  "password", "password1", "password123", "12345678", "123456789",
  "qwerty12", "qwerty123", "admin123", "letmein1", "welcome1",
  "iloveyou", "abc12345", "changeme",
]);
