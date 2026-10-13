/* CrackLib Panel — Cloudflare Workers + D1 (single file)
 * Pages: / (landing+login), /register?ref=CODE, /{username}/ (user panel), /admin
 * Lib API: POST /api/validate  (protocol README/panel me) */

const LIB_KEY = 'MySecretKey2026_VIP';
const USER_SESS_DAYS = 30;
const ADMIN_SESS_HOURS = 12;
const BUILD_TAG = 'b6-next-mobile';
// Built-in fallback login (dashboard secrets set karne par wahi jeetenge).
// Secrets lagane ke baad inhe hata dena + password badal dena.
const FALLBACK_ADMIN_USER = 'admin';
const FALLBACK_ADMIN_PASS = 'admin123';
const FALLBACK_SESSION_SECRET = 'mLT73TH0LSsZLyX_Jy4IzWuqXHf--GsvOIbFiG6n-vT8syx-';
function cfgVal(env, k, fb) {
  const v = env[k];
  return (typeof v === 'string' && v.trim()) ? v : fb;
}

/* ---------------- bytes / hex / xor ---------------- */
function hexToBytes(h) {
  const a = new Uint8Array(h.length / 2);
  for (let i = 0; i < a.length; i++) a[i] = parseInt(h.substr(i * 2, 2), 16);
  return a;
}
function bytesToHex(b) {
  let s = '';
  for (let i = 0; i < b.length; i++) s += b[i].toString(16).padStart(2, '0');
  return s;
}
function xorBytes(data, key) {
  const o = new Uint8Array(data.length);
  for (let i = 0; i < data.length; i++) o[i] = data[i] ^ key[i % key.length];
  return o;
}
const te = new TextEncoder(), td = new TextDecoder();
function libDecrypt(hex) {
  try { return td.decode(xorBytes(hexToBytes(hex), te.encode(LIB_KEY))); }
  catch (e) { return ''; }
}
function libEncrypt(str) {
  return bytesToHex(xorBytes(te.encode(str), te.encode(LIB_KEY)));
}

/* ---------------- crypto ---------------- */
async function hmacHex(secret, msg) {
  const k = await crypto.subtle.importKey('raw', te.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const s = await crypto.subtle.sign('HMAC', k, te.encode(msg));
  return bytesToHex(new Uint8Array(s));
}
function safeEq(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
function randHex(n) {
  const b = new Uint8Array(n);
  crypto.getRandomValues(b);
  return bytesToHex(b);
}
async function hashPassword(pw, saltHex) {
  const km = await crypto.subtle.importKey('raw', te.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: hexToBytes(saltHex), iterations: 100000 }, km, 256);
  return bytesToHex(new Uint8Array(bits));
}
function randRef() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const b = new Uint8Array(6);
  crypto.getRandomValues(b);
  let s = '';
  for (let i = 0; i < 6; i++) s += abc[b[i] % abc.length];
  return s;
}

/* ---------------- cookies / sessions ---------------- */
function getCookies(req) {
  const h = req.headers.get('Cookie') || '';
  const o = {};
  h.split(';').forEach(p => {
    const i = p.indexOf('=');
    if (i > 0) o[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return o;
}
async function makeSession(env, kind, id, ttlSec) {
  const exp = Math.floor(Date.now() / 1000) + ttlSec;
  const body = kind + '|' + id + '|' + exp;
  const sig = await hmacHex(cfgVal(env, 'SESSION_SECRET', FALLBACK_SESSION_SECRET), body);
  return id + '.' + exp + '.' + sig;
}
async function checkSession(env, kind, val) {
  if (!val) return null;
  const p = val.split('.');
  if (p.length !== 3) return null;
  const exp = parseInt(p[1], 10);
  if (!exp || exp < Math.floor(Date.now() / 1000)) return null;
  const body = kind + '|' + p[0] + '|' + p[1];
  const sig = await hmacHex(cfgVal(env, 'SESSION_SECRET', FALLBACK_SESSION_SECRET), body);
  if (!safeEq(sig, p[2])) return null;
  return p[0];
}
function cookieHeader(req, name, val, maxAge) {
  const secure = new URL(req.url).protocol === 'https:' ? '; Secure' : '';
  if (val === null) return name + '=; Path=/; Max-Age=0; HttpOnly' + secure + '; SameSite=Lax';
  return name + '=' + encodeURIComponent(val) + '; Path=/; Max-Age=' + maxAge + '; HttpOnly' + secure + '; SameSite=Lax';
}
function json(data, status, extraHeaders) {
  const h = Object.assign({ 'Content-Type': 'application/json' }, extraHeaders || {});
  return new Response(JSON.stringify(data), { status: status || 200, headers: h });
}
async function needUser(req, env) {
  const uid = await checkSession(env, 'u', getCookies(req).sess);
  if (!uid) return { err: json({ ok: false, error: 'login required' }, 401) };
  const u = await env.DB.prepare('SELECT id,name,username,ref_code,blocked,created_at FROM users WHERE id=?').bind(uid).first();
  if (!u || u.blocked) return { err: json({ ok: false, error: 'blocked' }, 403) };
  return { user: u };
}
async function needAdmin(req, env) {
  const a = await checkSession(env, 'a', getCookies(req).asess);
  if (a !== '1') return { err: json({ ok: false, error: 'admin login required' }, 401) };
  return {};
}
function nowSec() { return Math.floor(Date.now() / 1000); }

/* ================= auto-schema (manual SQL ki need nahi) =================
   Pehli request par tables/indexes khud ban jate hain + purana pkgs layout
   migrate ho jata hai. D1 Console me schema paste karne ki zaroorat nahi. */
const SCHEMA_DDL = [
  `CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, username TEXT NOT NULL UNIQUE, pass_hash TEXT NOT NULL, pass_salt TEXT NOT NULL, ref_code TEXT NOT NULL UNIQUE, referred_by INTEGER, blocked INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS user_urls (user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, panel_url TEXT NOT NULL DEFAULT '', endpoints TEXT NOT NULL DEFAULT '["/connect","/server","/api/verify","/api.php","/api/license"]', target TEXT NOT NULL DEFAULT '', refresh INTEGER NOT NULL DEFAULT 300, updated_at INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS hits (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, pkg TEXT NOT NULL DEFAULT '', ip TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS keys (k TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, name TEXT NOT NULL DEFAULT 'key', created_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS loaders (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, name TEXT NOT NULL DEFAULT 'Default', pkg TEXT NOT NULL, url TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL, UNIQUE(user_id, pkg))`,
  `CREATE TABLE IF NOT EXISTS refcodes (code TEXT PRIMARY KEY, owner_user_id INTEGER, duration_days INTEGER NOT NULL DEFAULT 0, expires_at INTEGER NOT NULL DEFAULT 0, is_default INTEGER NOT NULL DEFAULT 0, max_uses INTEGER NOT NULL DEFAULT 0, uses INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_hits_user ON hits(user_id, id DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_hits_time ON hits(created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_loaders_user ON loaders(user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_loaders_pkg ON loaders(pkg)`
];
async function ensureSchema(env) {
  for (const sql of SCHEMA_DDL) {
    try { await env.DB.prepare(sql).run(); } catch (e) { /* exists / retry next boot */ }
  }
  try {
    const has = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='pkgs'").first();
    if (has) {
      await env.DB.prepare(`INSERT INTO loaders (user_id,name,pkg,url,created_at) SELECT p.user_id, p.pkg, p.pkg, IFNULL(u.panel_url,''), strftime('%s','now') FROM pkgs p LEFT JOIN user_urls u ON u.user_id=p.user_id WHERE NOT EXISTS (SELECT 1 FROM loaders l WHERE l.pkg=p.pkg AND l.user_id=p.user_id)`).run();
      await env.DB.prepare('DROP TABLE IF EXISTS pkgs').run();
    }
  } catch (e) { /* next boot retry */ }
}
let schemaPromise = null;
function ensureSchemaOnce(env) {
  if (!schemaPromise) schemaPromise = ensureSchema(env).catch(() => {});
  return schemaPromise;
}

/* ================= API: public ================= */
async function apiRegister(req, env) {
  let b;
  try { b = await req.json(); } catch (e) { return json({ ok: false, error: 'bad json' }, 400); }
  const name = String(b.name || '').trim().slice(0, 40);
  let username = String(b.username || '').trim().toLowerCase().slice(0, 20);
  const password = String(b.password || '');
  const ref = String(b.ref || '').trim().toUpperCase().slice(0, 12);
  if (!name) return json({ ok: false, error: 'name required' }, 400);
  if (!/^[a-z0-9_]{3,20}$/.test(username)) return json({ ok: false, error: 'username: a-z 0-9 _ , 3-20 chars' }, 400);
  if (password.length < 4) return json({ ok: false, error: 'password min 4 chars' }, 400);
  if (!ref) return json({ ok: false, error: 'referral code required — admin se lo' }, 400);
  const exists = await env.DB.prepare('SELECT id FROM users WHERE username=?').bind(username).first();
  if (exists) return json({ ok: false, error: 'username taken' }, 409);
  let referred_by = null;
  if (ref) {
    const ac = await env.DB.prepare('SELECT code,expires_at,max_uses,uses FROM refcodes WHERE code=?').bind(ref).first();
    if (ac) {
      if ((ac.expires_at && ac.expires_at < nowSec()) || (ac.max_uses && ac.uses >= ac.max_uses)) return json({ ok: false, error: 'referral code expired' }, 400);
      await env.DB.prepare('UPDATE refcodes SET uses=uses+1 WHERE code=?').bind(ref).run();
    } else {
      const r = await env.DB.prepare('SELECT id FROM users WHERE ref_code=?').bind(ref).first();
      if (!r) return json({ ok: false, error: 'invalid referral code' }, 400);
      referred_by = r.id;
    }
  }
  let ref_code = randRef();
  for (let i = 0; i < 5; i++) {
    const c = await env.DB.prepare('SELECT id FROM users WHERE ref_code=?').bind(ref_code).first();
    if (!c) break;
    ref_code = randRef();
  }
  const salt = randHex(16);
  const hash = await hashPassword(password, salt);
  const ts = nowSec();
  const ins = await env.DB.prepare(
    'INSERT INTO users (name,username,pass_hash,pass_salt,ref_code,referred_by,blocked,created_at) VALUES (?,?,?,?,?,?,0,?)'
  ).bind(name, username, hash, salt, ref_code, referred_by, ts).run();
  const uid = ins.meta.last_row_id;
  await env.DB.prepare('INSERT OR IGNORE INTO user_urls (user_id,updated_at) VALUES (?,?)').bind(uid, ts).run();
  const sess = await makeSession(env, 'u', String(uid), USER_SESS_DAYS * 86400);
  return json({ ok: true, slug: username }, 200, { 'Set-Cookie': cookieHeader(req, 'sess', sess, USER_SESS_DAYS * 86400) });
}

async function apiLogin(req, env) {
  let b;
  try { b = await req.json(); } catch (e) { return json({ ok: false, error: 'bad json' }, 400); }
  const username = String(b.username || '').trim().toLowerCase();
  const password = String(b.password || '');
  const u = await env.DB.prepare('SELECT * FROM users WHERE username=?').bind(username).first();
  if (!u) return json({ ok: false, error: 'invalid login' }, 401);
  if (u.blocked) return json({ ok: false, error: 'account blocked' }, 403);
  const h = await hashPassword(password, u.pass_salt);
  if (!safeEq(h, u.pass_hash)) return json({ ok: false, error: 'invalid login' }, 401);
  const sess = await makeSession(env, 'u', String(u.id), USER_SESS_DAYS * 86400);
  return json({ ok: true, slug: u.username }, 200, { 'Set-Cookie': cookieHeader(req, 'sess', sess, USER_SESS_DAYS * 86400) });
}

// Unified login (/login + admin page): admin creds -> admin, user creds -> user panel
async function apiLoginUnified(req, env) {
  let b;
  try { b = await req.json(); } catch (e) { return json({ ok: false, error: 'bad json' }, 400); }
  const username = String(b.username || '').trim();
  const password = String(b.password || '');
  const eu = String(cfgVal(env, 'ADMIN_USER', FALLBACK_ADMIN_USER)).trim().toLowerCase();
  // 1. admin?
  if (eu && username.toLowerCase() === eu) {
    const ph = await hmacHex('admin-local', password), eph = await hmacHex('admin-local', cfgVal(env, 'ADMIN_PASS', FALLBACK_ADMIN_PASS));
    if (safeEq(ph, eph)) {
      const sess = await makeSession(env, 'a', '1', ADMIN_SESS_HOURS * 3600);
      return json({ ok: true, where: 'admin' }, 200, { 'Set-Cookie': cookieHeader(req, 'asess', sess, ADMIN_SESS_HOURS * 3600) });
    }
    return json({ ok: false, error: 'invalid login' }, 401);
  }
  const u = await env.DB.prepare('SELECT * FROM users WHERE username=?').bind(username.toLowerCase()).first();
  if (!u) return json({ ok: false, error: 'invalid login' }, 401);
  if (u.blocked) return json({ ok: false, error: 'account blocked' }, 403);
  const h = await hashPassword(password, u.pass_salt);
  if (!safeEq(h, u.pass_hash)) return json({ ok: false, error: 'invalid login' }, 401);
  const sess = await makeSession(env, 'u', String(u.id), USER_SESS_DAYS * 86400);
  return json({ ok: true, where: 'user', slug: u.username }, 200, { 'Set-Cookie': cookieHeader(req, 'sess', sess, USER_SESS_DAYS * 86400) });
}

/* ================= API: user ================= */
async function apiMe(req, env) {
  const n = await needUser(req, env);
  if (n.err) return n.err;
  const u = n.user;
  const row = await env.DB.prepare('SELECT endpoints,target,refresh FROM user_urls WHERE user_id=?').bind(u.id).first() || {};
  const loaders = await env.DB.prepare('SELECT id,name,pkg,url,created_at FROM loaders WHERE user_id=? ORDER BY id LIMIT 50').bind(u.id).all();
  const keys = await env.DB.prepare('SELECT k,name,created_at FROM keys WHERE user_id=? ORDER BY rowid DESC LIMIT 20').bind(u.id).all();
  const refd = await env.DB.prepare('SELECT username,created_at FROM users WHERE referred_by=? ORDER BY id DESC LIMIT 50').bind(u.id).all();
  const total = await env.DB.prepare('SELECT COUNT(*) c FROM hits WHERE user_id=?').bind(u.id).first();
  const day = nowSec() - 86400;
  const today = await env.DB.prepare('SELECT COUNT(*) c FROM hits WHERE user_id=? AND created_at>?').bind(u.id, day).first();
  const hits = await env.DB.prepare('SELECT pkg,ip,created_at FROM hits WHERE user_id=? ORDER BY id DESC LIMIT 20').bind(u.id).all();
  return json({
    ok: true,
    user: { name: u.name, username: u.username, ref_code: u.ref_code, created_at: u.created_at },
    url: '', endpoints: row.endpoints || '[]', target: row.target || '', refresh: row.refresh || 300,
    loaders: loaders.results || [],
    keys: keys.results || [],
    stats: { referred: (refd.results || []).length, hits_total: (total && total.c) || 0, hits_day: (today && today.c) || 0 },
    referred: refd.results || [], hits: hits.results || []
  });
}

function normUrl(s) {
  s = String(s || '').trim();
  s = s.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  return s.slice(0, 200);
}
async function apiMyUrl(req, env) {
  const n = await needUser(req, env);
  if (n.err) return n.err;
  let b;
  try { b = await req.json(); } catch (e) { return json({ ok: false, error: 'bad json' }, 400); }
  let eps = b.endpoints;
  if (typeof eps === 'string') eps = eps.split(',');
  eps = (Array.isArray(eps) ? eps : []).map(s => String(s).trim()).filter(s => s && s.length < 80).slice(0, 20);
  if (!eps.length) eps = ['/connect', '/server', '/api/verify', '/api.php', '/api/license'];
  const tgt = String(b.target || '').trim().slice(0, 120);
  if (tgt && !/^[A-Za-z0-9_.\/-]+$/.test(tgt)) return json({ ok: false, error: 'bad target lib name' }, 400);
  const ts = nowSec();
  const cur = await env.DB.prepare('SELECT panel_url FROM user_urls WHERE user_id=?').bind(n.user.id).first() || { panel_url: '' };
  await env.DB.prepare('INSERT INTO user_urls (user_id,panel_url,endpoints,target,refresh,updated_at) VALUES (?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET endpoints=excluded.endpoints,target=excluded.target,updated_at=excluded.updated_at')
    .bind(n.user.id, cur.panel_url || '', JSON.stringify(eps), tgt, 300, ts).run();
  // legacy compat: purana UI {url,pkgs} bhejta tha -> loaders me map karo
  let pkgs = b.pkgs;
  if (typeof pkgs === 'string') pkgs = pkgs.split(',');
  pkgs = [...new Set((Array.isArray(pkgs) ? pkgs : []).map(s => String(s).trim()).filter(s => /^[A-Za-z0-9_.]{3,120}$/.test(s)).slice(0, 20))];
  if (pkgs.length) {
    const url = normUrl(b.url);
    for (const p of pkgs) {
      const c = await env.DB.prepare('SELECT user_id FROM loaders WHERE pkg=?').bind(p).first();
      if (c && c.user_id !== n.user.id) return json({ ok: false, error: 'pkg claimed by another user: ' + p }, 409);
    }
    const mine = await env.DB.prepare('SELECT pkg FROM loaders WHERE user_id=?').bind(n.user.id).all();
    const mineSet = new Set((mine.results || []).map(r => r.pkg));
    for (const p of (mine.results || []).map(r => r.pkg)) {
      if (pkgs.indexOf(p) < 0) await env.DB.prepare('DELETE FROM loaders WHERE pkg=? AND user_id=?').bind(p, n.user.id).run();
    }
    for (const p of pkgs) {
      if (!mineSet.has(p)) await env.DB.prepare('INSERT INTO loaders (user_id,name,pkg,url,created_at) VALUES (?,?,?,?,?)').bind(n.user.id, p, p, url, ts).run();
      else if (url) await env.DB.prepare('UPDATE loaders SET url=? WHERE pkg=? AND user_id=?').bind(url, p, n.user.id).run();
    }
  }
  return json({ ok: true });
}

// Loaders: jitne chahe (loader/lib name + pkg + url each). pkg UNIQUE per-user;
// same pkg alag users rakh sakte hain (key routing), bina-key multi-match = deny.
function validPkg(p) { return /^[A-Za-z0-9_.]{3,120}$/.test(p); }
async function apiMyLoaders(req, env) {
  const n = await needUser(req, env);
  if (n.err) return n.err;
  let b;
  try { b = await req.json(); } catch (e) { return json({ ok: false, error: 'bad json' }, 400); }
  const ts = nowSec();
  if (b.action === 'add') {
    const name = String(b.name || '').trim().slice(0, 40) || 'Loader';
    const pkg = String(b.pkg || '').trim();
    const url = normUrl(b.url);
    if (!validPkg(pkg)) return json({ ok: false, error: 'bad pkg' }, 400);
    if (!url) return json({ ok: false, error: 'url required' }, 400);
    const cnt = await env.DB.prepare('SELECT COUNT(*) c FROM loaders WHERE user_id=?').bind(n.user.id).first();
    if (cnt && cnt.c >= 20) return json({ ok: false, error: 'max 20 loaders' }, 400);
    // NOTE: same pkg doosre user ke paas ho sakta hai (same-APK sharing).
    // Bina-key request par multi-match = deny (galat URL kabhi nahi).
    try {
      await env.DB.prepare('INSERT INTO loaders (user_id,name,pkg,url,created_at) VALUES (?,?,?,?,?)').bind(n.user.id, name, pkg, url, ts).run();
    } catch (e) {
      return json({ ok: false, error: 'loader already added' }, 409);
    }
    return json({ ok: true });
  }
  if (b.action === 'set') {
    const id = parseInt(b.id, 10);
    if (!id) return json({ ok: false, error: 'bad id' }, 400);
    const own = await env.DB.prepare('SELECT id FROM loaders WHERE id=? AND user_id=?').bind(id, n.user.id).first();
    if (!own) return json({ ok: false, error: 'not found' }, 404);
    if (typeof b.name !== 'undefined') {
      const name = String(b.name || '').trim().slice(0, 40) || 'Loader';
      await env.DB.prepare('UPDATE loaders SET name=? WHERE id=?').bind(name, id).run();
    }
    if (typeof b.url !== 'undefined') {
      await env.DB.prepare('UPDATE loaders SET url=? WHERE id=?').bind(normUrl(b.url), id).run();
    }
    return json({ ok: true });
  }
  if (b.action === 'del') {
    const id = parseInt(b.id, 10);
    if (!id) return json({ ok: false, error: 'bad id' }, 400);
    await env.DB.prepare('DELETE FROM loaders WHERE id=? AND user_id=?').bind(id, n.user.id).run();
    return json({ ok: true });
  }
  return json({ ok: false, error: 'bad action' }, 400);
}

async function apiMyHits(req, env) {
  const n = await needUser(req, env);
  if (n.err) return n.err;
  const url = new URL(req.url);
  const limit = Math.min(parseInt(url.searchParams.get('limit') || '50', 10) || 50, 200);
  const hits = await env.DB.prepare('SELECT pkg,ip,created_at FROM hits WHERE user_id=? ORDER BY id DESC LIMIT ?').bind(n.user.id, limit).all();
  return json({ ok: true, hits: hits.results || [] });
}

/* ================= API: user device keys ================= */
function randKey() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789_-';
  const b = new Uint8Array(24);
  crypto.getRandomValues(b);
  let s = '';
  for (let i = 0; i < 24; i++) s += abc[b[i] % abc.length];
  return s;
}
async function apiMyKeys(req, env) {
  const n = await needUser(req, env);
  if (n.err) return n.err;
  if (req.method === 'POST') {
    let b;
    try { b = await req.json(); } catch (e) { return json({ ok: false, error: 'bad json' }, 400); }
    if (b.delete) {
      await env.DB.prepare('DELETE FROM keys WHERE k=? AND user_id=?').bind(String(b.delete).slice(0, 128), n.user.id).run();
      return json({ ok: true });
    }
    const name = String(b.name || 'key').trim().slice(0, 30) || 'key';
    const cnt = await env.DB.prepare('SELECT COUNT(*) c FROM keys WHERE user_id=?').bind(n.user.id).first();
    if (cnt && cnt.c >= 10) return json({ ok: false, error: 'max 10 keys' }, 400);
    let k = randKey();
    for (let i = 0; i < 5; i++) {
      const c = await env.DB.prepare('SELECT user_id FROM keys WHERE k=?').bind(k).first();
      if (!c) break;
      k = randKey();
    }
    await env.DB.prepare('INSERT INTO keys (k,user_id,name,created_at) VALUES (?,?,?,?)').bind(k, n.user.id, name, nowSec()).run();
    return json({ ok: true, key: k });
  }
  const rows = await env.DB.prepare('SELECT k,name,created_at FROM keys WHERE user_id=? ORDER BY rowid DESC LIMIT 20').bind(n.user.id).all();
  return json({ ok: true, keys: rows.results || [] });
}

/* ================= API: lib validate ================= */
async function apiValidate(req, env, ctx) {
  let dataHex = '';
  try {
    const ct = req.headers.get('Content-Type') || '';
    if (ct.indexOf('application/json') >= 0) {
      const j = await req.json();
      dataHex = String(j.data || '');
    } else {
      const fd = await req.formData();
      dataHex = String(fd.get('data') || '');
      if (!dataHex) {
        const t = await req.text();
        const m = t.match(/data=([0-9a-fA-F]+)/);
        dataHex = m ? m[1] : t.trim();
      }
    }
  } catch (e) { return new Response(libEncrypt(JSON.stringify({ status: false })), { headers: { 'Content-Type': 'text/plain' } }); }
  const deny = () => new Response(libEncrypt(JSON.stringify({ status: false })), { headers: { 'Content-Type': 'text/plain' } });
  const plain = libDecrypt(dataHex.replace(/\s+/g, ''));
  const parts = plain.split('|');
  if (parts.length < 1 || !parts[0]) return deny();
  const pkg = parts[0].slice(0, 160);
  const devkey = (parts[3] || '').trim();
  if (devkey && !/^[A-Za-z0-9_-]{8,128}$/.test(devkey)) return deny();
  const ip = req.headers.get('CF-Connecting-IP') || '';
  const ts = nowSec();
  // Identity: device key (per-user, same-APK clash-proof) wins over pkg mapping.
  // URL hamesha us user ke loader se aata hai jis pkg par request aayi.
  let uid = null, loader = null;
  if (devkey) {
    const k = await env.DB.prepare('SELECT user_id FROM keys WHERE k=?').bind(devkey).first();
    if (!k) return deny();
    const ku = await env.DB.prepare('SELECT blocked FROM users WHERE id=?').bind(k.user_id).first();
    if (!ku || ku.blocked) return deny();
    uid = k.user_id;
    loader = await env.DB.prepare('SELECT id,url FROM loaders WHERE user_id=? AND pkg=?').bind(uid, pkg).first();
    if (!loader && pkg) {
      // Auto entry sirf tab jab pkg kisi ke paas nahi (warna delete-loop / ambiguity).
      const anyOwner = await env.DB.prepare('SELECT id FROM loaders WHERE pkg=? LIMIT 1').bind(pkg).first();
      if (!anyOwner) {
        await env.DB.prepare('INSERT OR IGNORE INTO loaders (user_id,name,pkg,url,created_at) VALUES (?,?,?,?,?)').bind(uid, 'Auto', pkg, '', ts).run();
        loader = await env.DB.prepare('SELECT id,url FROM loaders WHERE user_id=? AND pkg=?').bind(uid, pkg).first();
      }
    }
  } else {
    const found = await env.DB.prepare('SELECT id,user_id,url FROM loaders WHERE pkg=? LIMIT 2').bind(pkg).all();
    const rows = found.results || [];
    if (rows.length === 0) {
      loader = null;
    } else if (rows.length > 1) {
      // Same pkg multiple users ke paas + key nahi: ambiguous -> DENY.
      // Galat user ka URL serve karna clash hoga, isliye mana kar do.
      ctx.waitUntil(env.DB.prepare('INSERT INTO hits (user_id,pkg,ip,created_at) VALUES (NULL,?,?,?)').bind(pkg, ip, ts).run().catch(() => {}));
      return deny();
    } else {
      loader = rows[0];
      const lu = await env.DB.prepare('SELECT blocked FROM users WHERE id=?').bind(loader.user_id).first();
      if (!lu || lu.blocked) {
        ctx.waitUntil(env.DB.prepare('INSERT INTO hits (user_id,pkg,ip,created_at) VALUES (?,?,?,?)').bind(loader.user_id, pkg, ip, ts).run().catch(() => {}));
        return deny();
      }
      uid = loader.user_id;
    }
  }
  let cfg = { status: true, url: '', endpoints: [], target: '', refresh: 300, mode: 'log' };
  if (uid) {
    const row = await env.DB.prepare('SELECT endpoints,target,refresh FROM user_urls WHERE user_id=?').bind(uid).first();
    if (!row || !loader || !loader.url) {
      ctx.waitUntil(env.DB.prepare('INSERT INTO hits (user_id,pkg,ip,created_at) VALUES (?,?,?,?)').bind(uid, pkg, ip, ts).run().catch(() => {}));
      return deny();
    }
    let eps = [];
    try { eps = JSON.parse(row.endpoints || '[]'); } catch (e) { eps = []; }
    cfg = { status: true, url: loader.url, endpoints: eps, target: row.target || '', refresh: row.refresh || 300, mode: 'replace' };
  }
  ctx.waitUntil(env.DB.prepare('INSERT INTO hits (user_id,pkg,ip,created_at) VALUES (?,?,?,?)').bind(uid, pkg, ip, ts).run().catch(() => {}));
  return new Response(libEncrypt(JSON.stringify(cfg)), { headers: { 'Content-Type': 'text/plain' } });
}

/* ================= API: health (public, no secrets leaked) ================= */
async function apiHealth(req, env) {
  let db = false;
  try { await env.DB.prepare('SELECT 1 a').first(); db = true; } catch (e) {}
  return json({
    ok: true, db,
    admin_configured: true,
    using_defaults: !(env.ADMIN_USER && String(env.ADMIN_USER).trim()),
    session_configured: true,
    time: nowSec()
  });
}

/* ================= API: admin ================= */
async function apiAdminLogin(req, env) {
  let b;
  try { b = await req.json(); } catch (e) { return json({ ok: false, error: 'bad json' }, 400); }
  const u = String(b.username || '').trim().toLowerCase(), p = String(b.password || '');
  const eu = String(cfgVal(env, 'ADMIN_USER', FALLBACK_ADMIN_USER)).trim().toLowerCase();
  const uh = await hmacHex('admin-local', u), eh = await hmacHex('admin-local', eu);
  const ph = await hmacHex('admin-local', p), eph = await hmacHex('admin-local', cfgVal(env, 'ADMIN_PASS', FALLBACK_ADMIN_PASS));
  if (!eu || !safeEq(uh, eh) || !safeEq(ph, eph)) return json({ ok: false, error: 'invalid admin login' }, 401);
  const sess = await makeSession(env, 'a', '1', ADMIN_SESS_HOURS * 3600);
  return json({ ok: true }, 200, { 'Set-Cookie': cookieHeader(req, 'asess', sess, ADMIN_SESS_HOURS * 3600) });
}
async function apiAdminStats(req, env) {
  const n = await needAdmin(req, env);
  if (n.err) return n.err;
  const day = nowSec() - 86400;
  const [tu, tb, tr, hd, un] = await Promise.all([
    env.DB.prepare('SELECT COUNT(*) c FROM users').first(),
    env.DB.prepare('SELECT COUNT(*) c FROM users WHERE blocked=1').first(),
    env.DB.prepare('SELECT COUNT(*) c FROM users WHERE referred_by IS NOT NULL AND referred_by != 0').first(),
    env.DB.prepare('SELECT COUNT(*) c FROM hits WHERE created_at>?').bind(day).first(),
    env.DB.prepare('SELECT COUNT(DISTINCT pkg) c FROM hits WHERE user_id IS NULL').first()
  ]);
  return json({ ok: true, users: (tu && tu.c) || 0, blocked: (tb && tb.c) || 0, referred: (tr && tr.c) || 0, hits_day: (hd && hd.c) || 0, unclaimed: (un && un.c) || 0 });
}
async function apiAdminUsers(req, env) {
  const n = await needAdmin(req, env);
  if (n.err) return n.err;
  const q = '%' + (new URL(req.url).searchParams.get('q') || '').trim() + '%';
  const rows = await env.DB.prepare(
    'SELECT u.id,u.name,u.username,u.ref_code,u.blocked,u.created_at,uu.endpoints, (SELECT json_group_array(json_object(\'id\',id,\'name\',name,\'pkg\',pkg,\'url\',url)) FROM (SELECT id,name,pkg,url FROM loaders WHERE user_id=u.id ORDER BY id LIMIT 20)) loaders, (SELECT COUNT(*) FROM users r WHERE r.referred_by=u.id) ref_count, (SELECT COUNT(*) FROM hits h WHERE h.user_id=u.id) hits, (SELECT COUNT(*) FROM keys WHERE user_id=u.id) keys FROM users u LEFT JOIN user_urls uu ON uu.user_id=u.id WHERE u.username LIKE ? OR u.name LIKE ? ORDER BY u.id DESC LIMIT 200'
  ).bind(q, q).all();
  return json({ ok: true, users: rows.results || [] });
}
async function apiAdminUserUpdate(req, env) {
  const n = await needAdmin(req, env);
  if (n.err) return n.err;
  let b;
  try { b = await req.json(); } catch (e) { return json({ ok: false, error: 'bad json' }, 400); }
  const id = parseInt(b.id, 10);
  if (!id) return json({ ok: false, error: 'bad id' }, 400);
  if (b.delete) {
    await env.DB.prepare('DELETE FROM users WHERE id=?').bind(id).run();
    return json({ ok: true });
  }
  if (typeof b.blocked !== 'undefined') {
    await env.DB.prepare('UPDATE users SET blocked=? WHERE id=?').bind(b.blocked ? 1 : 0, id).run();
  }
  if (typeof b.url !== 'undefined' || typeof b.endpoints !== 'undefined' || typeof b.target !== 'undefined') {
    const cur = await env.DB.prepare('SELECT panel_url,endpoints,target,refresh FROM user_urls WHERE user_id=?').bind(id).first() || { panel_url: '', endpoints: '[]', target: '', refresh: 300 };
    let eps = cur.endpoints;
    if (typeof b.endpoints !== 'undefined') {
      const arr = (Array.isArray(b.endpoints) ? b.endpoints : String(b.endpoints).split(',')).map(s => String(s).trim()).filter(s => s).slice(0, 20);
      eps = JSON.stringify(arr.length ? arr : ['/connect']);
    }
    const tgt = typeof b.target !== 'undefined' ? String(b.target || '').slice(0, 120) : cur.target;
    await env.DB.prepare('INSERT INTO user_urls (user_id,panel_url,endpoints,target,refresh,updated_at) VALUES (?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET endpoints=excluded.endpoints,target=excluded.target,updated_at=excluded.updated_at')
      .bind(id, cur.panel_url || '', eps, tgt, 300, nowSec()).run();
    // legacy compat: purana UI {url,pkgs} bhejta tha -> loaders me map karo
    if (typeof b.url !== 'undefined' || Array.isArray(b.pkgs)) {
      const lurl = normUrlAdmin(b.url);
      let pkgs = Array.isArray(b.pkgs) ? b.pkgs : [];
      if (typeof pkgs === 'string') pkgs = pkgs.split(',');
      pkgs = [...new Set(pkgs.map(s => String(s).trim()).filter(s => /^[A-Za-z0-9_.]{3,120}$/.test(s)).slice(0, 20))];
      if (pkgs.length) {
        const ts = nowSec();
        const mine = await env.DB.prepare('SELECT pkg FROM loaders WHERE user_id=?').bind(id).all();
        const mineSet = new Set((mine.results || []).map(r => r.pkg));
        for (const p of (mine.results || []).map(r => r.pkg)) {
          if (pkgs.indexOf(p) < 0) await env.DB.prepare('DELETE FROM loaders WHERE pkg=? AND user_id=?').bind(p, id).run();
        }
        for (const p of pkgs) {
          if (!mineSet.has(p)) await env.DB.prepare('INSERT INTO loaders (user_id,name,pkg,url,created_at) VALUES (?,?,?,?,?) ON CONFLICT(user_id,pkg) DO UPDATE SET name=excluded.name,url=excluded.url').bind(id, p, p, lurl, ts).run();
          else if (lurl) await env.DB.prepare('UPDATE loaders SET url=? WHERE pkg=? AND user_id=?').bind(lurl, p, id).run();
        }
        await env.DB.prepare('UPDATE hits SET user_id=? WHERE pkg IN (SELECT pkg FROM loaders WHERE user_id=?) AND user_id IS NULL').bind(id, id).run();
      } else if (lurl) {
        await env.DB.prepare('UPDATE loaders SET url=? WHERE user_id=?').bind(lurl, id).run();
      }
    }
  }
  return json({ ok: true });
}
// Admin loader CRUD (force — pkg reassign kar sakta hai)
async function apiAdminLoaders(req, env) {
  const n = await needAdmin(req, env);
  if (n.err) return n.err;
  let b;
  try { b = await req.json(); } catch (e) { return json({ ok: false, error: 'bad json' }, 400); }
  const ts = nowSec();
  if (b.action === 'add') {
    const user_id = parseInt(b.user_id, 10);
    const name = String(b.name || '').trim().slice(0, 40) || 'Loader';
    const pkg = String(b.pkg || '').trim();
    const url = normUrlAdmin(b.url);
    if (!user_id || !/^[A-Za-z0-9_.]{3,120}$/.test(pkg) || !url) return json({ ok: false, error: 'bad input' }, 400);
    const u = await env.DB.prepare('SELECT id FROM users WHERE id=?').bind(user_id).first();
    if (!u) return json({ ok: false, error: 'user not found' }, 404);
    // Admin force: doosre users ki same-pkg rows hatao, is user ki lagao.
    await env.DB.prepare('DELETE FROM loaders WHERE pkg=? AND user_id!=?').bind(pkg, user_id).run();
    await env.DB.prepare('INSERT INTO loaders (user_id,name,pkg,url,created_at) VALUES (?,?,?,?,?) ON CONFLICT(user_id,pkg) DO UPDATE SET name=excluded.name,url=excluded.url').bind(user_id, name, pkg, url, ts).run();
    await env.DB.prepare('UPDATE hits SET user_id=? WHERE pkg=? AND user_id IS NULL').bind(user_id, pkg).run();
    return json({ ok: true });
  }
  if (b.action === 'set') {
    const id = parseInt(b.id, 10);
    if (!id) return json({ ok: false, error: 'bad id' }, 400);
    if (typeof b.name !== 'undefined') await env.DB.prepare('UPDATE loaders SET name=? WHERE id=?').bind(String(b.name || '').trim().slice(0, 40) || 'Loader', id).run();
    if (typeof b.url !== 'undefined') await env.DB.prepare('UPDATE loaders SET url=? WHERE id=?').bind(normUrlAdmin(b.url), id).run();
    return json({ ok: true });
  }
  if (b.action === 'del') {
    const id = parseInt(b.id, 10);
    if (!id) return json({ ok: false, error: 'bad id' }, 400);
    await env.DB.prepare('DELETE FROM loaders WHERE id=?').bind(id).run();
    return json({ ok: true });
  }
  return json({ ok: false, error: 'bad action' }, 400);
}
/* ================= API: admin referral codes ================= */
async function apiAdminRefcodes(req, env) {
  const n = await needAdmin(req, env);
  if (n.err) return n.err;
  const rows = await env.DB.prepare('SELECT code,owner_user_id,duration_days,expires_at,is_default,max_uses,uses,created_at FROM refcodes ORDER BY created_at DESC LIMIT 100').all();
  return json({ ok: true, codes: rows.results || [] });
}
async function apiAdminRefcode(req, env) {
  const n = await needAdmin(req, env);
  if (n.err) return n.err;
  let b;
  try { b = await req.json(); } catch (e) { return json({ ok: false, error: 'bad json' }, 400); }
  const ts = nowSec();
  if (b.action === 'generate') {
    const days = Math.max(0, Math.min(365, parseInt(b.duration_days, 10) || 0));
    const max_uses = Math.max(0, Math.min(100000, parseInt(b.max_uses, 10) || 0));
    let code = randRef() + randRef();
    for (let i = 0; i < 5; i++) {
      const c1 = await env.DB.prepare('SELECT code FROM refcodes WHERE code=?').bind(code).first();
      const c2 = await env.DB.prepare('SELECT id FROM users WHERE ref_code=?').bind(code).first();
      if (!c1 && !c2) break;
      code = randRef() + randRef();
    }
    const exp = days ? ts + days * 86400 : 0;
    await env.DB.prepare('INSERT INTO refcodes (code,owner_user_id,duration_days,expires_at,is_default,max_uses,uses,created_at) VALUES (?,NULL,?,?,?,?,?,?)').bind(code, days, exp, 0, max_uses, 0, ts).run();
    return json({ ok: true, code });
  }
  if (b.action === 'default') {
    const code = String(b.code || '').trim().toUpperCase();
    const c = await env.DB.prepare('SELECT code,expires_at,max_uses,uses FROM refcodes WHERE code=?').bind(code).first();
    if (!c) return json({ ok: false, error: 'not found' }, 404);
    await env.DB.prepare('UPDATE refcodes SET is_default=0').run();
    await env.DB.prepare('UPDATE refcodes SET is_default=1 WHERE code=?').bind(code).run();
    return json({ ok: true });
  }
  if (b.action === 'delete') {
    await env.DB.prepare('DELETE FROM refcodes WHERE code=?').bind(String(b.code || '').trim().toUpperCase()).run();
    return json({ ok: true });
  }
  return json({ ok: false, error: 'bad action' }, 400);
}
async function apiRefDefault(req, env) {
  const r = await env.DB.prepare('SELECT code FROM refcodes WHERE is_default=1 AND (expires_at=0 OR expires_at>?) AND (max_uses=0 OR uses<max_uses) ORDER BY created_at DESC LIMIT 1').bind(nowSec()).first();
  return json({ ok: true, code: (r && r.code) || '' });
}
function normUrlAdmin(s) {
  s = String(s || '').trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  return s.slice(0, 200);
}
async function apiAdminHits(req, env) {
  const n = await needAdmin(req, env);
  if (n.err) return n.err;
  const url = new URL(req.url);
  const uid = parseInt(url.searchParams.get('user') || '0', 10) || 0;
  const limit = Math.min(parseInt(url.searchParams.get('limit') || '50', 10) || 50, 200);
  let rows;
  if (uid) rows = await env.DB.prepare('SELECT h.pkg,h.ip,h.created_at,u.username FROM hits h LEFT JOIN users u ON u.id=h.user_id WHERE h.user_id=? ORDER BY h.id DESC LIMIT ?').bind(uid, limit).all();
  else rows = await env.DB.prepare('SELECT h.pkg,h.ip,h.created_at,u.username FROM hits h LEFT JOIN users u ON u.id=h.user_id ORDER BY h.id DESC LIMIT ?').bind(limit).all();
  return json({ ok: true, hits: rows.results || [] });
}
async function apiAdminUnclaimed(req, env) {
  const n = await needAdmin(req, env);
  if (n.err) return n.err;
  const rows = await env.DB.prepare('SELECT pkg,COUNT(*) c,MAX(created_at) last_seen FROM hits WHERE user_id IS NULL GROUP BY pkg ORDER BY last_seen DESC LIMIT 100').all();
  return json({ ok: true, pkgs: rows.results || [] });
}
async function apiAdminAssign(req, env) {
  const n = await needAdmin(req, env);
  if (n.err) return n.err;
  let b;
  try { b = await req.json(); } catch (e) { return json({ ok: false, error: 'bad json' }, 400); }
  const pkg = String(b.pkg || '').trim();
  const user_id = parseInt(b.user_id, 10);
  if (!/^[A-Za-z0-9_.]{3,120}$/.test(pkg) || !user_id) return json({ ok: false, error: 'bad input' }, 400);
  const u = await env.DB.prepare('SELECT id FROM users WHERE id=?').bind(user_id).first();
  if (!u) return json({ ok: false, error: 'user not found' }, 404);
  await env.DB.prepare('INSERT INTO loaders (user_id,name,pkg,url,created_at) VALUES (?,?,?,?,?) ON CONFLICT(user_id,pkg) DO NOTHING').bind(user_id, pkg, pkg, '', nowSec()).run();
  await env.DB.prepare('UPDATE hits SET user_id=? WHERE pkg=? AND user_id IS NULL').bind(user_id, pkg).run();
  return json({ ok: true, note: 'loader created with empty URL — user se URL set karwao' });
}

/* ================= UI ================= */
const CSS = `
/* MOBILE-FIRST, Next.js/Geist-like. Base = phone, desktop enhances. */
*{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent}
:root{--bg:#fafafa;--card:#fff;--brd:#eaeaea;--brd2:#d4d4d4;--txt:#171717;--mut:#666;--mut2:#8a8a8a;--acc:#0070f3;--accD:#005cc4;--danger:#e00;--ok:#0070f3;--okbg:#e8f3ff;--r:14px;--topH:56px;--navH:62px}
html{scroll-behavior:smooth}
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,Roboto,"Helvetica Neue",Arial,sans-serif;color:var(--txt);background:var(--bg);min-height:100vh;font-size:15px;line-height:1.55;-webkit-font-smoothing:antialiased}
a{color:var(--acc);text-decoration:none}
a:active{opacity:.7}
/* top bar */
header.top{position:sticky;top:0;z-index:50;height:var(--topH);display:flex;align-items:center;gap:10px;padding:0 14px;background:rgba(255,255,255,.86);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-bottom:1px solid var(--brd)}
.logo{display:flex;align-items:center;gap:8px;font-weight:800;font-size:15px;letter-spacing:-.02em;white-space:nowrap}
.logo .mark{width:22px;height:22px;border-radius:7px;background:#171717;color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:13px;font-weight:900}
.burger{width:40px;height:40px;flex:0 0 40px;background:#fff;border:1px solid var(--brd);color:var(--txt);font-size:17px;border-radius:11px;cursor:pointer}
.burger:active{background:#f0f0f0}
.hsp{flex:1;min-width:8px}
.chip{font-size:12px;color:var(--mut);background:#fff;border:1px solid var(--brd);padding:6px 10px;border-radius:999px;max-width:44vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ver{font-size:10px;font-weight:700;color:var(--mut2);border:1px solid var(--brd);border-radius:6px;padding:2px 6px;background:#fff}
/* drawer */
#ov{position:fixed;inset:0;background:rgba(0,0,0,.45);opacity:0;pointer-events:none;transition:.22s;z-index:60}
#ov.on{opacity:1;pointer-events:auto}
aside.drawer{position:fixed;top:0;left:0;bottom:0;width:min(300px,86vw);z-index:70;padding:14px;background:#fff;border-right:1px solid var(--brd);transform:translateX(-105%);transition:.25s cubic-bezier(.32,.72,0,1);overflow-y:auto;display:flex;flex-direction:column;gap:2px}
aside.drawer.open{transform:none}
aside.drawer .dhead{display:flex;align-items:center;gap:8px;padding:6px 6px 12px;border-bottom:1px solid var(--brd);margin-bottom:10px}
aside.drawer a.nl{display:flex;align-items:center;gap:10px;padding:12px;border-radius:12px;color:var(--txt);font-weight:500;font-size:15px;border:1px solid transparent}
aside.drawer a.nl.on{background:#f5f5f5;border-color:var(--brd);font-weight:600}
aside.drawer a.nl:active{background:#eee}
.dfoot{margin-top:auto;padding-top:12px;color:var(--mut2);font-size:11px}
/* layout */
main.wrap{padding:14px 14px calc(var(--navH) + 26px);max-width:600px;margin:0 auto}
.card{background:var(--card);border:1px solid var(--brd);border-radius:var(--r);padding:15px;margin-bottom:12px;box-shadow:0 1px 2px rgba(0,0,0,.04)}
.card.tight{padding:12px}
.card h3{font-size:13px;font-weight:600;color:var(--txt);margin-bottom:4px;display:flex;align-items:center;gap:7px}
.card .sub{font-size:12.5px;color:var(--mut);margin-bottom:6px}
.big{font-size:26px;font-weight:800;letter-spacing:-.03em;line-height:1.1}
.mut{color:var(--mut);font-size:13px}
.tiny{font-size:11.5px;color:var(--mut2)}
.grid-stats{display:grid;gap:10px;grid-template-columns:1fr 1fr;margin-bottom:12px}
.stat{background:var(--card);border:1px solid var(--brd);border-radius:var(--r);padding:13px 14px;box-shadow:0 1px 2px rgba(0,0,0,.04)}
.stat .k{font-size:11px;color:var(--mut);font-weight:600;text-transform:uppercase;letter-spacing:.06em}
.stat .v{font-size:22px;font-weight:800;letter-spacing:-.02em;margin-top:2px}
.row{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
.row.end{justify-content:flex-end}
label.lbl{display:block;font-size:12.5px;color:var(--mut);margin:12px 0 6px;font-weight:600}
label.lbl:first-child{margin-top:2px}
input.in,textarea.in,select.in{width:100%;background:#fff;border:1px solid var(--brd2);color:var(--txt);border-radius:10px;padding:0 12px;min-height:44px;font-size:16px;outline:none}
textarea.in{padding:10px 12px;min-height:88px;resize:vertical}
input.in:focus,textarea.in:focus,select.in:focus{border-color:var(--txt);box-shadow:0 0 0 1px var(--txt)}
input.in::placeholder,textarea.in::placeholder{color:#a3a3a3}
.btn{border:1px solid #171717;cursor:pointer;color:#fff;font-weight:550;border-radius:10px;min-height:44px;padding:0 18px;background:#171717;font-size:15px;width:100%;display:inline-flex;align-items:center;justify-content:center;gap:8px}
.btn:active{transform:scale(.99);opacity:.92}
.btn.sec{background:#fff;color:var(--txt);border-color:var(--brd2)}
.btn.sm{width:auto;min-height:38px;padding:0 14px;font-size:13.5px;border-radius:9px}
.btn.danger{background:#fff;color:var(--danger);border-color:#f3c2c2}
.btn.danger.solid{background:var(--danger);border-color:var(--danger);color:#fff}
.btn.blue{background:var(--acc);border-color:var(--acc)}
.btn:disabled{opacity:.5}
.linkbtn{color:var(--acc);font-weight:600;font-size:14px}
/* lists / loaders */
.ldr{margin:8px 0;padding:12px;border:1px solid var(--brd);border-radius:12px;background:#fff}
.ldr b{font-size:14.5px}
.kv{display:flex;justify-content:space-between;gap:10px;padding:9px 0;border-bottom:1px solid #f1f1f1;font-size:13.5px}
.kv:last-child{border-bottom:0}
.twrap{overflow-x:auto;margin:4px -4px 0;padding:0 4px;-webkit-overflow-scrolling:touch}
table.tbl{width:100%;border-collapse:collapse;font-size:13px;min-width:420px}
.tbl th,.tbl td{text-align:left;padding:10px 8px;border-bottom:1px solid var(--brd);vertical-align:top}
.tbl th{color:var(--mut);font-size:10.5px;text-transform:uppercase;letter-spacing:.07em;font-weight:700}
.tbl tr:active td{background:#fafafa}
.pill{display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:700;padding:3px 9px;border-radius:999px;background:var(--okbg);color:var(--accD);border:1px solid #bcd9ff}
.pill.off{background:#fdecec;color:var(--danger);border-color:#f3c2c2}
.pill.gray{background:#f5f5f5;color:var(--mut);border-color:var(--brd)}
.mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;word-break:break-all}
.dot{width:7px;height:7px;border-radius:50%;background:#15c15c;display:inline-block}
/* hero (Next.js-like minimal) */
.hero{padding:30px 6px 14px;text-align:left}
.hero.center{text-align:center}
.badge{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:600;color:var(--txt);background:#fff;border:1px solid var(--brd);border-radius:999px;padding:5px 12px;margin-bottom:12px}
.hero h1{font-size:32px;font-weight:800;line-height:1.08;letter-spacing:-.035em}
.hero h1 .thin{color:var(--mut2);font-weight:800}
.hero p{color:var(--mut);margin-top:10px;font-size:14.5px;max-width:44ch}
.feats{display:grid;gap:10px;grid-template-columns:1fr;margin:12px 0}
.feat{background:#fff;border:1px solid var(--brd);border-radius:12px;padding:12px;font-size:13px}
.feat b{display:block;font-size:13.5px;margin-bottom:2px}
.center{max-width:460px;margin:12px auto}
/* bottom tab bar (mobile-first) */
nav.tabs{position:fixed;left:0;right:0;bottom:0;z-index:55;background:rgba(255,255,255,.92);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-top:1px solid var(--brd);display:flex;padding:6px 6px calc(6px + env(safe-area-inset-bottom))}
nav.tabs a{flex:1;display:flex;flex-direction:column;align-items:center;gap:2px;padding:7px 2px;border-radius:10px;color:var(--mut);font-size:10.5px;font-weight:600}
nav.tabs a .ic{font-size:18px;line-height:1}
nav.tabs a.on{color:#000}
nav.tabs a:active{background:#f0f0f0}
/* toast above tab bar */
#toast{position:fixed;left:50%;transform:translateX(-50%) translateY(16px);bottom:calc(var(--navH) + 14px);z-index:99;background:#171717;color:#fff;border:0;box-shadow:0 10px 30px rgba(0,0,0,.25);padding:11px 18px;border-radius:12px;font-size:13.5px;font-weight:550;opacity:0;transition:.22s;pointer-events:none;max-width:92vw;text-align:center}
#toast.on{opacity:1;transform:translateX(-50%)}
#toast.err{background:#3d0a0a}
.foot{text-align:center;color:var(--mut2);font-size:11.5px;padding:20px 0 6px}
.hint{background:#f5f5f5;border:1px solid var(--brd);border-radius:10px;padding:9px 12px;font-size:12.5px;color:var(--mut);margin-top:8px}
.hint b{color:var(--txt)}
.divider{height:1px;background:var(--brd);margin:12px -15px}
/* desktop enhances (mobile-first: min-width last) */
@media(min-width:720px){.feats{grid-template-columns:1fr 1fr 1fr}.hero h1{font-size:44px}main.wrap{padding-top:22px}}
@media(min-width:960px){main.wrap{max-width:1020px}main.wrap.narrow{max-width:600px}.grid-stats{grid-template-columns:repeat(4,1fr)}nav.tabs{display:none}main.wrap{padding-bottom:40px}#toast{bottom:26px}}

/* compat: purane page HTML (bare input/table/grid/btn variants) isi CSS se Next.js-like dikhe */
.grid{display:grid;gap:10px;grid-template-columns:1fr 1fr;margin-bottom:12px}
.big{font-size:26px;font-weight:800;letter-spacing:-.03em;line-height:1.1}
.btn.ghost{background:#fff;color:var(--txt);border-color:var(--brd2);box-shadow:none}
.btn.small{width:auto;min-height:38px;padding:0 14px;font-size:13.5px;border-radius:9px}
.btn.ok{background:var(--acc);border-color:var(--acc)}
table{width:100%;border-collapse:collapse;font-size:13px}
th,td{text-align:left;padding:10px 8px;border-bottom:1px solid var(--brd);vertical-align:top}
th{color:var(--mut);font-size:10.5px;text-transform:uppercase;letter-spacing:.07em;font-weight:700}
input,textarea,select{width:100%;background:#fff;border:1px solid var(--brd2);color:var(--txt);border-radius:10px;padding:0 12px;min-height:44px;font-size:16px;outline:none}
textarea{padding:10px 12px;min-height:88px}
input:focus,textarea:focus,select:focus{border-color:var(--txt);box-shadow:0 0 0 1px var(--txt)}
label{display:block;font-size:12.5px;color:var(--mut);margin:12px 0 6px;font-weight:600}

`;
function esc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function shell(title, nav, active, content, script, chip, hideNav) {
  const navHtml = nav.map(n => '<a class="nl' + (n.k === active ? ' on' : '') + '" href="' + n.h + '">' + n.t + '</a>').join('');
  const burger = hideNav ? '' : '<button class="burger" aria-label="menu" onclick="document.querySelector(\'aside.drawer\').classList.add(\'open\');document.getElementById(\'ov\').classList.add(\'on\')">☰</button>';
  const side = hideNav ? '' : '<div id="ov" onclick="this.classList.remove(\'on\');document.querySelector(\'aside.drawer\').classList.remove(\'open\')"></div>'
    + '<aside class="drawer"><div class="dhead"><span class="logo"><span class="mark">▲</span>CrackLib</span></div>' + navHtml + '<div class="dfoot">Mobile-first panel • ' + esc(BUILD_TAG) + '</div></aside>';
  // Bottom tab-bar sirf user panel ke liye (dash/hits/out) — mobile-first Next.js app feel.
  let tabs = '';
  if (!hideNav && nav.length === 3 && nav[0].k === 'dash') {
    tabs = '<nav class="tabs">'
      + nav.map(n => {
        const ic = n.k === 'dash' ? '◧' : n.k === 'hits' ? '∼' : '⎋';
        const lb = n.k === 'dash' ? 'Home' : n.k === 'hits' ? 'Hits' : 'Logout';
        return '<a class="' + (n.k === active ? 'on' : '') + '" href="' + n.h + '"><span class="ic">' + ic + '</span>' + lb + '</a>';
      }).join('') + '</nav>';
  }
  const narrow = hideNav ? ' narrow' : (nav.length <= 3 ? ' narrow' : '');
  return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#fafafa">'
    + '<title>' + esc(title) + ' — CrackLib</title><style>' + CSS + '</style></head><body>'
    + '<header class="top">' + burger
    + '<span class="logo"><span class="mark">▲</span>CrackLib</span><span class="ver">' + esc(BUILD_TAG) + '</span><div class="hsp"></div>'
    + (chip ? '<div class="chip">' + esc(chip) + '</div>' : '') + '</header>'
    + side
    + '<main class="wrap' + narrow + '">' + content + '<div class="foot">CrackLib Panel • mobile-first • ' + esc(BUILD_TAG) + '</div></main>'
    + tabs
    + '<div id="toast"></div>'
    + '<script>function toast(m,err){var t=document.getElementById("toast");t.textContent=m;t.className=err?"on err":"on";clearTimeout(t._x);t._x=setTimeout(function(){t.className=""},2600)}'
    + 'async function api(u,m,b){var r=await fetch(u,{method:m||"GET",headers:{"Content-Type":"application/json"},body:b?JSON.stringify(b):undefined});var j=null;try{j=await r.json()}catch(e){}return{j:j,s:r.status}}'
    + 'function copyT(id){var e=document.getElementById(id);e.select();e.setSelectionRange(0,99999);try{document.execCommand("copy")}catch(x){}if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(e.value).catch(function(){})}toast("copied")}'
    + (script || '') + '</script></body></html>';
}
const NAV_GUEST = [{ k: 'home', t: '🏠 Home', h: '/' }, { k: 'reg', t: '📝 Register', h: '/register' }, { k: 'adm', t: '🛡 Admin', h: '/admin' }];
function userNav(slug) {
  return [{ k: 'dash', t: '📊 Dashboard', h: '/' + slug + '/' }, { k: 'hits', t: '📡 Hits', h: '/' + slug + '/hits' }, { k: 'out', t: '🚪 Logout', h: '/logout' }];
}
const NAV_ADMIN = [{ k: 'dash', t: '📊 Overview', h: '/admin' }, { k: 'users', t: '👥 Users', h: '/admin/users' }, { k: 'ref', t: '🎁 Referral', h: '/admin/referral' }, { k: 'uncl', t: '📦 Unclaimed PKGs', h: '/admin/unclaimed' }, { k: 'hits', t: '📡 Hits', h: '/admin/hits' }, { k: 'out', t: '🚪 Logout', h: '/admin/logout' }];

function pageLanding() {
  const c = '<div class="hero"><h1>One lib.<br><span>Every user. Every game.</span></h1>'
    + '<p>Register → apna URL + package set karo → same lib use karo. Server khud pehchan lega.</p></div>'
    + '<div class="center"><div class="card"><h3>Login</h3>'
    + '<label>Username</label><input id="l_u" autocomplete="username">'
    + '<label>Password</label><input id="l_p" type="password" autocomplete="current-password">'
    + '<div class="row"><button class="btn" onclick="doLogin()">Login</button></div>'
    + '<div class="row"><a class="btn ghost btn" style="text-align:center" href="/register">Create account</a></div>'
    + '</div></div>';
  const s = 'async function doLogin(){var u=document.getElementById("l_u").value.trim().toLowerCase(),p=document.getElementById("l_p").value;'
    + 'if(!u||!p){toast("fill all fields",1);return}var r=await api("/api/login","POST",{username:u,password:p});'
    + 'if(r.j&&r.j.ok){location.href="/"+r.j.slug+"/"}else toast((r.j&&r.j.error)||"login failed",1)}';
  return shell('Home', NAV_GUEST, 'home', c, s, '', true);
}

function pageLogin() {
  const c = '<div class="hero"><h1>Yuvi Crack Tool</h1><p class="mut">Admin & user login — ek hi page. Admin id se admin panel, user id se apna dashboard.</p></div>'
    + '<div class="center"><div class="card"><h3>🔐 Login</h3>'
    + '<label>Username</label><input id="g_u" autocomplete="username">'
    + '<label>Password</label><input id="g_p" type="password" autocomplete="current-password">'
    + '<div class="row"><button class="btn" onclick="doULogin()">Login</button></div>'
    + '<p class="mut" style="margin-top:10px">New here? <a href="/register">Register</a></p>'
    + '</div></div>';
  const s = 'async function doULogin(){var u=document.getElementById("g_u").value.trim(),p=document.getElementById("g_p").value;'
    + 'if(!u||!p){toast("fill all fields",1);return}var r=await api("/api/login-unified","POST",{username:u,password:p});'
    + 'if(r.j&&r.j.ok){if(r.j.where==="admin"){location.href="/admin"}else{location.href="/"+r.j.slug+"/"}}else toast((r.j&&r.j.error)||"login failed",1)}';
  return shell('Login', NAV_GUEST, 'home', c, s, '', true);
}

function pageRegister() {
  const c = '<div class="center"><div class="card"><h3>📝 Register</h3>'
    + '<label>Name</label><input id="r_n" placeholder="Your name">'
    + '<label>Username (panel url: domain.com/<b>username</b>/)</label><input id="r_u" placeholder="a-z 0-9 _">'
    + '<label>Password</label><input id="r_p" type="password">'
    + '<label>Referral code (required — admin se lo, auto-filled)</label><input id="r_r" placeholder="required">'
    + '<div class="row"><button class="btn" onclick="doReg()">Register & open my panel</button></div>'
    + '<p class="mut" style="margin-top:10px">Already have an account? <a href="/">Login</a></p>'
    + '</div></div>';
  const s = '(async function(){var m=location.search.match(/[?&]ref=([A-Za-z0-9]+)/);var el=document.getElementById("r_r");if(m){el.value=m[1].toUpperCase()}else{try{var dr=await api("/api/ref-default");if(dr.j&&dr.j.code){el.value=dr.j.code}}catch(e){}}})();'
    + 'async function doReg(){var b={name:document.getElementById("r_n").value,password:document.getElementById("r_p").value,username:document.getElementById("r_u").value.trim().toLowerCase(),ref:document.getElementById("r_r").value.trim()};'
    + 'var r=await api("/api/register","POST",b);if(r.j&&r.j.ok){location.href="/"+r.j.slug+"/"}else toast((r.j&&r.j.error)||"register failed",1)}';
  return shell('Register', NAV_GUEST, 'reg', c, s, '', true);
}

function pageUserDash(slug) {
  const c = '<div class="grid" id="stats"></div>'
    + '<div class="card" style="margin-top:12px"><h3>🔗 My panel URL (auto login URL)</h3><input id="myurl" readonly><div class="row"><button class="btn small" onclick="copyT(\'myurl\')">Copy my login URL</button></div></div>'
    + '<div class="card" style="margin-top:12px"><h3>🧩 My Loaders (jitne chahe)</h3><p class="mut">Har loader: lib/loader name + pkg + URL. URL me sirf domain+prefix (https:// mat lagao).</p><div id="loaders"></div>'
    + '<label>Loader / lib name</label><input id="nl_name" placeholder="my loader 1"><label>Package</label><input id="nl_pkg" placeholder="com.game.one"><label>URL</label><input id="nl_url" placeholder="yourdomain.com/prefix">'
    + '<div class="row"><button class="btn" onclick="addLoader()">Add loader</button></div></div>'
    + '<div class="card" style="margin-top:12px"><h3>⚙ Settings (curl endpoints + target lib)</h3>'
    + '<label>Endpoints (comma separated)</label><input id="f_eps" placeholder="/connect, /server, /api/verify">'
    + '<label>Target lib — sirf curl hook ke liye (empty = auto-scan all)</label><input id="f_tgt" placeholder="libnative.so">'
    + '<div class="row"><button class="btn" onclick="saveSettings()">Save settings</button></div></div>'
    + '<div class="card" style="margin-top:12px"><h3>🔑 Device keys (same APK par clash-proof)</h3><p class="mut">Key ko device me is file me daalo:<br><span class="mono">/sdcard/Download/.cracklib_key</span><br>Jis device me key hogi, wahan hamesha <b>tumhara</b> URL aayega — chahe APK same ho.</p><div id="keys"></div><div class="row"><input id="newkeyname" placeholder="key name" style="flex:1;min-width:140px"><button class="btn small" onclick="mkKey()">New key</button></div></div>'
    + '<div class="card" style="margin-top:12px"><h3>🎁 My referral</h3><div id="refbox"></div></div>'
    + '<div class="card" style="margin-top:12px"><h3>📡 Recent hits</h3><div class="twrap"><table><thead><tr><th>Package</th><th>IP</th><th>Time</th></tr></thead><tbody id="hits"></tbody></table></div></div>';
  const s = 'var ME=null;function dt(t){var d=new Date(t*1000);return d.toLocaleString()}'
    + 'async function load(){var r=await api("/api/me");if(!r.j||!r.j.ok){location.href="/";return}ME=r.j;'
    + 'document.getElementById("myurl").value=location.origin+"/"+r.j.user.username+"/";'
    + 'try{document.getElementById("f_eps").value=JSON.parse(r.j.endpoints||"[]").join(", ")}catch(e){}document.getElementById("f_tgt").value=r.j.target||"";'
    + 'document.getElementById("stats").innerHTML="<div class=card><h3>Loaders</h3><div class=big>"+(r.j.loaders||[]).length+"</div></div>"+"<div class=card><h3>Hits (24h)</h3><div class=big>"+r.j.stats.hits_day+"</div></div>"+"<div class=card><h3>Total hits</h3><div class=big>"+r.j.stats.hits_total+"</div></div>"+"<div class=card><h3>Referrals</h3><div class=big>"+r.j.stats.referred+"</div></div>";'
    + 'document.getElementById("loaders").innerHTML=(r.j.loaders||[]).map(function(l){return "<div style=\'margin:8px 0;padding:10px;border:1px solid var(--brd);border-radius:12px\'><b>"+l.name+"</b><br><span class=mono>"+l.pkg+"</span><br><label>URL</label><input id=lurl_"+l.id+" value=\'"+String(l.url).replace(/\'/g,"")+"\'>'
    + '<div class=row><button class=\'btn small\' onclick=saveLdr("+l.id+")>Save</button><button class=\'btn small danger\' onclick=delLdr("+l.id+")>Del</button></div></div>"}).join("")||"<p class=mut>no loaders yet — add one above</p>";'
    + 'var link=location.origin+"/register?ref="+r.j.user.ref_code;'
    + 'document.getElementById("refbox").innerHTML="<p class=mut>Code: <b>"+r.j.user.ref_code+"</b></p><label>Referral link</label><input id=refLink readonly value=\'"+link+"\'>"+"<div class=row><button class=\'btn small\' onclick=copyT(\\"refLink\\")>Copy link</button></div>";'
    + 'document.getElementById("hits").innerHTML=(r.j.hits||[]).map(function(h){return "<tr><td class=mono>"+h.pkg+"</td><td class=mono>"+(h.ip||"-")+"</td><td>"+dt(h.created_at)+"</td></tr>"}).join("")||"<tr><td colspan=3 class=mut>no hits yet</td></tr>";loadKeys()}'
    + 'async function loadKeys(){var r=await api("/api/my-keys");if(!r.j||!r.j.ok)return;document.getElementById("keys").innerHTML=(r.j.keys||[]).map(function(k){return "<div class=row style=\'align-items:center\'><input readonly value=\'"+k.k+"\' style=\'flex:1;min-width:120px\'><span class=mut>"+k.name+"</span><button class=\'btn small danger\' onclick=delKey(\\""+k.k+"\\")>Del</button></div>"}).join("")||"<p class=mut>no keys — pkg mapping active</p>"}'
    + 'async function mkKey(){var r=await api("/api/my-keys","POST",{name:document.getElementById("newkeyname").value});if(r.j&&r.j.ok){toast("key created — copy it now");document.getElementById("newkeyname").value="";loadKeys()}else toast((r.j&&r.j.error)||"failed",1)}'
    + 'async function delKey(k){if(!confirm("revoke this key?"))return;var r=await api("/api/my-keys","POST",{delete:k});if(r.j&&r.j.ok){loadKeys()}else toast("failed",1)}'
    + 'async function addLoader(){var r=await api("/api/my-loaders","POST",{action:"add",name:document.getElementById("nl_name").value,pkg:document.getElementById("nl_pkg").value,url:document.getElementById("nl_url").value});if(r.j&&r.j.ok){toast("loader added");load()}else toast((r.j&&r.j.error)||"failed",1)}'
    + 'async function saveLdr(id){var r=await api("/api/my-loaders","POST",{action:"set",id:id,url:document.getElementById("lurl_"+id).value});if(r.j&&r.j.ok){toast("saved");load()}else toast("failed",1)}'
    + 'async function delLdr(id){if(!confirm("delete loader?"))return;var r=await api("/api/my-loaders","POST",{action:"del",id:id});if(r.j&&r.j.ok){load()}else toast("failed",1)}'
    + 'async function saveSettings(){var r=await api("/api/my-url","POST",{endpoints:document.getElementById("f_eps").value,target:document.getElementById("f_tgt").value});if(r.j&&r.j.ok){toast("saved");load()}else toast((r.j&&r.j.error)||"failed",1)}load()';
  return shell(slug, userNav(slug), 'dash', c, s, slug);
}

function pageUserHits(slug) {
  const c = '<div class="card"><h3>📡 All hits</h3><div class="twrap"><table><thead><tr><th>Package</th><th>IP</th><th>Time</th></tr></thead><tbody id="hits"></tbody></table></div></div>';
  const s = 'async function load(){var r=await api("/api/my-hits?limit=200");if(!r.j||!r.j.ok){location.href="/";return}'
    + 'document.getElementById("hits").innerHTML=(r.j.hits||[]).map(function(h){var d=new Date(h.created_at*1000);return "<tr><td class=mono>"+h.pkg+"</td><td class=mono>"+(h.ip||"-")+"</td><td>"+d.toLocaleString()+"</td></tr>"}).join("")}load()';
  return shell(slug, userNav(slug), 'hits', c, s, slug);
}

function pageAdminLogin() {
  const c = '<div class="hero"><h1>Yuvi Crack Tool</h1><p class="mut">Admin login — users apni id yahan daalenge to seedha apne dashboard jayenge.</p></div>'
    + '<div class="center"><div class="card"><h3>🛡 Login</h3>'
    + '<label>Username</label><input id="a_u"><label>Password</label><input id="a_p" type="password">'
    + '<div class="row"><button class="btn" onclick="aLogin()">Login</button></div><p class="mut" style="margin-top:10px"><a href="/">Home</a> • <a href="/register">Register</a></p></div></div>';
  const s = 'async function aLogin(){var r=await api("/api/login-unified","POST",{username:document.getElementById("a_u").value,password:document.getElementById("a_p").value});'
    + 'if(r.j&&r.j.ok){if(r.j.where==="admin"){location.href="/admin"}else{location.href="/"+r.j.slug+"/"}}else toast("invalid login",1)}';
  return shell('Admin', NAV_ADMIN, 'dash', c, s, 'admin', true);
}

function pageAdminDash() {
  const c = '<div class="grid" id="stats"></div>'
    + '<div class="card" style="margin-top:12px"><h3>👥 Users</h3>'
    + '<div class="row"><input id="q" placeholder="search username / name" style="flex:1;min-width:180px"><button class="btn small" onclick="loadUsers()">Search</button></div>'
    + '<div class="twrap" style="margin-top:8px"><table><thead><tr><th>User</th><th>Loaders</th><th>Stats</th><th>Action</th></tr></thead><tbody id="users"></tbody></table></div></div>';
  const s = 'function dt(t){return new Date(t*1000).toLocaleString()}'
    + 'async function load(){var r=await api("/api/admin/stats");if(!r.j||!r.j.ok){location.href="/admin";return}'
    + 'document.getElementById("stats").innerHTML="<div class=card><h3>Users</h3><div class=big>"+r.j.users+"</div></div>"+"<div class=card><h3>Blocked</h3><div class=big>"+r.j.blocked+"</div></div>"+"<div class=card><h3>Hits 24h</h3><div class=big>"+r.j.hits_day+"</div></div>"+"<div class=card><h3>Unclaimed</h3><div class=big>"+r.j.unclaimed+"</div></div>";loadUsers()}'
    + 'function parseL(s){try{var a=JSON.parse(s||"[]");return Array.isArray(a)?a:[]}catch(e){return[]}}'
    + 'function ldrHtml(u){return parseL(u.loaders||"").map(function(x){return "<div style=\'margin:6px 0;padding:8px;border:1px solid var(--brd);border-radius:10px\'><b>"+x.name+"</b> <span class=mono>"+x.pkg+"</span><br><input id=alu_"+x.id+" value=\'"+String(x.url).replace(/\'/g,"")+"\' style=\'margin:6px 0\'><div class=row><button class=\'btn small\' onclick=admLdrSet("+x.id+")>Save</button><button class=\'btn small danger\' onclick=admLdrDel("+x.id+")>Del</button></div></div>"}).join("")'
    + '"<div style=\'margin-top:6px\'><input id=aln_"+u.id+" placeholder=\'loader name\' style=\'margin-bottom:4px\'><input id=alp_"+u.id+" placeholder=\'pkg\' style=\'margin-bottom:4px\'><input id=alu2_"+u.id+" placeholder=\'url\' style=\'margin-bottom:4px\'><button class=\'btn small\' onclick=admLdrAdd("+u.id+")>Add loader</button></div>"}'
    + 'async function loadUsers(){var q=document.getElementById("q").value;var r=await api("/api/admin/users?q="+encodeURIComponent(q));if(!r.j||!r.j.ok)return;'
    + 'document.getElementById("users").innerHTML=r.j.users.map(function(u){return "<tr><td><b>"+u.username+"</b><br><span class=mut>"+u.name+" • ref "+u.ref_code+"</span><br>"+(u.blocked?"<span class=\'pill off\'>BLOCKED</span>":"<span class=pill>OK</span>")+"</td><td>"+ldrHtml(u)+"</td>"+"<td class=mut>ref:"+u.ref_count+"<br>hits:"+u.hits+"<br>keys:"+u.keys+"</td>"+"<td><div class=row>"+(u.blocked?"<button class=\'btn small ok\' onclick=blk("+u.id+",0)>Unblock</button>":"<button class=\'btn small danger\' onclick=blk("+u.id+",1)>Block</button>")+"<button class=\'btn small danger\' onclick=delU("+u.id+",\'"+u.username+"\')>Del</button></div></td></tr>"}).join("")}'
    + 'async function admLdrAdd(uid){var r=await api("/api/admin/loaders","POST",{action:"add",user_id:uid,name:document.getElementById("aln_"+uid).value,pkg:document.getElementById("alp_"+uid).value,url:document.getElementById("alu2_"+uid).value});if(r.j&&r.j.ok){toast("loader added");loadUsers()}else toast((r.j&&r.j.error)||"failed",1)}'
    + 'async function admLdrSet(id){var r=await api("/api/admin/loaders","POST",{action:"set",id:id,url:document.getElementById("alu_"+id).value});if(r.j&&r.j.ok){toast("saved");loadUsers()}else toast("failed",1)}'
    + 'async function admLdrDel(id){if(!confirm("delete loader?"))return;var r=await api("/api/admin/loaders","POST",{action:"del",id:id});if(r.j&&r.j.ok){loadUsers()}else toast("failed",1)}'
    + 'async function blk(id,v){var r=await api("/api/admin/user","POST",{id:id,blocked:v});if(r.j&&r.j.ok){loadUsers()}else toast("failed",1)}'
    + 'async function delU(id,n){if(!confirm("delete "+n+"?"))return;var r=await api("/api/admin/user","POST",{id:id,delete:1});if(r.j&&r.j.ok){loadUsers()}else toast("failed",1)}load()';
  return shell('Admin', NAV_ADMIN, 'dash', c, s, 'admin');
}

function pageAdminUsers() { return pageAdminDash(); }

function pageAdminReferral() {
  const c = '<div class="card"><h3>🎁 Referral codes</h3><p class="mut">Duration khatam hone par code expire ho jayega. Default code register page par auto-fill hoga.</p>'
    + '<div class="row"><select id="rc_dur" style="flex:1;min-width:120px"><option value="0">Unlimited</option><option value="1">1 day</option><option value="7">7 days</option><option value="30">30 days</option><option value="90">90 days</option></select>'
    + '<input id="rc_uses" placeholder="max uses (0=∞)" style="max-width:130px"><button class="btn small" onclick="mkRef()">Generate</button></div>'
    + '<div class="twrap" style="margin-top:8px"><table><thead><tr><th>Code</th><th>Duration</th><th>Uses</th><th>Default</th><th>Action</th></tr></thead><tbody id="refs"></tbody></table></div></div>';
  const s = 'async function load(){var r=await api("/api/admin/refcodes");if(!r.j||!r.j.ok){location.href="/admin";return}'
    + 'document.getElementById("refs").innerHTML=(r.j.codes||[]).map(function(x){var exp=x.expires_at?new Date(x.expires_at*1000).toLocaleDateString():"∞";return "<tr><td class=mono><b>"+x.code+"</b></td><td>"+(x.duration_days?x.duration_days+"d":"∞")+"<br><span class=mut>exp "+exp+"</span></td><td>"+x.uses+(x.max_uses?"/"+x.max_uses:"")+"</td><td>"+(x.is_default?"<span class=pill>DEFAULT</span>":"")+"</td><td><div class=row>"+(x.is_default?"":"<button class=\'btn small\' onclick=setDef(\\""+x.code+"\\")>Default</button>")+"<button class=\'btn small danger\' onclick=delRef(\\""+x.code+"\\")>Del</button></div></td></tr>"}).join("")||"<tr><td colspan=5 class=mut>none — generate one</td></tr>"}'
    + 'async function mkRef(){var r=await api("/api/admin/refcode","POST",{action:"generate",duration_days:document.getElementById("rc_dur").value,max_uses:document.getElementById("rc_uses").value});if(r.j&&r.j.ok){toast("code: "+r.j.code);load()}else toast("failed",1)}'
    + 'async function setDef(c){var r=await api("/api/admin/refcode","POST",{action:"default",code:c});if(r.j&&r.j.ok){load()}else toast("failed",1)}'
    + 'async function delRef(c){if(!confirm("delete "+c+"?"))return;var r=await api("/api/admin/refcode","POST",{action:"delete",code:c});if(r.j&&r.j.ok){load()}else toast("failed",1)}load()';
  return shell('Admin', NAV_ADMIN, 'ref', c, s, 'admin');
}

function pageAdminUnclaimed() {
  const c = '<div class="card"><h3>📦 Unclaimed PKGs</h3><p class="mut">Ye packages lib ne bheje par kisi user se jude nahi. User id daal ke assign karo.</p>'
    + '<div class="twrap" style="margin-top:8px"><table><thead><tr><th>Package</th><th>Hits</th><th>Last seen</th><th>Assign to user id</th></tr></thead><tbody id="rows"></tbody></table></div></div>';
  const s = 'async function load(){var r=await api("/api/admin/unclaimed");if(!r.j||!r.j.ok){location.href="/admin";return}'
    + 'document.getElementById("rows").innerHTML=(r.j.pkgs||[]).map(function(p,i){return "<tr><td class=mono>"+p.pkg+"</td><td>"+p.c+"</td><td>"+new Date(p.last_seen*1000).toLocaleString()+"</td>"+"<td><div class=row><input id=au_"+i+" placeholder=\'user id\' style=\'max-width:110px\'><button class=\'btn small\' onclick=assign(\\""+p.pkg+"\\","+i+")>Assign</button></div></td></tr>"}).join("")||"<tr><td colspan=4 class=mut>none</td></tr>"}'
    + 'async function assign(pkg,i){var v=document.getElementById("au_"+i).value;var r=await api("/api/admin/assign","POST",{pkg:pkg,user_id:parseInt(v,10)});if(r.j&&r.j.ok){toast("assigned");load()}else toast((r.j&&r.j.error)||"failed",1)}load()';
  return shell('Admin', NAV_ADMIN, 'uncl', c, s, 'admin');
}

function pageAdminHits() {
  const c = '<div class="card"><h3>📡 Hits</h3>'
    + '<div class="row"><input id="f_u" placeholder="filter user id (empty=all)" style="flex:1;min-width:160px"><button class="btn small" onclick="load()">Load</button></div>'
    + '<div class="twrap" style="margin-top:8px"><table><thead><tr><th>User</th><th>Package</th><th>IP</th><th>Time</th></tr></thead><tbody id="rows"></tbody></table></div></div>';
  const s = 'async function load(){var u=document.getElementById("f_u").value;var r=await api("/api/admin/hits?limit=200"+(u?"&user="+encodeURIComponent(u):""));if(!r.j||!r.j.ok){location.href="/admin";return}'
    + 'document.getElementById("rows").innerHTML=(r.j.hits||[]).map(function(h){return "<tr><td>"+(h.username||"<span class=mut>?</span>")+"</td><td class=mono>"+h.pkg+"</td><td class=mono>"+(h.ip||"-")+"</td><td>"+new Date(h.created_at*1000).toLocaleString()+"</td></tr>"}).join("")}load()';
  return shell('Admin', NAV_ADMIN, 'hits', c, s, 'admin');
}

/* ================= router ================= */
function htmlResp(h) { return new Response(h, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Build-Tag': BUILD_TAG } }); }

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const path = url.pathname;
    const m = req.method;
    try { await ensureSchemaOnce(env); } catch (e) {}

    /* --- lib + auth APIs --- */
    if (path === '/api/health') return apiHealth(req, env);
    if (path === '/api/validate' && m === 'POST') return apiValidate(req, env, ctx);
    if (path === '/api/register' && m === 'POST') return apiRegister(req, env);
    if (path === '/api/login' && m === 'POST') return apiLogin(req, env);
    if (path === '/api/login-unified' && m === 'POST') return apiLoginUnified(req, env);
    if (path === '/api/ref-default') return apiRefDefault(req, env);
    if (path === '/logout') return new Response('', { status: 302, headers: { Location: '/', 'Set-Cookie': cookieHeader(req, 'sess', null, 0) } });
    if (path === '/api/me') return apiMe(req, env);
    if (path === '/api/my-url' && m === 'POST') return apiMyUrl(req, env);
    if (path === '/api/my-loaders' && m === 'POST') return apiMyLoaders(req, env);
    if (path === '/api/my-keys') return apiMyKeys(req, env);
    if (path === '/api/my-hits') return apiMyHits(req, env);
    if (path === '/api/admin/login' && m === 'POST') return apiAdminLogin(req, env);
    if (path === '/admin/logout') return new Response('', { status: 302, headers: { Location: '/admin', 'Set-Cookie': cookieHeader(req, 'asess', null, 0) } });
    if (path === '/api/admin/stats') return apiAdminStats(req, env);
    if (path === '/api/admin/users') return apiAdminUsers(req, env);
    if (path === '/api/admin/user' && m === 'POST') return apiAdminUserUpdate(req, env);
    if (path === '/api/admin/loaders' && m === 'POST') return apiAdminLoaders(req, env);
    if (path === '/api/admin/refcodes') return apiAdminRefcodes(req, env);
    if (path === '/api/admin/refcode' && m === 'POST') return apiAdminRefcode(req, env);
    if (path === '/api/admin/hits') return apiAdminHits(req, env);
    if (path === '/api/admin/unclaimed') return apiAdminUnclaimed(req, env);
    if (path === '/api/admin/assign' && m === 'POST') return apiAdminAssign(req, env);

    /* --- pages --- */
    if (path === '/' || path === '/index.html') {
      const uid = await checkSession(env, 'u', getCookies(req).sess);
      if (uid) {
        const u = await env.DB.prepare('SELECT username FROM users WHERE id=?').bind(uid).first();
        if (u) return new Response('', { status: 302, headers: { Location: '/' + u.username + '/' } });
      }
      const a = await checkSession(env, 'a', getCookies(req).asess);
      if (a === '1') return new Response('', { status: 302, headers: { Location: '/admin' } });
      return htmlResp(pageLanding());
    }
    if (path === '/register' || path === '/register/') return htmlResp(pageRegister());
    if (path === '/login' || path === '/login/') {
      const a = await checkSession(env, 'a', getCookies(req).asess);
      if (a === '1') return new Response('', { status: 302, headers: { Location: '/admin' } });
      const uid = await checkSession(env, 'u', getCookies(req).sess);
      if (uid) {
        const u = await env.DB.prepare('SELECT username FROM users WHERE id=?').bind(uid).first();
        if (u) return new Response('', { status: 302, headers: { Location: '/' + u.username + '/' } });
      }
      return htmlResp(pageLogin());
    }
    if (path === '/admin' || path === '/admin/') {
      const a = await checkSession(env, 'a', getCookies(req).asess);
      if (a !== '1') return htmlResp(pageAdminLogin());
      return htmlResp(pageAdminDash());
    }
    if (path === '/admin/users' || path === '/admin/users/') {
      const a = await checkSession(env, 'a', getCookies(req).asess);
      if (a !== '1') return new Response('', { status: 302, headers: { Location: '/admin' } });
      return htmlResp(pageAdminUsers());
    }
    if (path === '/admin/unclaimed' || path === '/admin/unclaimed/') {
      const a = await checkSession(env, 'a', getCookies(req).asess);
      if (a !== '1') return new Response('', { status: 302, headers: { Location: '/admin' } });
      return htmlResp(pageAdminUnclaimed());
    }
    if (path === '/admin/hits' || path === '/admin/hits/') {
      const a = await checkSession(env, 'a', getCookies(req).asess);
      if (a !== '1') return new Response('', { status: 302, headers: { Location: '/admin' } });
      return htmlResp(pageAdminHits());
    }
    if (path === '/admin/referral' || path === '/admin/referral/') {
      const a = await checkSession(env, 'a', getCookies(req).asess);
      if (a !== '1') return new Response('', { status: 302, headers: { Location: '/admin' } });
      return htmlResp(pageAdminReferral());
    }
    const sm = path.match(/^\/([a-z0-9_]{3,20})(\/(hits)?\/?)?$/);
    if (sm) {
      const uid = await checkSession(env, 'u', getCookies(req).sess);
      if (!uid) return new Response('', { status: 302, headers: { Location: '/' } });
      const u = await env.DB.prepare('SELECT username FROM users WHERE id=?').bind(uid).first();
      if (!u || u.username !== sm[1]) return new Response('', { status: 302, headers: { Location: '/' } });
      if (sm[3] === 'hits') return htmlResp(pageUserHits(sm[1]));
      return htmlResp(pageUserDash(sm[1]));
    }
    return new Response('not found', { status: 404 });
  }
};
