const state = {
  user: null,
  csrf: null,
  maxActiveKeys: 2,
  ready: false,
};

const cache = {
  apps: { q: "", page: 1, items: [], total: 0 },
  users: { q: "", page: 1, items: [], total: 0 },
  referrals: { page: 1, items: [], total: 0 },
};

const ICONS = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  package: '<path d="M21 8 12 3 3 8v8l9 5 9-5V8Z"/><path d="m3 8 9 5 9-5"/><path d="M12 13v8"/>',
  key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m11 12 9-9"/><path d="m17 6 3 3"/><path d="m14 9 2 2"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  ticket: '<path d="M3 9a3 3 0 0 0 0 6v3a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3a3 3 0 0 1 0-6V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v3Z"/><path d="M13 5v2"/><path d="M13 17v2"/><path d="M13 11v2"/>',
  settings: '<path d="M4 21v-7"/><path d="M4 10V3"/><path d="M12 21v-9"/><path d="M12 8V3"/><path d="M20 21v-5"/><path d="M20 12V3"/><path d="M1 14h6"/><path d="M9 8h6"/><path d="M17 16h6"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  menu: '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>',
  plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  trash: '<path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M10 11v6"/><path d="M14 11v6"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  shield: '<path d="M12 22s8-3.5 8-10V5l-8-3-8 3v7c0 6.5 8 10 8 10Z"/>',
  check: '<path d="m20 6-11 11-5-5"/>',
  alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1Z"/>',
  external: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M3 21v-5h5"/>',
  arrow: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  lock: '<rect x="3" y="11" width="18" height="10" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  user: '<path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="7" r="4"/>',
};

function icon(name, cls = "h-5 w-5") {
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ""}</svg>`;
}

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function $(selector, root = document) {
  return root.querySelector(selector);
}

function readCookie(name) {
  const part = document.cookie.split("; ").find((entry) => entry.startsWith(`${name}=`));
  return part ? decodeURIComponent(part.slice(name.length + 1)) : null;
}

const dateFmt = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Kolkata",
});

const shortDateFmt = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata",
});

function fmt(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return `${dateFmt.format(date)} IST`;
}

function fmtShort(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return shortDateFmt.format(date);
}

function debounce(fn, wait) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

function toast(message, type = "info") {
  const root = $("#toast-root");
  if (!root) return;
  const el = document.createElement("div");
  el.className = `toast toast-${type}`;
  el.innerHTML = `${icon(type === "ok" ? "check" : type === "err" ? "alert" : "info", "h-4 w-4 shrink-0")}<span>${esc(message)}</span>`;
  root.appendChild(el);
  setTimeout(() => {
    el.classList.add("toast-out");
    setTimeout(() => el.remove(), 250);
  }, 3600);
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast("Copied to clipboard", "ok");
    return;
  } catch {
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const copied = document.execCommand("copy");
      area.remove();
      toast(copied ? "Copied to clipboard" : "Copy failed", copied ? "ok" : "err");
    } catch {
      toast("Copy failed", "err");
    }
  }
}

async function api(path, { method = "GET", body } = {}) {
  const headers = new Headers();
  let payload;
  if (body !== undefined) {
    headers.set("content-type", "application/json");
    payload = JSON.stringify(body);
  }
  if (method !== "GET" && state.csrf) headers.set("x-csrf-token", state.csrf);

  const response = await fetch(path, {
    method,
    headers,
    body: payload,
    credentials: "same-origin",
  });

  let data = null;
  if ((response.headers.get("content-type") || "").includes("application/json")) {
    data = await response.json().catch(() => null);
  }

  if (!response.ok) {
    if (response.status === 401 && state.user && !path.startsWith("/api/auth/")) {
      state.user = null;
      state.csrf = null;
      navigate("/login", { replace: true });
    }
    const error = new Error(data?.message || "Request failed. Please try again.");
    error.code = data?.error;
    error.status = response.status;
    throw error;
  }

  if (data?.csrf_token) state.csrf = data.csrf_token;
  return data;
}

function statusBadge(status) {
  const tone = {
    active: "badge-green",
    suspended: "badge-red",
    revoked: "badge-red",
    disabled: "badge-amber",
  }[status] || "badge-slate";
  return `<span class="badge ${tone}">${esc(status)}</span>`;
}

function roleBadge(role) {
  return `<span class="badge ${role === "professor" ? "badge-sky" : "badge-slate"}">${esc(role)}</span>`;
}

function statCard(iconName, label, value, hint) {
  return `<div class="card flex items-start gap-4 p-5">
    <span class="stat-icon">${icon(iconName, "h-5 w-5")}</span>
    <div class="min-w-0">
      <p class="text-xs font-medium uppercase tracking-wider text-slate-500">${esc(label)}</p>
      <p class="mt-1 truncate text-2xl font-semibold text-slate-900">${esc(value)}</p>
      <p class="mt-0.5 text-xs text-slate-500">${esc(hint)}</p>
    </div>
  </div>`;
}

function emptyState(iconName, title, text) {
  return `<div class="table-empty">
    <span class="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-slate-100/80 text-slate-500">${icon(iconName)}</span>
    <p class="text-sm font-medium text-slate-700">${esc(title)}</p>
    <p class="mt-1 text-xs text-slate-500">${esc(text)}</p>
  </div>`;
}

function errorPanel(message) {
  return `<div class="card p-8 text-center">
    <span class="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-rose-50 text-rose-600">${icon("alert")}</span>
    <p class="text-sm text-slate-700">${esc(message || "Could not load this page.")}</p>
    <button class="btn-ghost mt-4" data-action="reload-page">${icon("refresh", "h-4 w-4")} Try again</button>
  </div>`;
}

function loadingRows(cols) {
  return `<div class="space-y-3 p-4">${Array.from({ length: 4 })
    .map(
      () =>
        `<div class="flex animate-pulse items-center gap-4"><div class="h-3 w-1/3 rounded bg-slate-200/70"></div><div class="h-3 w-1/6 rounded bg-slate-100/80"></div><div class="h-3 w-1/5 rounded bg-slate-100/80"></div><div class="ml-auto h-3 w-16 rounded bg-slate-100/80"></div></div>`,
    )
    .join("")}</div>`;
}

function pager(total, page, limit, action) {
  const pages = Math.max(1, Math.ceil(total / limit));
  const start = total === 0 ? 0 : (page - 1) * limit + 1;
  const end = Math.min(total, page * limit);
  return `<div class="flex flex-col gap-3 border-t border-slate-200/80 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
    <p class="text-xs text-slate-500">Showing ${start}–${end} of ${total}</p>
    <div class="flex items-center gap-2">
      <button class="btn-ghost btn-sm" data-action="${action}" data-page="${page - 1}" ${page <= 1 ? "disabled" : ""}>Previous</button>
      <span class="px-2 text-xs text-slate-500">Page ${page} / ${pages}</span>
      <button class="btn-ghost btn-sm" data-action="${action}" data-page="${page + 1}" ${page >= pages ? "disabled" : ""}>Next</button>
    </div>
  </div>`;
}

function shortUrl(value) {
  try {
    const url = new URL(value);
    return `${url.hostname}${url.pathname === "/" ? "" : url.pathname}`;
  } catch {
    return value;
  }
}

function navigate(path, { replace = false } = {}) {
  if (replace) history.replaceState({}, "", path);
  else history.pushState({}, "", path);
  renderRoute();
}

function layout(active, title, subtitle, content) {
  const user = state.user;
  const professor = user.role === "professor";
  const navLink = (key, href, label, iconName) =>
    `<a href="${href}" data-link class="sidebar-link ${active === key ? "active" : ""}">${icon(iconName, "h-[18px] w-[18px]")}<span>${label}</span></a>`;
  const mobileLink = (key, href, label, iconName) =>
    `<a href="${href}" data-link class="mobile-nav-link ${active === key ? "active" : ""}">${icon(iconName)}<span>${label}</span></a>`;

  const mobileNav = professor
    ? `${mobileLink("overview", "/dashboard", "Home", "grid")}
       ${mobileLink("apps", "/dashboard?tab=apps", "Apps", "package")}
       ${mobileLink("keys", "/dashboard?tab=keys", "Keys", "key")}
       ${mobileLink("p-users", "/professor/users", "Users", "users")}
       ${mobileLink("p-referrals", "/professor/referrals", "Codes", "ticket")}`
    : `${mobileLink("overview", "/dashboard", "Home", "grid")}
       ${mobileLink("apps", "/dashboard?tab=apps", "Apps", "package")}
       ${mobileLink("keys", "/dashboard?tab=keys", "Keys", "key")}
       ${mobileLink("settings", "/settings", "Settings", "settings")}`;

  $("#root").innerHTML = `<div class="min-h-screen lg:flex">
    <aside id="sidebar" class="hidden w-72 shrink-0 flex-col border-r border-white/70 bg-white/55 backdrop-blur-xl lg:sticky lg:top-0 lg:flex lg:h-screen">
      <div class="flex h-20 items-center gap-3 px-5">
        <span class="brand-mark h-10 w-10">${icon("shield", "h-5 w-5")}</span>
        <div>
          <p class="text-sm font-bold tracking-[0.18em] text-slate-900">ARC LIB</p>
          <p class="text-[10px] font-medium uppercase tracking-[0.28em] text-emerald-600">Manager</p>
        </div>
      </div>
      <nav class="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        <p class="nav-label">Workspace</p>
        ${navLink("overview", "/dashboard", "Overview", "grid")}
        ${navLink("apps", "/dashboard?tab=apps", "Applications", "package")}
        ${navLink("keys", "/dashboard?tab=keys", "Unique keys", "key")}
        ${navLink("settings", "/settings", "Settings", "settings")}
        ${
          professor
            ? `<p class="nav-label mt-5">Professor</p>
               ${navLink("p-users", "/professor/users", "User accounts", "users")}
               ${navLink("p-referrals", "/professor/referrals", "Referral codes", "ticket")}`
            : ""
        }
      </nav>
      <div class="border-t border-white/70 p-3">
        <a href="/settings" data-link class="flex items-center gap-3 rounded-2xl border border-white/70 bg-white/60 px-3 py-2.5 transition hover:border-emerald-200 hover:bg-emerald-50/50">
          <span class="avatar">${esc(user.username.slice(0, 2).toUpperCase())}</span>
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm font-semibold text-slate-900">${esc(user.username)}</p>
            <p class="text-[11px] capitalize text-slate-500">${esc(user.role)}</p>
          </div>
          ${roleBadge(user.role)}
        </a>
        <button class="sidebar-link mt-1 w-full text-rose-600 hover:bg-rose-50 hover:text-rose-700" data-action="logout">${icon("logout", "h-[18px] w-[18px]")}<span>Sign out</span></button>
      </div>
    </aside>
    <div class="flex min-h-screen min-w-0 flex-1 flex-col">
      <header class="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-white/70 bg-white/65 px-4 backdrop-blur-xl sm:px-6 lg:px-10">
        <div class="flex min-w-0 items-center gap-3">
          <span class="brand-mark h-9 w-9 lg:hidden">${icon("shield", "h-[18px] w-[18px]")}</span>
          <div class="min-w-0">
            <h1 class="truncate text-base font-semibold tracking-tight text-slate-900 sm:text-lg">${esc(title)}</h1>
            <p class="truncate text-xs text-slate-500">${esc(subtitle)}</p>
          </div>
        </div>
        <div class="flex shrink-0 items-center gap-2">
          <span class="hidden items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 sm:flex">
            <span class="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500"></span> Protected
          </span>
          <a href="/settings" data-link class="avatar lg:hidden" aria-label="Account settings">${esc(user.username.slice(0, 2).toUpperCase())}</a>
        </div>
      </header>
      <main id="page-content" class="w-full max-w-[1500px] flex-1 px-4 pb-28 pt-5 sm:px-6 sm:pt-6 lg:px-10 lg:pb-10">${content}</main>
    </div>
    <nav class="mobile-nav" aria-label="Primary">${mobileNav}</nav>
  </div>`;
}

function authLayout(content) {
  const feature = (iconName, title, text) =>
    `<div class="auth-feature">
      <span class="stat-icon mb-3">${icon(iconName, "h-4 w-4")}</span>
      <p class="text-sm font-semibold text-slate-800">${title}</p>
      <p class="mt-1 text-[11px] leading-relaxed text-slate-500">${text}</p>
    </div>`;

  return `<div class="auth-bg flex min-h-screen items-center justify-center px-4 py-8 sm:py-12">
    <div class="relative z-10 mx-auto grid w-full max-w-6xl items-center gap-10 lg:grid-cols-[1.05fr_.95fr] lg:px-6">
      <section class="hidden lg:block">
        <span class="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white/60 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-emerald-700 backdrop-blur">
          <span class="h-1.5 w-1.5 rounded-full bg-emerald-500"></span> Control plane
        </span>
        <h1 class="mt-6 max-w-xl text-5xl font-semibold leading-[1.05] tracking-tight text-slate-900">
          Resolution infrastructure, <span class="bg-gradient-to-r from-emerald-600 to-cyan-600 bg-clip-text text-transparent">refined.</span>
        </h1>
        <p class="mt-5 max-w-md text-sm leading-relaxed text-slate-500">
          A private, mobile-first console for per-user library resolution. Register packages,
          issue isolated keys, and revoke access instantly.
        </p>
        <div class="mt-8 grid max-w-lg gap-3 sm:grid-cols-3">
          ${feature("shield", "Isolated", "One key per account, scoped to its own packages.")}
          ${feature("key", "Revocable", "Rotate or revoke access without redeploying.")}
          ${feature("clock", "Audited", "Every sensitive action leaves a trace.")}
        </div>
        <p class="mt-10 text-[11px] font-medium uppercase tracking-[0.24em] text-slate-400">Private access · no public indexing</p>
      </section>

      <div class="w-full max-w-md justify-self-center lg:justify-self-end">
        <div class="mb-6 flex items-center justify-center gap-3 lg:hidden">
          <span class="brand-mark h-11 w-11">${icon("shield", "h-6 w-6")}</span>
          <div>
            <p class="text-lg font-bold tracking-[0.2em] text-slate-900">ARC LIB</p>
            <p class="text-[10px] font-semibold uppercase tracking-[0.32em] text-emerald-600">Manager</p>
          </div>
        </div>
        <div class="card p-6 sm:p-8">${content}</div>
        <p class="mt-6 flex items-center justify-center gap-2 text-center text-[11px] text-slate-400">
          ${icon("lock", "h-3.5 w-3.5")} Encrypted session · CSRF protected
        </p>
      </div>
    </div>
  </div>`;
}

function renderLogin() {
  $("#root").innerHTML = authLayout(`
    <div class="mb-6">
      <div class="mb-3 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
        ${icon("user", "h-3.5 w-3.5")} User & professor access
      </div>
      <h2 class="text-2xl font-semibold tracking-tight text-slate-900">Welcome back</h2>
      <p class="mt-1.5 text-sm text-slate-500">Sign in to your resolution console.</p>
    </div>
    <form id="login-form" class="space-y-4" novalidate>
      <label class="block">
        <span class="label">Username</span>
        <input class="input" name="username" autocomplete="username" placeholder="your_username" required maxlength="24" />
      </label>
      <label class="block">
        <span class="label">Password</span>
        <input class="input" name="password" type="password" autocomplete="current-password" placeholder="••••••••" required maxlength="128" />
      </label>
      <button class="btn-primary w-full" type="submit">${icon("lock", "h-4 w-4")} Sign in securely</button>
    </form>
    <p class="mt-6 text-center text-sm text-slate-500">New here? <a class="link" href="/register" data-link>Create an account</a></p>
  `);
}

async function renderRegister() {
  $("#root").innerHTML = authLayout(`
    <div class="mb-6">
      <div class="mb-3 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
        ${icon("ticket", "h-3.5 w-3.5")} Invite only
      </div>
      <h2 class="text-2xl font-semibold tracking-tight text-slate-900">Create your account</h2>
      <p class="mt-1.5 text-sm text-slate-500">Registration requires a valid referral code.</p>
    </div>
    <form id="register-form" class="space-y-4" novalidate>
      <label class="block">
        <span class="label">Username</span>
        <input class="input" name="username" autocomplete="username" placeholder="your_username" required minlength="3" maxlength="24" />
        <span class="hint">3–24 characters: letters, numbers or underscore.</span>
      </label>
      <label class="block">
        <span class="label">Password</span>
        <input class="input" name="password" type="password" autocomplete="new-password" placeholder="At least 8 characters" required minlength="8" maxlength="128" />
        <span class="hint">At least one letter and one number.</span>
      </label>
      <label class="block">
        <span class="label">Referral code</span>
        <input class="input font-mono uppercase" id="referral-input" name="referral_code" placeholder="REF-XXXXXX" required maxlength="12" autocomplete="off" />
        <span class="hint" id="referral-hint">Ask your professor for a referral code.</span>
      </label>
      <button class="btn-primary w-full" type="submit">Create account</button>
    </form>
    <p class="mt-6 text-center text-sm text-slate-500">Already registered? <a class="link" href="/login" data-link>Sign in</a></p>
  `);

  try {
    const config = await api("/api/public/config");
    if (location.pathname !== "/register") return;
    const input = $("#referral-input");
    const hint = $("#referral-hint");
    if (input && hint && config.default_referral_valid && config.default_referral_code) {
      input.value = config.default_referral_code;
      hint.textContent = "Default referral code applied. You can replace it with another code.";
    }
  } catch {
    return;
  }
}

function renderNotFound() {
  const body = `<div class="card mx-auto max-w-lg p-10 text-center">
    <p class="text-5xl font-bold text-slate-900">404</p>
    <p class="mt-2 text-sm text-slate-500">This page does not exist.</p>
    <a class="btn-primary mt-6 inline-flex" href="${state.user ? "/dashboard" : "/login"}" data-link>Go to ${state.user ? "dashboard" : "sign in"}</a>
  </div>`;
  if (state.user) layout(null, "Page not found", "Unknown route", body);
  else $("#root").innerHTML = authLayout(body);
}

async function renderRoute() {
  const path = location.pathname;
  const params = new URLSearchParams(location.search);

  if (path === "/" || path === "") {
    navigate(state.user ? "/dashboard" : "/login", { replace: true });
    return;
  }

  if (path === "/login") {
    if (state.user) return navigate("/dashboard", { replace: true });
    renderLogin();
    return;
  }

  if (path === "/register") {
    if (state.user) return navigate("/dashboard", { replace: true });
    await renderRegister();
    return;
  }

  if (!state.user) {
    navigate("/login", { replace: true });
    return;
  }

  if (path === "/dashboard") {
    const tab = params.get("tab") || "overview";
    if (tab === "apps") return renderApps();
    if (tab === "keys") return renderKeys();
    return renderOverview();
  }

  if (path === "/settings") return renderSettings();
  if (path === "/professor/users" || path === "/professor/referrals") {
    if (state.user.role !== "professor") {
      toast("Professor access is required.", "err");
      navigate("/dashboard", { replace: true });
      return;
    }
    if (path.endsWith("/users")) return renderProfessorUsers();
    return renderReferrals();
  }

  renderNotFound();
}

async function renderOverview() {
  layout("overview", "Overview", `Welcome back, ${state.user.username}`, `<div id="overview-area">${loadingRows(4)}</div>`);
  const target = $("#overview-area");
  if (!target) return;
  try {
    const data = await api("/api/me/overview");
    if (!document.body.contains(target)) return;
    const stats = data.stats || {};
    const actions = data.recent_activity || [];
    target.innerHTML = `<div class="space-y-6">
      <section class="hero-panel">
        <div class="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div class="min-w-0">
            <p class="text-[10px] font-semibold uppercase tracking-[0.3em] text-emerald-100/80">Command center</p>
            <h2 class="mt-2 truncate text-2xl font-semibold tracking-tight text-white sm:text-3xl">Welcome back, ${esc(state.user.username)}</h2>
            <p class="mt-1 text-sm text-emerald-50/80">Your resolution infrastructure is online.</p>
          </div>
          <div class="flex flex-wrap gap-2">
            <span class="hero-chip">${icon("shield", "h-3.5 w-3.5")} ${state.user.role === "professor" ? "Professor console" : "User workspace"}</span>
            <span class="hero-chip">${icon("key", "h-3.5 w-3.5")} ${stats.active_keys ?? 0} active keys</span>
          </div>
        </div>
      </section>
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        ${statCard("package", "Applications", stats.apps ?? 0, "Registered packages")}
        ${statCard("key", "Active keys", stats.active_keys ?? 0, `Limit ${state.maxActiveKeys} per account`)}
        ${statCard("shield", "Revoked keys", stats.revoked_keys ?? 0, "Rotation history")}
        ${statCard("calendar", "Member since", fmtShort(data.account_created_at), "Account created")}
      </div>
      <div class="grid gap-6 xl:grid-cols-3">
        <div class="card xl:col-span-2">
          <div class="flex items-center justify-between border-b border-slate-200/80 px-5 py-4">
            <div>
              <h2 class="text-sm font-semibold text-slate-900">Recent activity</h2>
              <p class="text-xs text-slate-500">Security-relevant events on your account</p>
            </div>
            <span class="text-slate-500">${icon("clock", "h-4 w-4")}</span>
          </div>
          ${
            actions.length
              ? `<ul class="divide-y divide-slate-200/70">${actions
                  .map(
                    (item) => `<li class="flex items-start gap-3 px-5 py-3">
                      <span class="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100/80 text-slate-500">${icon(activityIcon(item.action), "h-4 w-4")}</span>
                      <div class="min-w-0 flex-1">
                        <p class="text-sm text-slate-700">${esc(activityLabel(item.action))}</p>
                        <p class="text-xs text-slate-500">${esc(fmt(item.created_at))}</p>
                      </div>
                    </li>`,
                  )
                  .join("")}</ul>`
              : emptyState("clock", "No activity yet", "Events appear here as you use your account.")
          }
        </div>
        <div class="card p-5">
          <h2 class="text-sm font-semibold text-slate-900">Quick actions</h2>
          <p class="mt-1 text-xs text-slate-500">Everything you need to get running.</p>
          <div class="mt-4 space-y-2">
            <a class="quick-link" href="/dashboard?tab=apps" data-link><span class="stat-icon">${icon("plus", "h-4 w-4")}</span><span class="flex-1">Add an application</span>${icon("arrow", "h-4 w-4")}</a>
            <a class="quick-link" href="/dashboard?tab=keys" data-link><span class="stat-icon">${icon("key", "h-4 w-4")}</span><span class="flex-1">Generate a unique key</span>${icon("arrow", "h-4 w-4")}</a>
            <a class="quick-link" href="/settings" data-link><span class="stat-icon">${icon("lock", "h-4 w-4")}</span><span class="flex-1">Change password</span>${icon("arrow", "h-4 w-4")}</a>
          </div>
        </div>
      </div>
    </div>`;
  } catch (error) {
    if (document.body.contains(target)) target.innerHTML = errorPanel(error.message);
  }
}

function activityLabel(action) {
  const labels = {
    register: "Account created",
    login: "Signed in",
    "login.failed": "Failed sign-in attempt",
    logout: "Signed out",
    "app.create": "Application added",
    "app.update": "Application updated",
    "app.delete": "Application deleted",
    "key.create": "Unique key generated",
    "key.revoke": "Unique key revoked",
    "password.change": "Password changed",
    "professor.setup": "Professor console created",
    "professor.bootstrap": "Default professor console created",
  };
  return labels[action] || String(action || "Account event").replace(/[._]/g, " ");
}

function activityIcon(action) {
  if (String(action).startsWith("app.")) return "package";
  if (String(action).startsWith("key.")) return "key";
  if (String(action).includes("login") || action === "logout") return "shield";
  return "clock";
}

function renderApps() {
  layout("apps", "Applications", "Register packages and their library endpoints", `
    <div class="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div class="relative w-full sm:max-w-md">
        <span class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">${icon("search", "h-4 w-4")}</span>
        <input id="app-search" class="input pl-9" placeholder="Search by app name or package" value="${esc(cache.apps.q)}" autocomplete="off" />
      </div>
      <button class="btn-primary shrink-0" data-action="app-add">${icon("plus", "h-4 w-4")} Add application</button>
    </div>
    <div id="apps-area"></div>
  `);

  const search = $("#app-search");
  if (search) {
    search.addEventListener(
      "input",
      debounce(() => {
        cache.apps.q = search.value.trim();
        cache.apps.page = 1;
        loadApps();
      }, 250),
    );
  }
  loadApps();
}

async function loadApps() {
  const target = $("#apps-area");
  if (!target) return;
  target.innerHTML = `<div class="card">${loadingRows(5)}</div>`;
  const query = cache.apps.q;
  const page = cache.apps.page;
  try {
    const data = await api(
      `/api/apps?q=${encodeURIComponent(query)}&page=${page}&limit=10`,
    );
    if (!document.body.contains(target) || query !== cache.apps.q || page !== cache.apps.page) return;
    cache.apps.items = data.items || [];
    cache.apps.total = data.total || 0;
    const items = data.items || [];
    target.innerHTML = `<div class="card overflow-hidden">
      ${
        items.length
          ? `<div class="overflow-x-auto"><table class="data-table">
              <thead><tr><th>Application</th><th>Library</th><th>Endpoint</th><th>Status</th><th>Updated</th><th class="text-right">Actions</th></tr></thead>
              <tbody>${items
                .map(
                  (app) => `<tr>
                    <td>
                      <p class="font-medium text-slate-900">${esc(app.app_name || app.package_name)}</p>
                      <p class="font-mono text-[11px] text-slate-500">${esc(app.package_name)}</p>
                    </td>
                    <td class="font-mono text-xs text-slate-400">${esc(app.lib_name)}</td>
                    <td>
                      <a class="inline-flex max-w-[230px] items-center gap-1 truncate text-xs text-sky-600 hover:text-sky-700" href="${esc(app.url)}" target="_blank" rel="noopener noreferrer">
                        <span class="truncate">${esc(shortUrl(app.url))}</span>${icon("external", "h-3 w-3 shrink-0")}
                      </a>
                    </td>
                    <td>${statusBadge(app.status)}</td>
                    <td class="whitespace-nowrap text-xs text-slate-500">${esc(fmt(app.updated_at))}</td>
                    <td>
                      <div class="flex justify-end gap-1">
                        <button class="icon-btn" data-action="app-view" data-id="${app.id}" title="View details">${icon("eye", "h-4 w-4")}</button>
                        <button class="icon-btn" data-action="app-edit" data-id="${app.id}" title="Edit">${icon("edit", "h-4 w-4")}</button>
                        <button class="icon-btn icon-btn-danger" data-action="app-delete" data-id="${app.id}" title="Delete">${icon("trash", "h-4 w-4")}</button>
                      </div>
                    </td>
                  </tr>`,
                )
                .join("")}</tbody>
            </table></div>`
          : emptyState("package", "No applications yet", "Add your first package to start resolving libraries.")
      }
      ${pager(data.total || 0, data.page || 1, data.limit || 10, "apps-page")}
    </div>`;
  } catch (error) {
    if (document.body.contains(target)) target.innerHTML = errorPanel(error.message);
  }
}

function openAppModal(app = null) {
  const editing = Boolean(app);
  openModal({
    title: editing ? "Edit application" : "Add application",
    body: `<form id="app-form" class="space-y-4">
      <input type="hidden" name="id" value="${app ? app.id : ""}" />
      <label class="block">
        <span class="label">Display name <span class="text-slate-400">(optional)</span></span>
        <input class="input" name="app_name" maxlength="64" value="${esc(app?.app_name || "")}" placeholder="My game" />
      </label>
      <label class="block">
        <span class="label">Package name</span>
        <input class="input font-mono" name="package_name" maxlength="255" value="${esc(app?.package_name || "")}" placeholder="com.example.game" required />
        <span class="hint">Must match the Android package exactly.</span>
      </label>
      <label class="block">
        <span class="label">Library name</span>
        <input class="input font-mono" name="lib_name" maxlength="128" value="${esc(app?.lib_name || "")}" placeholder="libgame.so" required />
      </label>
      <label class="block">
        <span class="label">Download URL</span>
        <input class="input" name="url" type="url" maxlength="2048" value="${esc(app?.url || "")}" placeholder="https://example.com/libgame.so" required />
        <span class="hint">HTTPS is required unless explicitly allowed by the server.</span>
      </label>
      <div class="flex justify-end gap-2 pt-2">
        <button class="btn-ghost" type="button" data-action="close-modal">Cancel</button>
        <button class="btn-primary" type="submit">${editing ? "Save changes" : "Add application"}</button>
      </div>
    </form>`,
  });
}

function openAppDetails(app) {
  openModal({
    title: app.app_name || app.package_name,
    body: `<div class="space-y-4">
      <div class="grid gap-3 sm:grid-cols-2">
        ${detailField("Package", app.package_name, true)}
        ${detailField("Library", app.lib_name, true)}
        ${detailField("Status", app.status)}
        ${detailField("Updated", fmt(app.updated_at))}
      </div>
      <div>
        <p class="label">Endpoint</p>
        <a class="break-all text-sm text-sky-600 hover:text-sky-700" href="${esc(app.url)}" target="_blank" rel="noopener noreferrer">${esc(app.url)}</a>
      </div>
    </div>`,
    footer: `<button class="btn-ghost" data-action="close-modal">Close</button>`,
  });
}

function detailField(label, value, mono = false) {
  return `<div class="rounded-xl border border-slate-200/80 bg-white/70 p-3">
    <p class="text-[11px] uppercase tracking-wider text-slate-500">${esc(label)}</p>
    <p class="mt-1 break-all text-sm ${mono ? "font-mono" : ""} text-slate-700">${esc(value)}</p>
  </div>`;
}

function renderKeys() {
  layout("keys", "Unique keys", "Generate and rotate access keys for the resolve API", `<div id="keys-area">${loadingRows(4)}</div>`);
  loadKeys();
}

async function loadKeys() {
  const target = $("#keys-area");
  if (!target) return;
  try {
    const data = await api("/api/keys");
    if (!document.body.contains(target)) return;
    const max = data.max_active_keys || state.maxActiveKeys || 2;
    state.maxActiveKeys = max;
    const active = data.active_count || 0;
    const full = active >= max;
    const items = data.items || [];
    target.innerHTML = `<div class="grid gap-6 xl:grid-cols-3">
      <div class="card min-w-0 overflow-hidden xl:col-span-2">
        <div class="flex flex-col gap-3 border-b border-slate-200/80 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 class="text-sm font-semibold text-slate-900">Your keys</h2>
            <p class="text-xs text-slate-500">${active} of ${max} active · only the prefix is stored for display</p>
          </div>
          <button class="btn-primary btn-sm w-full sm:w-auto" data-action="keys-generate" ${full ? "disabled" : ""}>${icon("plus", "h-4 w-4")} Generate key</button>
        </div>
        ${
          items.length
            ? `<div class="hidden overflow-x-auto md:block"><table class="data-table">
                <thead><tr><th>Key prefix</th><th>Status</th><th>Created</th><th>Last used</th><th class="text-right">Action</th></tr></thead>
                <tbody>${items
                  .map(
                    (item) => `<tr>
                      <td class="font-mono text-xs text-slate-700">${esc(item.key_prefix)}…</td>
                      <td>${statusBadge(item.status)}</td>
                      <td class="whitespace-nowrap text-xs text-slate-500">${esc(fmt(item.created_at))}</td>
                      <td class="whitespace-nowrap text-xs text-slate-500">${esc(item.last_used_at ? fmt(item.last_used_at) : "Never")}</td>
                      <td>
                        <div class="flex justify-end">
                          ${
                            item.status === "active"
                              ? `<button class="btn-ghost btn-sm text-rose-600" data-action="key-revoke" data-id="${item.id}" data-prefix="${esc(item.key_prefix)}">Revoke</button>`
                              : `<span class="text-xs text-slate-400">${esc(item.revoked_at ? fmt(item.revoked_at) : "—")}</span>`
                          }
                        </div>
                      </td>
                    </tr>`,
                  )
                  .join("")}</tbody>
              </table></div>
              <div class="divide-y divide-slate-100 md:hidden">${items
                .map(
                  (item) => `<div class="key-mobile-item p-4">
                    <div class="flex items-start justify-between gap-3">
                      <div class="min-w-0">
                        <p class="truncate font-mono text-sm font-semibold text-slate-900">${esc(item.key_prefix)}…</p>
                        <div class="mt-2">${statusBadge(item.status)}</div>
                      </div>
                      ${
                        item.status === "active"
                          ? `<button class="btn-ghost btn-sm shrink-0 text-rose-600" data-action="key-revoke" data-id="${item.id}" data-prefix="${esc(item.key_prefix)}">Revoke</button>`
                          : `<span class="shrink-0 text-[11px] text-slate-400">${esc(item.revoked_at ? `Revoked ${fmtShort(item.revoked_at)}` : "Revoked")}</span>`
                      }
                    </div>
                    <dl class="mt-3 grid grid-cols-2 gap-3 text-[11px]">
                      <div>
                        <dt class="text-slate-400">Created</dt>
                        <dd class="mt-0.5 text-slate-600">${esc(fmtShort(item.created_at))}</dd>
                      </div>
                      <div>
                        <dt class="text-slate-400">Last used</dt>
                        <dd class="mt-0.5 text-slate-600">${esc(item.last_used_at ? fmtShort(item.last_used_at) : "Never")}</dd>
                      </div>
                    </dl>
                  </div>`,
                )
                .join("")}</div>`
            : emptyState("key", "No keys yet", "Generate a key to authenticate native resolve requests.")
        }
      </div>
      <div class="space-y-6">
        <div class="card p-5">
          <h2 class="text-sm font-semibold text-slate-900">Key safety</h2>
          <ul class="mt-3 space-y-2 text-xs text-slate-500">
            <li class="flex gap-2">${icon("check", "h-4 w-4 shrink-0 text-emerald-600")} The full key is shown only once.</li>
            <li class="flex gap-2">${icon("check", "h-4 w-4 shrink-0 text-emerald-600")} Maximum ${max} active keys per account.</li>
            <li class="flex gap-2">${icon("check", "h-4 w-4 shrink-0 text-emerald-600")} Revocation takes effect immediately.</li>
            <li class="flex gap-2">${icon("check", "h-4 w-4 shrink-0 text-emerald-600")} Never embed keys in public builds.</li>
          </ul>
        </div>
        <div class="card p-5">
          <h2 class="text-sm font-semibold text-slate-900">Resolve example</h2>
          <pre class="code-block mt-3">POST ${esc(location.origin)}/api/v1/resolve/ARC-…
Content-Type: application/json

{"pkg":"com.example.game"}</pre>
        </div>
      </div>
    </div>`;
  } catch (error) {
    if (document.body.contains(target)) target.innerHTML = errorPanel(error.message);
  }
}

async function generateKey() {
  try {
    const data = await api("/api/keys", { method: "POST" });
    openModal({
      title: "Your new key",
      body: `<div class="space-y-4">
        <div class="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-700">${icon("alert", "mr-1 inline h-4 w-4")} Copy this key now. It cannot be shown again.</div>
        <div class="key-box" id="new-key-box">${esc(data.key.key)}</div>
        <button class="btn-primary w-full" data-action="copy-text" data-copy="${esc(data.key.key)}">${icon("copy", "h-4 w-4")} Copy key</button>
      </div>`,
      footer: `<button class="btn-ghost" data-action="close-modal">Done</button>`,
    });
    loadKeys();
  } catch (error) {
    toast(error.message, "err");
  }
}

function renderSettings() {
  layout("settings", "Settings", "Account details and password security", `<div class="grid gap-6 xl:grid-cols-3">
    <div class="card p-6 xl:col-span-2">
      <h2 class="text-sm font-semibold text-slate-900">Change password</h2>
      <p class="mt-1 text-xs text-slate-500">Updating your password signs out every other session.</p>
      <form id="password-form" class="mt-5 max-w-md space-y-4" novalidate>
        <label class="block">
          <span class="label">Current password</span>
          <input class="input" name="current_password" type="password" autocomplete="current-password" required maxlength="128" />
        </label>
        <label class="block">
          <span class="label">New password</span>
          <input class="input" id="new-password" name="new_password" type="password" autocomplete="new-password" required minlength="8" maxlength="128" />
          <div class="mt-2 flex items-center gap-2">
            <div class="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200/70"><div id="password-bar" class="h-full w-0 rounded-full bg-emerald-500 transition-all"></div></div>
            <span id="password-label" class="w-16 text-right text-[11px] text-slate-500">Strength</span>
          </div>
          <span class="hint">At least 8 characters with a letter and a number.</span>
        </label>
        <label class="block">
          <span class="label">Confirm new password</span>
          <input class="input" name="confirm_password" type="password" autocomplete="new-password" required maxlength="128" />
        </label>
        <button class="btn-primary" type="submit">Update password</button>
      </form>
    </div>
    <div class="space-y-6">
      <div class="card p-5">
        <h2 class="text-sm font-semibold text-slate-900">Account</h2>
        <div class="mt-3 space-y-2 text-sm">
          <div class="flex items-center justify-between"><span class="text-slate-500">Username</span><span class="font-medium text-slate-700">${esc(state.user.username)}</span></div>
          <div class="flex items-center justify-between"><span class="text-slate-500">Role</span>${roleBadge(state.user.role)}</div>
          <div class="flex items-center justify-between"><span class="text-slate-500">Created</span><span class="text-slate-400">${esc(fmtShort(state.user.created_at))}</span></div>
        </div>
      </div>
      <div class="card p-5">
        <h2 class="text-sm font-semibold text-slate-900">Session</h2>
        <p class="mt-1 text-xs text-slate-500">Sign out of this browser. Other sessions remain active.</p>
        <button class="btn-ghost mt-4 w-full text-rose-600" data-action="logout">${icon("logout", "h-4 w-4")} Sign out</button>
      </div>
    </div>
  </div>`);

  const input = $("#new-password");
  if (input) {
    input.addEventListener("input", () => updatePasswordMeter(input.value));
    updatePasswordMeter(input.value);
  }
}

function updatePasswordMeter(value) {
  const bar = $("#password-bar");
  const label = $("#password-label");
  if (!bar || !label) return;
  let score = 0;
  if (value.length >= 8) score += 1;
  if (value.length >= 12) score += 1;
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score += 1;
  if (/\d/.test(value)) score += 1;
  if (/[^A-Za-z0-9]/.test(value)) score += 1;
  const levels = ["Too short", "Weak", "Fair", "Good", "Strong", "Excellent"];
  const tones = ["bg-rose-500", "bg-rose-500", "bg-amber-500", "bg-amber-500", "bg-emerald-500", "bg-emerald-500"];
  const width = value ? Math.min(100, Math.max(8, score * 20)) : 0;
  bar.style.width = `${width}%`;
  bar.className = `h-full rounded-full transition-all ${tones[Math.min(score, tones.length - 1)]}`;
  label.textContent = value ? levels[Math.min(score, levels.length - 1)] : "Strength";
}

function renderProfessorUsers() {
  layout("p-users", "User accounts", "Inspect accounts, referral usage and key status", `
    <div class="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div class="relative w-full sm:max-w-md">
        <span class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">${icon("search", "h-4 w-4")}</span>
        <input id="user-search" class="input pl-9" placeholder="Search by username" value="${esc(cache.users.q)}" autocomplete="off" />
      </div>
      <span class="text-xs text-slate-500">${cache.users.total} accounts</span>
    </div>
    <div id="users-area"></div>
  `);

  const search = $("#user-search");
  if (search) {
    search.addEventListener(
      "input",
      debounce(() => {
        cache.users.q = search.value.trim();
        cache.users.page = 1;
        loadUsers();
      }, 250),
    );
  }
  loadUsers();
}

async function loadUsers() {
  const target = $("#users-area");
  if (!target) return;
  target.innerHTML = `<div class="card">${loadingRows(6)}</div>`;
  const query = cache.users.q;
  const page = cache.users.page;
  try {
    const data = await api(
      `/api/professor/users?q=${encodeURIComponent(query)}&page=${page}&limit=20`,
    );
    if (!document.body.contains(target) || query !== cache.users.q || page !== cache.users.page) return;
    cache.users.items = data.items || [];
    cache.users.total = data.total || 0;
    const items = data.items || [];
    target.innerHTML = `<div class="card overflow-hidden">
      ${
        items.length
          ? `<div class="overflow-x-auto"><table class="data-table">
              <thead><tr><th>Account</th><th>Status</th><th>Apps</th><th>Keys</th><th>Referral</th><th>Joined</th><th class="text-right">Actions</th></tr></thead>
              <tbody>${items
                .map(
                  (user) => `<tr>
                    <td>
                      <p class="font-medium text-slate-900">${esc(user.username)}</p>
                      <p class="text-[11px] text-slate-500">${esc(user.role)}</p>
                    </td>
                    <td>${statusBadge(user.status)}</td>
                    <td class="text-slate-400">${user.app_count}</td>
                    <td><span class="text-emerald-700">${user.active_keys}</span><span class="text-slate-400"> / </span><span class="text-slate-500">${user.revoked_keys}</span></td>
                    <td class="font-mono text-[11px] text-slate-500">${esc(user.referral_code || "—")}</td>
                    <td class="whitespace-nowrap text-xs text-slate-500">${esc(fmtShort(user.created_at))}</td>
                    <td>
                      <div class="flex justify-end gap-1">
                        <button class="icon-btn" data-action="user-detail" data-id="${user.id}" title="View account">${icon("eye", "h-4 w-4")}</button>
                        ${
                          user.role === "professor"
                            ? ""
                            : user.status === "active"
                              ? `<button class="icon-btn" data-action="user-suspend" data-id="${user.id}" data-username="${esc(user.username)}" title="Suspend account">${icon("shield", "h-4 w-4")}</button>`
                              : `<button class="icon-btn" data-action="user-reactivate" data-id="${user.id}" data-username="${esc(user.username)}" title="Reactivate account">${icon("refresh", "h-4 w-4")}</button>`
                        }
                        ${
                          user.role === "professor" || !user.active_keys
                            ? ""
                            : `<button class="icon-btn icon-btn-danger" data-action="user-revoke-keys" data-id="${user.id}" data-username="${esc(user.username)}" title="Revoke active keys">${icon("key", "h-4 w-4")}</button>`
                        }
                      </div>
                    </td>
                  </tr>`,
                )
                .join("")}</tbody>
            </table></div>`
          : emptyState("users", "No accounts found", "Try a different username search.")
      }
      ${pager(data.total || 0, data.page || 1, data.limit || 20, "users-page")}
    </div>`;
  } catch (error) {
    if (document.body.contains(target)) target.innerHTML = errorPanel(error.message);
  }
}

async function openUserDetails(id) {
  openModal({
    title: "Account details",
    wide: true,
    body: `<div id="user-detail-body">${loadingRows(4)}</div>`,
  });
  try {
    const [detail, audit] = await Promise.all([
      api(`/api/professor/users/${id}`),
      api(`/api/professor/users/${id}/audit?limit=10`),
    ]);
    const body = $("#user-detail-body");
    if (!body) return;
    const user = detail.user;
    const apps = detail.apps || [];
    const keys = detail.keys || [];
    const events = audit.items || [];
    body.innerHTML = `<div class="space-y-5">
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        ${detailField("Username", user.username)}
        ${detailField("Status", user.status)}
        ${detailField("Role", user.role)}
        ${detailField("Joined", fmtShort(user.created_at))}
        ${detailField("Referral", user.referral_code || "—", true)}
        ${detailField("Applications", String(user.app_count))}
        ${detailField("Active keys", String(user.active_keys))}
        ${detailField("Revoked keys", String(user.revoked_keys))}
      </div>
      <div>
        <h3 class="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Applications</h3>
        ${
          apps.length
            ? `<div class="divide-y divide-slate-200/70 rounded-xl border border-slate-200/80">${apps
                .map(
                  (app) => `<div class="flex flex-wrap items-center gap-2 px-3 py-2">
                    <span class="flex-1 text-sm text-slate-700">${esc(app.app_name || app.package_name)}</span>
                    <span class="font-mono text-[11px] text-slate-500">${esc(app.package_name)}</span>
                    ${statusBadge(app.status)}
                  </div>`,
                )
                .join("")}</div>`
            : `<p class="text-xs text-slate-500">No applications registered.</p>`
        }
      </div>
      <div>
        <h3 class="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Keys</h3>
        ${
          keys.length
            ? `<div class="divide-y divide-slate-200/70 rounded-xl border border-slate-200/80">${keys
                .map(
                  (item) => `<div class="flex flex-wrap items-center gap-2 px-3 py-2">
                    <span class="flex-1 font-mono text-xs text-slate-400">${esc(item.key_prefix)}…</span>
                    <span class="text-[11px] text-slate-500">${esc(item.last_used_at ? `Used ${fmt(item.last_used_at)}` : "Never used")}</span>
                    ${statusBadge(item.status)}
                  </div>`,
                )
                .join("")}</div>`
            : `<p class="text-xs text-slate-500">No keys generated.</p>`
        }
      </div>
      <div>
        <h3 class="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Recent activity</h3>
        ${
          events.length
            ? `<div class="divide-y divide-slate-200/70 rounded-xl border border-slate-200/80">${events
                .map(
                  (event) => `<div class="flex items-center gap-3 px-3 py-2">
                    <span class="flex-1 text-xs text-slate-400">${esc(activityLabel(event.action))}</span>
                    <span class="text-[11px] text-slate-500">${esc(fmt(event.created_at))}</span>
                  </div>`,
                )
                .join("")}</div>`
            : `<p class="text-xs text-slate-500">No recorded activity.</p>`
        }
      </div>
    </div>`;
  } catch (error) {
    const body = $("#user-detail-body");
    if (body) body.innerHTML = errorPanel(error.message);
  }
}

function renderReferrals() {
  layout("p-referrals", "Referral codes", "Control who can register and how many accounts they create", `
    <div class="grid gap-6 xl:grid-cols-3">
      <div class="card overflow-hidden xl:col-span-2">
        <div class="flex flex-col gap-3 border-b border-slate-200/80 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 class="text-sm font-semibold text-slate-900">All referral codes</h2>
            <p class="text-xs text-slate-500">Usage is counted when an account is created</p>
          </div>
          <button class="btn-ghost btn-sm hidden" id="clear-default-btn" data-action="referral-clear-default">Clear default</button>
        </div>
        <div id="referrals-area"></div>
      </div>
      <div class="card h-fit p-5">
        <h2 class="text-sm font-semibold text-slate-900">Create referral</h2>
        <p class="mt-1 text-xs text-slate-500">The code is generated automatically.</p>
        <form id="referral-form" class="mt-4 space-y-4" novalidate>
          <label class="block">
            <span class="label">Description <span class="text-slate-400">(optional)</span></span>
            <input class="input" name="description" maxlength="200" placeholder="Batch 2026" />
          </label>
          <label class="block">
            <span class="label">Account limit</span>
            <input class="input" name="account_limit" type="number" min="1" max="100000" value="10" required />
            <span class="hint">Maximum accounts that can register with this code.</span>
          </label>
          <label class="block">
            <span class="label">Expiry <span class="text-slate-400">(optional)</span></span>
            <input class="input" name="expires_at" type="datetime-local" />
          </label>
          <button class="btn-primary w-full" type="submit">${icon("plus", "h-4 w-4")} Create referral</button>
        </form>
      </div>
    </div>
  `);
  loadReferrals();
}

async function loadReferrals() {
  const target = $("#referrals-area");
  if (!target) return;
  target.innerHTML = loadingRows(5);
  const page = cache.referrals.page;
  try {
    const data = await api(`/api/professor/referrals?page=${page}&limit=20`);
    if (!document.body.contains(target) || page !== cache.referrals.page) return;
    cache.referrals.items = data.items || [];
    cache.referrals.total = data.total || 0;
    const items = data.items || [];
    const clearButton = $("#clear-default-btn");
    if (clearButton) {
      clearButton.classList.toggle("hidden", !items.some((item) => item.is_default));
    }
    target.innerHTML = items.length
      ? `${items
          .map((item) => {
            const pct = Math.min(100, Math.round((item.registrations_used / Math.max(1, item.account_limit)) * 100));
            return `<div class="border-b border-slate-200/60 p-4 last:border-0">
              <div class="flex flex-wrap items-start justify-between gap-3">
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-2">
                    <button class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/80 bg-slate-100/80 px-2 py-1 font-mono text-sm font-semibold tracking-wide text-emerald-700 hover:border-emerald-300" data-action="copy-text" data-copy="${esc(item.code)}" title="Copy code">
                      ${esc(item.code)}${icon("copy", "h-3.5 w-3.5")}
                    </button>
                    ${statusBadge(item.status)}
                    ${item.is_default ? `<span class="badge badge-sky">default</span>` : ""}
                    ${item.is_expired ? `<span class="badge badge-amber">expired</span>` : ""}
                  </div>
                  <p class="mt-1.5 text-xs text-slate-500">${esc(item.description || "No description")}</p>
                </div>
                <div class="text-right">
                  <p class="text-sm font-semibold text-slate-700">${item.registrations_used} / ${item.account_limit}</p>
                  <p class="text-[11px] text-slate-500">${item.remaining} remaining</p>
                </div>
              </div>
              <div class="mt-3 flex flex-wrap items-center gap-3">
                <div class="h-1.5 w-32 overflow-hidden rounded-full bg-slate-200/70"><div class="h-full rounded-full ${pct >= 100 ? "bg-rose-500" : "bg-emerald-500"}" style="width:${Math.max(3, pct)}%"></div></div>
                <span class="text-[11px] text-slate-500">${item.expires_at ? `Expires ${fmtShort(item.expires_at)}` : "No expiry"}</span>
                <span class="text-[11px] text-slate-400">Created ${fmtShort(item.created_at)}</span>
              </div>
              <div class="mt-3 flex flex-wrap gap-1.5">
                ${
                  item.usable && !item.is_default
                    ? `<button class="btn-ghost btn-sm" data-action="referral-default" data-id="${item.id}">${icon("star", "h-3.5 w-3.5")} Set default</button>`
                    : ""
                }
                ${
                  item.status === "disabled"
                    ? `<button class="btn-ghost btn-sm" data-action="referral-enable" data-id="${item.id}">Enable</button>`
                    : item.status === "active"
                      ? `<button class="btn-ghost btn-sm" data-action="referral-disable" data-id="${item.id}">Disable</button>`
                      : ""
                }
                <button class="btn-ghost btn-sm" data-action="referral-edit" data-id="${item.id}">Edit</button>
                <button class="btn-ghost btn-sm" data-action="referral-users" data-id="${item.id}" data-code="${esc(item.code)}">Accounts</button>
                ${
                  item.status !== "revoked"
                    ? `<button class="btn-ghost btn-sm text-rose-600" data-action="referral-revoke" data-id="${item.id}" data-code="${esc(item.code)}">Revoke</button>`
                    : ""
                }
              </div>
            </div>`;
          })
          .join("")}${pager(data.total || 0, data.page || 1, data.limit || 20, "referrals-page")}`
      : emptyState("ticket", "No referral codes", "Create a code to allow new registrations.");
  } catch (error) {
    if (document.body.contains(target)) target.innerHTML = errorPanel(error.message);
  }
}

function openReferralEdit(referral) {
  openModal({
    title: `Edit ${referral.code}`,
    body: `<form id="referral-edit-form" class="space-y-4">
      <input type="hidden" name="id" value="${referral.id}" />
      <label class="block">
        <span class="label">Description</span>
        <input class="input" name="description" maxlength="200" value="${esc(referral.description || "")}" />
      </label>
      <label class="block">
        <span class="label">Account limit</span>
        <input class="input" name="account_limit" type="number" min="${referral.registrations_used}" max="100000" value="${referral.account_limit}" required />
        <span class="hint">${referral.registrations_used} registrations already used.</span>
      </label>
      <label class="block">
        <span class="label">Expiry</span>
        <input class="input" name="expires_at" type="datetime-local" value="${toLocalInput(referral.expires_at)}" />
      </label>
      <div class="flex justify-end gap-2 pt-2">
        <button class="btn-ghost" type="button" data-action="close-modal">Cancel</button>
        <button class="btn-primary" type="submit">Save changes</button>
      </div>
    </form>`,
  });
}

async function openReferralUsers(id, code) {
  openModal({
    title: `Accounts · ${code}`,
    wide: true,
    body: `<div id="referral-users-body">${loadingRows(4)}</div>`,
  });
  try {
    const data = await api(`/api/professor/referrals/${id}/users?limit=100`);
    const body = $("#referral-users-body");
    if (!body) return;
    const items = data.items || [];
    body.innerHTML = items.length
      ? `<div class="overflow-x-auto rounded-xl border border-slate-200/80"><table class="data-table">
          <thead><tr><th>Username</th><th>Status</th><th>Joined</th></tr></thead>
          <tbody>${items
            .map(
              (user) => `<tr><td class="text-slate-700">${esc(user.username)}</td><td>${statusBadge(user.status)}</td><td class="text-xs text-slate-500">${esc(fmt(user.created_at))}</td></tr>`,
            )
            .join("")}</tbody>
        </table></div>`
      : `<p class="text-sm text-slate-500">No accounts have used this code yet.</p>`;
  } catch (error) {
    const body = $("#referral-users-body");
    if (body) body.innerHTML = errorPanel(error.message);
  }
}

function toLocalInput(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function fromLocalInput(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

let modalResolve = null;

function openModal({ title, body, footer = "", wide = false }) {
  const root = $("#modal-root");
  root.innerHTML = `<div class="modal-backdrop" data-action="close-modal"></div>
    <div class="modal-panel ${wide ? "max-w-4xl" : "max-w-lg"}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="mb-4 flex items-start justify-between gap-4">
        <h2 class="text-lg font-semibold text-slate-900">${esc(title)}</h2>
        <button class="icon-btn" data-action="close-modal" aria-label="Close">${icon("x", "h-4 w-4")}</button>
      </div>
      <div>${body}</div>
      ${footer ? `<div class="mt-6 flex justify-end gap-2">${footer}</div>` : ""}
    </div>`;
  document.body.classList.add("overflow-hidden");
  const first = root.querySelector("input, select, textarea, button");
  if (first) setTimeout(() => first.focus(), 30);
}

function closeModal(result = false) {
  const root = $("#modal-root");
  if (!root) return;
  root.innerHTML = "";
  document.body.classList.remove("overflow-hidden");
  const resolve = modalResolve;
  modalResolve = null;
  if (resolve) resolve(result);
}

function confirmModal({ title, message, confirmText = "Confirm", danger = true }) {
  return new Promise((resolve) => {
    modalResolve = resolve;
    openModal({
      title,
      body: `<p class="text-sm leading-relaxed text-slate-400">${esc(message)}</p>`,
      footer: `<button class="btn-ghost" data-action="confirm-no">Cancel</button>
        <button class="${danger ? "btn-danger" : "btn-primary"}" data-action="confirm-yes">${esc(confirmText)}</button>`,
    });
  });
}

async function doLogout() {
  try {
    await api("/api/auth/logout", { method: "POST" });
  } catch {
    state.csrf = null;
  }
  state.user = null;
  state.csrf = null;
  navigate("/login", { replace: true });
  toast("Signed out.", "ok");
}

async function handleLogin(form) {
  const button = form.querySelector('button[type="submit"]');
  setBusy(button, true);
  try {
    const data = new FormData(form);
    const result = await api("/api/auth/login", {
      method: "POST",
      body: {
        username: String(data.get("username") || "").trim(),
        password: String(data.get("password") || ""),
      },
    });
    state.user = result.user;
    state.csrf = result.csrf_token;
    state.maxActiveKeys = result.max_active_keys || 2;
    toast(`Welcome back, ${result.user.username}.`, "ok");
    navigate(result.user.role === "professor" ? "/professor/users" : "/dashboard", { replace: true });
  } catch (error) {
    toast(error.message, "err");
  } finally {
    setBusy(button, false);
  }
}

async function handleRegister(form) {
  const button = form.querySelector('button[type="submit"]');
  setBusy(button, true);
  try {
    const data = new FormData(form);
    const result = await api("/api/auth/register", {
      method: "POST",
      body: {
        username: String(data.get("username") || "").trim(),
        password: String(data.get("password") || ""),
        referral_code: String(data.get("referral_code") || "").trim().toUpperCase(),
      },
    });
    state.user = result.user;
    state.csrf = result.csrf_token;
    state.maxActiveKeys = result.max_active_keys || 2;
    toast("Account created. Add your first application.", "ok");
    navigate("/dashboard?tab=apps", { replace: true });
  } catch (error) {
    toast(error.message, "err");
  } finally {
    setBusy(button, false);
  }
}

async function handleAppForm(form) {
  const button = form.querySelector('button[type="submit"]');
  const data = new FormData(form);
  const id = String(data.get("id") || "");
  setBusy(button, true);
  try {
    await api(id ? `/api/apps/${id}` : "/api/apps", {
      method: id ? "PUT" : "POST",
      body: {
        app_name: String(data.get("app_name") || "").trim() || null,
        package_name: String(data.get("package_name") || "").trim(),
        lib_name: String(data.get("lib_name") || "").trim(),
        url: String(data.get("url") || "").trim(),
      },
    });
    closeModal();
    toast(id ? "Application updated." : "Application added.", "ok");
    loadApps();
  } catch (error) {
    toast(error.message, "err");
  } finally {
    setBusy(button, false);
  }
}

async function handlePasswordForm(form) {
  const button = form.querySelector('button[type="submit"]');
  const data = new FormData(form);
  const next = String(data.get("new_password") || "");
  if (next !== String(data.get("confirm_password") || "")) {
    toast("New passwords do not match.", "err");
    return;
  }
  setBusy(button, true);
  try {
    await api("/api/me/password", {
      method: "POST",
      body: {
        current_password: String(data.get("current_password") || ""),
        new_password: next,
      },
    });
    form.reset();
    updatePasswordMeter("");
    toast("Password updated. Other sessions were signed out.", "ok");
  } catch (error) {
    toast(error.message, "err");
  } finally {
    setBusy(button, false);
  }
}

async function handleReferralForm(form) {
  const button = form.querySelector('button[type="submit"]');
  const data = new FormData(form);
  setBusy(button, true);
  try {
    const result = await api("/api/professor/referrals", {
      method: "POST",
      body: {
        description: String(data.get("description") || "").trim(),
        account_limit: Number(data.get("account_limit") || 0),
        expires_at: fromLocalInput(String(data.get("expires_at") || "")),
      },
    });
    form.reset();
    form.querySelector('[name="account_limit"]').value = "10";
    toast(`Referral ${result.referral.code} created.`, "ok");
    cache.referrals.page = 1;
    loadReferrals();
  } catch (error) {
    toast(error.message, "err");
  } finally {
    setBusy(button, false);
  }
}

async function handleReferralEditForm(form) {
  const button = form.querySelector('button[type="submit"]');
  const data = new FormData(form);
  const id = String(data.get("id") || "");
  setBusy(button, true);
  try {
    await api(`/api/professor/referrals/${id}`, {
      method: "PATCH",
      body: {
        description: String(data.get("description") || "").trim(),
        account_limit: Number(data.get("account_limit") || 0),
        expires_at: fromLocalInput(String(data.get("expires_at") || "")),
      },
    });
    closeModal();
    toast("Referral updated.", "ok");
    loadReferrals();
  } catch (error) {
    toast(error.message, "err");
  } finally {
    setBusy(button, false);
  }
}

function setBusy(button, busy) {
  if (!button) return;
  if (busy) {
    button.dataset.label = button.innerHTML;
    button.disabled = true;
    button.innerHTML = `<span class="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"></span> Working`;
  } else {
    button.disabled = false;
    if (button.dataset.label) button.innerHTML = button.dataset.label;
    delete button.dataset.label;
  }
}

function runAction(fn) {
  fn().catch((error) => toast(error.message || "Action failed.", "err"));
}

document.addEventListener("click", (event) => {
  const link = event.target.closest("a[data-link]");
  if (link && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
    event.preventDefault();
    navigate(link.getAttribute("href"));
    return;
  }

  const el = event.target.closest("[data-action]");
  if (!el) return;
  const action = el.dataset.action;

  switch (action) {
    case "close-modal":
      closeModal(false);
      break;
    case "confirm-yes":
      closeModal(true);
      break;
    case "confirm-no":
      closeModal(false);
      break;
    case "reload-page":
      renderRoute();
      break;
    case "logout":
      void doLogout();
      break;
    case "copy-text":
      void copyText(el.dataset.copy || "");
      break;
    case "app-add":
      openAppModal();
      break;
    case "app-view": {
      const app = cache.apps.items.find((item) => String(item.id) === el.dataset.id);
      if (app) openAppDetails(app);
      break;
    }
    case "app-edit": {
      const app = cache.apps.items.find((item) => String(item.id) === el.dataset.id);
      if (app) openAppModal(app);
      break;
    }
    case "app-delete": {
      const app = cache.apps.items.find((item) => String(item.id) === el.dataset.id);
      if (!app) break;
      void confirmModal({
        title: "Delete application?",
        message: `Remove ${app.app_name || app.package_name}? Resolve requests for this package will stop working.`,
        confirmText: "Delete",
      }).then(async (confirmed) => {
        if (!confirmed) return;
        try {
          await api(`/api/apps/${app.id}`, { method: "DELETE" });
          toast("Application deleted.", "ok");
          loadApps();
        } catch (error) {
          toast(error.message, "err");
        }
      });
      break;
    }
    case "apps-page":
      cache.apps.page = Number(el.dataset.page) || 1;
      loadApps();
      break;
    case "keys-generate":
      runAction(generateKey);
      break;
    case "key-revoke": {
      const prefix = el.dataset.prefix || "this key";
      void confirmModal({
        title: "Revoke key?",
        message: `Revoke ${prefix}…? Native clients using it will receive an invalid key error immediately.`,
        confirmText: "Revoke key",
      }).then(async (confirmed) => {
        if (!confirmed) return;
        try {
          await api(`/api/keys/${el.dataset.id}/revoke`, { method: "POST" });
          toast("Key revoked.", "ok");
          loadKeys();
        } catch (error) {
          toast(error.message, "err");
        }
      });
      break;
    }
    case "users-page":
      cache.users.page = Number(el.dataset.page) || 1;
      loadUsers();
      break;
    case "user-detail":
      runAction(() => openUserDetails(el.dataset.id));
      break;
    case "user-suspend":
      void confirmModal({
        title: "Suspend account?",
        message: `Suspend ${el.dataset.username}? All of their keys stop resolving until the account is reactivated.`,
        confirmText: "Suspend account",
      }).then(async (confirmed) => {
        if (!confirmed) return;
        try {
          await api(`/api/professor/users/${el.dataset.id}/suspend`, { method: "POST" });
          toast("Account suspended.", "ok");
          loadUsers();
        } catch (error) {
          toast(error.message, "err");
        }
      });
      break;
    case "user-reactivate":
      runAction(async () => {
        await api(`/api/professor/users/${el.dataset.id}/reactivate`, { method: "POST" });
        toast("Account reactivated.", "ok");
        loadUsers();
      });
      break;
    case "user-revoke-keys":
      void confirmModal({
        title: "Revoke all active keys?",
        message: `Revoke every active key for ${el.dataset.username}? This cannot be undone.`,
        confirmText: "Revoke keys",
      }).then(async (confirmed) => {
        if (!confirmed) return;
        try {
          const result = await api(`/api/professor/users/${el.dataset.id}/revoke-keys`, {
            method: "POST",
          });
          toast(`${result.revoked} key(s) revoked.`, "ok");
          loadUsers();
        } catch (error) {
          toast(error.message, "err");
        }
      });
      break;
    case "referrals-page":
      cache.referrals.page = Number(el.dataset.page) || 1;
      loadReferrals();
      break;
    case "referral-edit": {
      const referral = cache.referrals.items.find((item) => String(item.id) === el.dataset.id);
      if (referral) openReferralEdit(referral);
      break;
    }
    case "referral-users":
      runAction(() => openReferralUsers(el.dataset.id, el.dataset.code || ""));
      break;
    case "referral-default":
      runAction(async () => {
        await api(`/api/professor/referrals/${el.dataset.id}/default`, { method: "POST" });
        toast("Default referral updated.", "ok");
        loadReferrals();
      });
      break;
    case "referral-clear-default":
      void confirmModal({
        title: "Clear default referral?",
        message: "New visitors will no longer see a pre-filled referral code on the registration page.",
        confirmText: "Clear default",
        danger: false,
      }).then(async (confirmed) => {
        if (!confirmed) return;
        try {
          await api("/api/professor/referrals/default", { method: "DELETE" });
          toast("Default referral cleared.", "ok");
          loadReferrals();
        } catch (error) {
          toast(error.message, "err");
        }
      });
      break;
    case "referral-enable":
      runAction(async () => {
        await api(`/api/professor/referrals/${el.dataset.id}/enable`, { method: "POST" });
        toast("Referral enabled.", "ok");
        loadReferrals();
      });
      break;
    case "referral-disable":
      runAction(async () => {
        await api(`/api/professor/referrals/${el.dataset.id}/disable`, { method: "POST" });
        toast("Referral disabled.", "ok");
        loadReferrals();
      });
      break;
    case "referral-revoke":
      void confirmModal({
        title: "Revoke referral?",
        message: `Revoke ${el.dataset.code}? It can no longer be used for registration. Existing accounts keep working.`,
        confirmText: "Revoke",
      }).then(async (confirmed) => {
        if (!confirmed) return;
        try {
          await api(`/api/professor/referrals/${el.dataset.id}/revoke`, { method: "POST" });
          toast("Referral revoked.", "ok");
          loadReferrals();
        } catch (error) {
          toast(error.message, "err");
        }
      });
      break;
    default:
      break;
  }
});

document.addEventListener("submit", (event) => {
  const form = event.target;
  if (!form || !form.id) return;
  const handlers = {
    "login-form": handleLogin,
    "register-form": handleRegister,
    "app-form": handleAppForm,
    "password-form": handlePasswordForm,
    "referral-form": handleReferralForm,
    "referral-edit-form": handleReferralEditForm,
  };
  const handler = handlers[form.id];
  if (!handler) return;
  event.preventDefault();
  runAction(() => handler(form));
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if ($("#modal-root")?.innerHTML) closeModal(false);
});

window.addEventListener("popstate", () => renderRoute());

async function boot() {
  state.csrf = readCookie("arc_csrf");
  try {
    const data = await api("/api/auth/me");
    state.user = data.user;
    state.csrf = data.csrf_token || state.csrf;
    state.maxActiveKeys = data.max_active_keys || 2;
  } catch {
    state.user = null;
  }
  state.ready = true;
  await renderRoute();
}

void boot();
