(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const field = (form, name) => form.querySelector(`[name="${name}"]`);
  const fieldValue = (form, name) => String(field(form, name)?.value ?? "").trim();
  const fieldRaw = (form, name) => String(field(form, name)?.value ?? "");

  const ICONS = {
    dashboard: '<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
    apps: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 9h6v6H9z"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M10.8 12.2 20 3m-4 4 3 3"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    users: '<path d="M17 21a5 5 0 0 0-10 0"/><circle cx="12" cy="8" r="4"/><path d="M22 21a4 4 0 0 0-2.5-3.7"/>',
    shield: '<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3z"/><path d="m9 12 2 2 4-4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>',
    trash: '<path d="M4 7h16M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2m-9 0 1 13h8l1-13"/>',
    edit: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z"/><path d="m14 6 4 4"/>',
    logout: '<path d="M10 17l5-5-5-5"/><path d="M15 12H3"/><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    chevron: '<path d="m9 18 6-6-6-6"/>',
    check: '<path d="m5 13 4 4L19 7"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.9-3M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4"/>',
    external: '<path d="M14 3h7v7"/><path d="M21 3 10 14"/><path d="M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    sparkles: '<path d="m12 3 1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8L12 3z"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.5.5l2-2a5 5 0 0 0-7-7l-1.2 1.2"/><path d="M14 11a5 5 0 0 0-7.5-.5l-2 2a5 5 0 0 0 7 7l1.2-1.2"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 11h18"/>',
    activity: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
    ticket: '<path d="M3 9a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4V9z"/><path d="M13 7v10"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    alert: '<path d="M12 3 2 21h20L12 3z"/><path d="M12 9v5M12 18h.01"/>',
    server: '<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7h.01M7 16h.01"/>',
    smartphone: '<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/>',
    lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  };

  function icon(name, size = 18) {
    const body = ICONS[name] || ICONS.sparkles;
    return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  const state = {
    user: null,
    csrf: null,
    config: null,
    route: "dashboard",
    apps: [],
    keys: [],
    admin: { overview: null, users: [], referrals: [], tab: "overview" },
    activeModalClose: null,
    adminWarningDismissed: false,
  };

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[ch]));
  }

  function initials(name) {
    return String(name || "?").slice(0, 2).toUpperCase();
  }

  function fmtDate(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  }

  function toLocalInput(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function relativeTime(iso) {
    if (!iso) return "—";
    const t = new Date(iso).getTime();
    if (!Number.isFinite(t)) return "—";
    const diff = Date.now() - t;
    if (diff < 60_000) return "just now";
    if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
    if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
    if (diff < 604_800_000) return `${Math.floor(diff / 86_400_000)}d ago`;
    return fmtDate(iso);
  }

  function debounce(fn, wait = 250) {
    let timer = 0;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), wait);
    };
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      let ok = false;
      try { ok = document.execCommand("copy"); } catch { ok = false; }
      area.remove();
      return ok;
    }
  }

  function statusBadge(status) {
    const cls = status === "active" ? "success" : status === "suspended" ? "danger" : "muted";
    return `<span class="badge badge-${cls}">${esc(status)}</span>`;
  }

  function roleBadge(role) {
    return `<span class="badge ${role === "professor" ? "badge-accent" : "badge-muted"}">${role === "professor" ? "Professor" : "User"}</span>`;
  }

  const ACTION_LABELS = {
    login: "Signed in",
    "login.failed": "Failed sign-in",
    logout: "Signed out",
    register: "Account created",
    "app.create": "App added",
    "app.update": "App updated",
    "app.delete": "App deleted",
    "key.create": "Key generated",
    "key.copy": "Key copied",
    "key.revoke": "Key revoked",
    "key.delete": "Key deleted",
    "password.change": "Password changed",
    "professor.bootstrap": "Professor created",
    "professor.setup": "Professor set up",
    "user.suspend": "User suspended",
    "user.reactivate": "User reactivated",
    "user.revoke_keys": "User keys revoked",
    "referral.create": "Referral created",
    "referral.update": "Referral updated",
    "referral.enable": "Referral enabled",
    "referral.disable": "Referral disabled",
    "referral.revoke": "Referral revoked",
    "referral.default": "Default referral set",
    "referral.default_clear": "Default referral cleared",
  };

  function actionLabel(action) {
    return ACTION_LABELS[action] || String(action || "Activity").replace(/[._]/g, " ");
  }

  function actionIcon(action) {
    if (String(action).startsWith("app.")) return "apps";
    if (String(action).startsWith("key.")) return "key";
    if (String(action).startsWith("referral.")) return "ticket";
    if (String(action).startsWith("user.")) return "users";
    if (String(action).includes("password")) return "lock";
    if (String(action).includes("login")) return "shield";
    return "activity";
  }

  async function api(path, options = {}) {
    const method = options.method || "GET";
    const headers = new Headers(options.headers || {});
    if (options.body && !headers.has("content-type")) headers.set("content-type", "application/json");
    if (!["GET", "HEAD"].includes(method) && state.csrf) headers.set("x-csrf-token", state.csrf);
    const res = await fetch(path, { ...options, method, headers, credentials: "same-origin" });
    const text = await res.text();
    let data = {};
    try { data = text ? JSON.parse(text) : {}; } catch { data = { message: text }; }
    if (!res.ok) {
      if (res.status === 401 && state.user) {
        state.user = null;
        state.csrf = null;
        renderAuth();
      }
      const err = new Error(data.message || "Request failed");
      err.code = data.error;
      err.status = res.status;
      throw err;
    }
    return data;
  }

  function setButtonBusy(btn, busy) {
    if (!btn) return;
    btn.classList.toggle("loading", busy);
    btn.disabled = busy;
  }

  function showFormError(form, message) {
    const box = form?.querySelector(".form-error") || $("#auth-error");
    if (box) {
      box.textContent = message;
      box.classList.add("show");
      box.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
    }
    toast(message, "error");
  }

  function toast(message, type = "success") {
    const root = $("#toast-root");
    if (!root) return;
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    const glyph = type === "error" ? "alert" : type === "info" ? "info" : "check";
    el.innerHTML = `<span class="tick">${icon(glyph, 14)}</span><span class="msg">${esc(message)}</span><button class="close" aria-label="Dismiss">${icon("x", 12)}</button>`;
    root.appendChild(el);
    const remove = () => {
      if (!el.isConnected) return;
      el.classList.add("removing");
      setTimeout(() => el.remove(), 240);
    };
    el.querySelector(".close").onclick = remove;
    setTimeout(remove, type === "error" ? 6500 : 3800);
  }

  function openModal({ title, subtitle = "", body, footer = "", wide = false, narrow = false, onMount, onClose }) {
    closeModal();
    const root = $("#modal-root");
    const size = wide ? "wide" : narrow ? "narrow" : "";
    root.innerHTML = `
      <div class="modal-root open">
        <div class="modal-backdrop" data-close></div>
        <div class="modal ${size}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
          <div class="modal-head">
            <div><h3>${esc(title)}</h3>${subtitle ? `<p>${esc(subtitle)}</p>` : ""}</div>
            <button class="icon-btn" data-close aria-label="Close">${icon("x", 16)}</button>
          </div>
          <div class="modal-body">${body}</div>
          ${footer ? `<div class="modal-foot">${footer}</div>` : ""}
        </div>
      </div>`;
    document.body.style.overflow = "hidden";
    state.activeModalClose = onClose || null;
    root.querySelectorAll("[data-close]").forEach((el) => {
      el.addEventListener("click", () => closeModal());
    });
    if (onMount) onMount(root.querySelector(".modal"));
  }

  function closeModal() {
    const root = $("#modal-root");
    if (!root) return;
    const had = root.innerHTML.trim().length > 0;
    root.innerHTML = "";
    document.body.style.overflow = "";
    const cb = state.activeModalClose;
    state.activeModalClose = null;
    if (had && cb) cb();
  }

  function confirmDialog({ title, message, confirmText = "Confirm", danger = true, iconName = "alert" }) {
    return new Promise((resolve) => {
      let settled = false;
      const done = (value) => {
        if (settled) return;
        settled = true;
        closeModal();
        resolve(value);
      };
      openModal({
        title,
        narrow: true,
        body: `<div class="confirm-icon">${icon(iconName, 20)}</div><div class="confirm-message">${message}</div>`,
        footer: `<button class="btn" data-confirm-cancel>Cancel</button><button class="btn ${danger ? "btn-danger" : "btn-primary"}" data-confirm-ok>${esc(confirmText)}</button>`,
        onMount(modal) {
          modal.querySelector("[data-confirm-cancel]").onclick = () => done(false);
          modal.querySelector("[data-confirm-ok]").onclick = () => done(true);
        },
        onClose() { if (!settled) { settled = true; resolve(false); } },
      });
    });
  }

  function skeletonFor(route) {
    if (route === "dashboard") {
      return `<div class="page"><div class="sk-line skeleton" style="width:180px;height:18px"></div><div class="sk-line skeleton" style="width:320px;height:38px;margin-top:12px"></div><div class="stats-grid" style="margin-top:24px">${'<div class="sk-stat skeleton"></div>'.repeat(4)}</div><div class="split" style="margin-top:16px"><div class="sk-card skeleton"></div><div class="sk-card skeleton"></div></div></div>`;
    }
    return `<div class="page"><div class="sk-line skeleton" style="width:160px;height:16px"></div><div class="sk-line skeleton" style="width:280px;height:36px;margin-top:12px"></div><div class="app-grid" style="margin-top:24px">${'<div class="sk-card skeleton"></div>'.repeat(3)}</div></div>`;
  }

  function renderError(view, err) {
    const message = err?.message || "Something went wrong.";
    view.innerHTML = `<div class="page"><div class="empty"><div class="empty-icon">${icon("alert", 24)}</div><h3>Could not load this page</h3><p>${esc(message)}</p><button class="btn btn-primary" onclick="location.reload()">${icon("refresh", 15)} Retry</button></div></div>`;
  }

  /* ------------------------------------------------------------------ */
  /* Auth                                                               */
  /* ------------------------------------------------------------------ */

  function renderAuth(mode = "login") {
    state.user = null;
    state.csrf = null;
    document.title = "CrackLib · Sign in";
    const referral = state.config?.default_referral_code || "";
    const isLogin = mode === "login";
    $("#app").innerHTML = `
      <div class="auth-shell">
        <section class="auth-brand">
          <div class="brand-row">
            <div class="logo-mark">CL</div>
            <div><div class="brand-name">CrackLib</div><div class="brand-tag">Native library cloud</div></div>
          </div>
          <div class="auth-copy">
            <div class="auth-kicker"><i></i> Premium control panel</div>
            <h1 class="auth-title">Your apps.<br><span>Your libraries.</span><br>One panel.</h1>
            <p class="auth-sub">Register a package, point it at a native library and issue a key. CrackLib resolves the right config for every request — instantly.</p>
            <div class="auth-points">
              <div class="auth-point"><span class="tick">${icon("check", 13)}</span><span>Per-app library mapping with package-level control.</span></div>
              <div class="auth-point"><span class="tick">${icon("check", 13)}</span><span>Two active keys per account, copyable at any time.</span></div>
              <div class="auth-point"><span class="tick">${icon("check", 13)}</span><span>Professor tools for users, referrals and audit history.</span></div>
            </div>
          </div>
          <div class="auth-foot">CrackLib · Built for speed, privacy and clean mobile workflows.</div>
        </section>
        <section class="auth-panel">
          <div class="auth-card">
            <h2>${isLogin ? "Welcome back" : "Create your account"}</h2>
            <p class="sub">${isLogin ? "Sign in to manage your apps and keys." : "Use the referral code from your professor."}</p>
            <div class="auth-tabs">
              <button class="auth-tab ${isLogin ? "active" : ""}" data-auth-tab="login">Sign in</button>
              <button class="auth-tab ${!isLogin ? "active" : ""}" data-auth-tab="register">Register</button>
            </div>
            <form class="auth-form" id="auth-form" novalidate>
              <div class="field">
                <label for="auth-username">Username</label>
                <input class="input" id="auth-username" name="username" autocomplete="username" placeholder="your_username" maxlength="24" required>
              </div>
              <div class="field">
                <label for="auth-password">Password</label>
                <input class="input" id="auth-password" name="password" type="password" autocomplete="${isLogin ? "current-password" : "new-password"}" placeholder="At least 8 characters" maxlength="128" required>
              </div>
              ${isLogin ? "" : `
                <div class="field">
                  <label for="auth-referral">Referral code</label>
                  <input class="input" id="auth-referral" name="referral_code" placeholder="ARC-XXXXXX" value="${esc(referral)}" autocomplete="off" maxlength="64" required>
                  <div class="hint">${state.config?.default_referral_valid ? `Default code <b>${esc(referral)}</b> is active and prefilled.` : "Ask your professor for a valid referral code."}</div>
                </div>`}
              <div class="form-error" id="auth-error"></div>
              <button class="btn btn-primary btn-block" type="submit" id="auth-submit">${isLogin ? "Sign in" : "Create account"} ${icon("chevron", 15)}</button>
            </form>
            <div class="auth-note">${isLogin ? `First run? The bootstrap account is <b>admin</b> / <b>admin123</b>. Change the password immediately.` : `Registration is limited by referral capacity. Never share your password.`}</div>
          </div>
        </section>
      </div>`;
    $$("[data-auth-tab]").forEach((btn) => {
      btn.addEventListener("click", () => renderAuth(btn.dataset.authTab));
    });
    const form = $("#auth-form");
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const submit = $("#auth-submit");
      const errorBox = $("#auth-error");
      errorBox.classList.remove("show");
      const payload = {
        username: fieldValue(form, "username"),
        password: fieldRaw(form, "password"),
      };
      if (!payload.username || !payload.password) {
        showFormError(form, "Enter your username and password.");
        return;
      }
      if (!isLogin) {
        payload.referral_code = fieldValue(form, "referral_code").toUpperCase();
        if (!payload.referral_code) {
          showFormError(form, "A referral code is required.");
          return;
        }
      }
      setButtonBusy(submit, true);
      try {
        const data = await api(`/api/auth/${isLogin ? "login" : "register"}`, {
          method: "POST",
          body: JSON.stringify(payload),
        });
        state.user = data.user;
        state.csrf = data.csrf_token;
        api("/api/public/config").then((cfg) => { state.config = cfg; }).catch(() => {});
        location.hash = "#/dashboard";
        renderShell();
        routeFromHash();
        toast(isLogin ? `Welcome back, ${data.user.username}.` : "Account created. You are signed in.");
      } catch (err) {
        showFormError(form, err.message);
        field(form, "password")?.focus?.();
      } finally {
        setButtonBusy(submit, false);
      }
    });
    setTimeout(() => $("#auth-username")?.focus?.(), 30);
  }

  /* ------------------------------------------------------------------ */
  /* Shell                                                              */
  /* ------------------------------------------------------------------ */

  function navItems() {
    const items = [
      ["dashboard", "Dashboard", "dashboard"],
      ["apps", "Apps", "apps"],
      ["keys", "Keys", "key"],
      ["profile", "Profile", "user"],
    ];
    if (state.user?.role === "professor") items.push(["admin", "Admin", "shield"]);
    return items;
  }

  function renderShell() {
    const user = state.user;
    if (!user) return renderAuth();
    const items = navItems();
    const mainItems = items.filter(([route]) => route !== "admin");
    const navHtml = mainItems.map(([route, label, iconName]) => `
      <button class="nav-item ${state.route === route ? "active" : ""}" data-nav="${route}">
        ${icon(iconName, 18)}<span>${label}</span>
      </button>`).join("");
    const mobileItems = [
      ["dashboard", "Home", "dashboard"],
      ["apps", "Apps", "apps"],
      ["keys", "Keys", "key"],
      ["profile", "Profile", "user"],
    ];
    if (user.role === "professor") mobileItems.push(["admin", "Admin", "shield"]);
    else mobileItems.push(["logout", "Sign out", "logout"]);
    const bottomHtml = mobileItems.map(([route, label, iconName]) => `
      <button class="${state.route === route ? "active" : ""}" data-mobile="${route}">
        ${icon(iconName, 19)}<span>${label}</span>
      </button>`).join("");
    $("#app").innerHTML = `
      <div class="app-shell">
        <aside class="sidebar" id="sidebar">
          <div class="sidebar-brand">
            <div class="logo-mark">CL</div>
            <div><div class="brand-name">CrackLib</div><div class="brand-tag">Control panel</div></div>
          </div>
          <div class="nav">
            <div class="nav-label">Workspace</div>
            ${navHtml}
            ${user.role === "professor" ? `<div class="nav-label">Management</div>${items.filter(([r]) => r === "admin").map(([r, l, i]) => `<button class="nav-item ${state.route === r ? "active" : ""}" data-nav="${r}">${icon(i, 18)}<span>${l}</span></button>`).join("")}` : ""}
          </div>
          <div class="sidebar-spacer"></div>
          <div class="sidebar-card">
            <h4>Need a new key?</h4>
            <p>Each account can keep two active keys. Old keys can be copied or deleted anytime.</p>
            <button class="btn btn-sm btn-primary" data-quick-key>${icon("plus", 14)} Generate key</button>
          </div>
          <div class="user-card">
            <div class="avatar">${esc(initials(user.username))}</div>
            <div class="meta"><div class="name">${esc(user.username)}</div><div class="role">${user.role === "professor" ? "Professor" : "Member"}</div></div>
            <button class="icon-btn" data-logout title="Sign out" aria-label="Sign out">${icon("logout", 16)}</button>
          </div>
        </aside>
        <div class="main">
          <header class="topbar">
            <button class="icon-btn mobile-menu" id="menu-btn" aria-label="Open menu">${icon("menu", 19)}</button>
            <div><div class="topbar-title" id="topbar-title">Dashboard</div><div class="topbar-crumb" id="topbar-crumb">Workspace / Overview</div></div>
            <div class="topbar-spacer"></div>
            <div class="topbar-actions">
              <button class="icon-btn" data-refresh title="Refresh" aria-label="Refresh">${icon("refresh", 17)}</button>
              <div class="avatar sm" title="${esc(user.username)}">${esc(initials(user.username))}</div>
            </div>
          </header>
          <main class="content" id="view"></main>
        </div>
      </div>
      <nav class="bottom-nav">${bottomHtml}</nav>`;
    $$("[data-nav]").forEach((btn) => {
      btn.addEventListener("click", () => {
        $("#sidebar")?.classList.remove("open");
        location.hash = `#/${btn.dataset.nav}`;
      });
    });
    $$("[data-mobile]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.dataset.mobile === "logout") return doLogout();
        location.hash = `#/${btn.dataset.mobile}`;
      });
    });
    $("[data-logout]")?.addEventListener("click", doLogout);
    $("[data-refresh]")?.addEventListener("click", () => {
      routeFromHash();
      toast("Refreshed.", "info");
    });
    $("[data-quick-key]")?.addEventListener("click", () => generateKey());
    $("#menu-btn")?.addEventListener("click", () => $("#sidebar")?.classList.toggle("open"));
    updateTopbar();
  }

  async function doLogout() {
    const ok = await confirmDialog({
      title: "Sign out?",
      message: "You will need your username and password to sign back in.",
      confirmText: "Sign out",
      danger: false,
      iconName: "logout",
    });
    if (!ok) return;
    try { await api("/api/auth/logout", { method: "POST" }); } catch { /* ignore */ }
    state.user = null;
    state.csrf = null;
    state.apps = [];
    state.keys = [];
    renderAuth();
    toast("Signed out.", "info");
  }

  function updateTopbar() {
    const route = state.route;
    const titles = {
      dashboard: ["Dashboard", "Workspace / Overview"],
      apps: ["Apps", "Workspace / Apps"],
      keys: ["Keys", "Workspace / Keys"],
      profile: ["Profile", "Account / Profile"],
      admin: ["Admin", "Management / Overview"],
    };
    const [title, crumb] = titles[route] || titles.dashboard;
    const t = $("#topbar-title");
    const c = $("#topbar-crumb");
    if (t) t.textContent = title;
    if (c) c.textContent = crumb;
    $$(".nav-item[data-nav]").forEach((el) => el.classList.toggle("active", el.dataset.nav === route));
    $$(".bottom-nav [data-mobile]").forEach((el) => el.classList.toggle("active", el.dataset.mobile === route));
    document.title = `${title} · CrackLib`;
  }

  const ROUTES = {
    dashboard: { title: "Dashboard", render: renderDashboard },
    apps: { title: "Apps", render: renderApps },
    keys: { title: "Keys", render: renderKeys },
    profile: { title: "Profile", render: renderProfile },
    admin: { title: "Admin", render: renderAdmin, admin: true },
  };

  function currentRoute() {
    const hash = location.hash.replace(/^#\/?/, "").split("?")[0];
    return ROUTES[hash] ? hash : "dashboard";
  }

  function routeFromHash() {
    if (!state.user) return;
    let route = currentRoute();
    if (ROUTES[route].admin && state.user.role !== "professor") route = "dashboard";
    state.route = route;
    updateTopbar();
    const view = $("#view");
    if (!view) return;
    view.innerHTML = skeletonFor(route);
    ROUTES[route].render(view).catch((err) => renderError(view, err));
  }

  window.addEventListener("hashchange", routeFromHash);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && $("#modal-root")?.children.length) closeModal();
  });

  document.addEventListener("click", (event) => {
    const target = event.target?.closest?.("[data-dismiss-warning]");
    if (!target) return;
    state.adminWarningDismissed = true;
    target.closest(".banner")?.remove();
  });

  /* ------------------------------------------------------------------ */
  /* Dashboard                                                          */
  /* ------------------------------------------------------------------ */

  function bannerAdmin() {
    if (state.adminWarningDismissed) return "";
    if (state.user?.role !== "professor" || !state.config?.default_admin_warning) return "";
    return `<div class="banner" style="margin-bottom:16px">${icon("alert", 18)}<div><b>Default admin account is in use.</b> Make sure you changed the password before sharing keys.</div><button class="btn btn-sm" data-nav="profile">Change password</button><button class="icon-btn" data-dismiss-warning aria-label="Dismiss">${icon("x", 16)}</button></div>`;
  }

  async function renderDashboard(view) {
    const data = await api("/api/me/overview");
    const s = data.stats;
    const apps = data.recent_apps || [];
    const activity = data.activity || [];
    const keyPct = Math.min(100, Math.round((s.active_keys / Math.max(1, s.max_active_keys)) * 100));
    view.innerHTML = `
      <div class="page">
        <div class="page-head">
          <div>
            <div class="page-eyebrow">Overview</div>
            <h1 class="page-title">Hey, ${esc(state.user.username)}</h1>
            <p class="page-sub">Your apps, keys and account at a glance. Everything resolves from a single clean panel.</p>
          </div>
          <div class="page-actions">
            <button class="btn" data-action="new-app">${icon("plus", 15)} Add app</button>
            <button class="btn btn-primary" data-action="new-key">${icon("key", 15)} Generate key</button>
          </div>
        </div>
        ${bannerAdmin()}
        <div class="stats-grid">
          <div class="stat-card"><div class="stat-icon">${icon("apps", 18)}</div><div class="stat-value">${s.apps}</div><div class="stat-label">Registered apps</div><div class="stat-foot">Package-level library mappings</div></div>
          <div class="stat-card"><div class="stat-icon cyan">${icon("key", 18)}</div><div class="stat-value">${s.active_keys}<span class="muted-2" style="font-size:15px;font-weight:600"> / ${s.max_active_keys}</span></div><div class="stat-label">Active keys</div><div class="stat-foot">${s.active_keys >= s.max_active_keys ? "Limit reached" : `${s.max_active_keys - s.active_keys} slot${s.max_active_keys - s.active_keys === 1 ? "" : "s"} free`}</div></div>
          <div class="stat-card"><div class="stat-icon green">${icon("shield", 18)}</div><div class="stat-value" style="font-size:22px">Active</div><div class="stat-label">Account status</div><div class="stat-foot">Member since ${esc(fmtDate(s.member_since))}</div></div>
          <div class="stat-card"><div class="stat-icon pink">${icon("activity", 18)}</div><div class="stat-value">${activity.length}</div><div class="stat-label">Recent events</div><div class="stat-foot">Latest activity in your account</div></div>
        </div>
        <div class="split" style="margin-top:16px">
          <div class="stack">
            <div class="card">
              <div class="card-head"><h3>Recent apps</h3><button class="btn btn-sm btn-ghost" data-nav="apps">View all ${icon("chevron", 13)}</button></div>
              <div class="card-body">
                ${apps.length ? `<div class="stack" style="gap:0">${apps.map((app) => `
                  <div class="row" style="padding:11px 0;border-bottom:1px solid var(--line)">
                    <div class="app-icon" style="width:36px;height:36px;border-radius:10px">${icon("apps", 16)}</div>
                    <div class="grow"><div class="app-title" style="font-size:13px">${esc(app.app_name || app.package_name)}</div><div class="app-pkg" style="font-size:10.5px">${esc(app.package_name)}</div></div>
                    ${statusBadge(app.status)}
                  </div>`).join("")}</div>` : `<div class="empty" style="padding:28px 10px"><div class="empty-icon">${icon("apps", 22)}</div><h3>No apps yet</h3><p>Register your first package to start resolving libraries.</p><button class="btn btn-primary btn-sm" data-action="new-app">${icon("plus", 14)} Add app</button></div>`}
              </div>
            </div>
            <div class="card">
              <div class="card-head"><h3>Activity</h3><span class="muted tiny">Last ${activity.length} events</span></div>
              <div class="card-body">
                ${activity.length ? `<div class="activity">${activity.map((item) => `
                  <div class="activity-item">
                    <div class="activity-icon">${icon(actionIcon(item.action), 14)}</div>
                    <div class="activity-body"><div class="activity-text"><b>${esc(actionLabel(item.action))}</b>${item.target_type ? ` · ${esc(item.target_type)}` : ""}${item.target_id ? ` #${esc(item.target_id)}` : ""}</div><div class="activity-time">${esc(relativeTime(item.created_at))}</div></div>
                  </div>`).join("")}</div>` : `<div class="empty" style="padding:28px 10px"><div class="empty-icon">${icon("activity", 22)}</div><h3>No activity yet</h3><p>Actions you take will appear here.</p></div>`}
              </div>
            </div>
          </div>
          <div class="stack">
            <div class="card">
              <div class="card-head"><h3>Quick actions</h3></div>
              <div class="card-body">
                <div class="quick-grid">
                  <button class="quick-card" data-action="new-app"><span class="qi">${icon("plus", 15)}</span><strong>Add an app</strong><span>Map a package to a .so URL.</span></button>
                  <button class="quick-card" data-action="new-key"><span class="qi">${icon("key", 15)}</span><strong>Generate key</strong><span>Create a new access key.</span></button>
                  <button class="quick-card" data-nav="apps"><span class="qi">${icon("apps", 15)}</span><strong>Browse apps</strong><span>Search and edit mappings.</span></button>
                  <button class="quick-card" data-nav="keys"><span class="qi">${icon("copy", 15)}</span><strong>Copy a key</strong><span>Reveal an existing key.</span></button>
                </div>
              </div>
            </div>
            <div class="card">
              <div class="card-head"><h3>Key usage</h3><span class="badge badge-accent">${s.active_keys}/${s.max_active_keys}</span></div>
              <div class="card-body">
                <div class="progress"><span style="width:${keyPct}%"></span></div>
                <p class="muted" style="margin-top:12px;font-size:12px;line-height:1.6">${s.active_keys >= s.max_active_keys ? "You have reached the active key limit. Revoke or delete a key before generating another." : "Keys are tied to your account and resolve against your registered packages."}</p>
                <button class="btn btn-sm" style="margin-top:14px" data-nav="keys">Manage keys ${icon("chevron", 13)}</button>
              </div>
            </div>
            <div class="card">
              <div class="card-head"><h3>Account</h3></div>
              <div class="card-body">
                <div class="detail-list">
                  <div class="detail-row"><span class="k">Username</span><span class="v">${esc(state.user.username)}</span></div>
                  <div class="detail-row"><span class="k">Role</span><span class="v">${roleBadge(state.user.role)}</span></div>
                  <div class="detail-row"><span class="k">Joined</span><span class="v">${esc(fmtDate(state.user.created_at))}</span></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>`;
    bindCommonActions(view);
    $$("[data-nav]", view).forEach((btn) => btn.addEventListener("click", () => { location.hash = `#/${btn.dataset.nav}`; }));
  }

  function bindCommonActions(view) {
    $$("[data-action='new-app']", view).forEach((btn) => btn.addEventListener("click", () => openAppModal()));
    $$("[data-action='new-key']", view).forEach((btn) => btn.addEventListener("click", () => generateKey()));
  }

  /* ------------------------------------------------------------------ */
  /* Apps                                                               */
  /* ------------------------------------------------------------------ */

  async function renderApps(view) {
    const data = await api("/api/apps?limit=100");
    let items = data.items || [];
    if (state.pendingApp && !items.some((item) => item.id === state.pendingApp.id)) {
      items = [state.pendingApp, ...items];
    }
    if (state.removedAppIds?.size) {
      items = items.filter((item) => !state.removedAppIds.has(item.id));
      state.removedAppIds.clear();
    }
    state.pendingApp = null;
    state.apps = items;
    view.innerHTML = `
      <div class="page">
        <div class="page-head">
          <div><div class="page-eyebrow">Workspace</div><h1 class="page-title">Apps</h1><p class="page-sub">Register a package and point it at the native library the client should load.</p></div>
          <div class="page-actions"><button class="btn btn-primary" data-new-app>${icon("plus", 15)} Add app</button></div>
        </div>
        <div class="toolbar">
          <div class="search">${icon("search", 16)}<input class="input" id="app-search" placeholder="Search package or app name…" autocomplete="off"></div>
          <span class="muted tiny" id="app-count">${state.apps.length} app${state.apps.length === 1 ? "" : "s"}</span>
        </div>
        <div id="apps-list"></div>
      </div>`;
    const list = $("#apps-list");
    const search = $("#app-search");
    const paint = (query = "") => {
      const q = query.trim().toLowerCase();
      const items = q
        ? state.apps.filter((app) => `${app.app_name || ""} ${app.package_name}`.toLowerCase().includes(q))
        : state.apps;
      $("#app-count").textContent = `${items.length} app${items.length === 1 ? "" : "s"}`;
      if (!items.length) {
        list.innerHTML = `<div class="empty"><div class="empty-icon">${icon("apps", 24)}</div><h3>${q ? "No matches" : "No apps yet"}</h3><p>${q ? "Try a different package or app name." : "Add your first package and map it to a native library."}</p>${q ? "" : `<button class="btn btn-primary" data-new-app>${icon("plus", 15)} Add your first app</button>`}</div>`;
        bindAppActions(list);
        return;
      }
      list.innerHTML = `<div class="app-grid">${items.map((app) => `
        <div class="app-card">
          <div class="app-top">
            <div class="app-icon">${icon("apps", 20)}</div>
            <div class="grow"><div class="app-title">${esc(app.app_name || app.package_name)}</div><div class="app-pkg truncate">${esc(app.package_name)}</div></div>
            <div class="app-actions">
              <button class="icon-btn" data-edit="${app.id}" title="Edit" aria-label="Edit">${icon("edit", 15)}</button>
              <button class="icon-btn" data-delete="${app.id}" title="Delete" aria-label="Delete">${icon("trash", 15)}</button>
            </div>
          </div>
          <div class="app-meta">
            <div class="meta-line">${icon("server", 14)}<span class="value mono">${esc(app.lib_name)}</span></div>
            <div class="meta-line">${icon("link", 14)}<span class="value">${esc(app.url)}</span></div>
          </div>
          <div class="app-foot">
            <span class="date">Added ${esc(relativeTime(app.created_at))}</span>
            <div class="row" style="gap:6px">
              ${statusBadge(app.status)}
              <button class="btn btn-sm" data-copy-url="${app.id}">${icon("copy", 13)} URL</button>
            </div>
          </div>
        </div>`).join("")}</div>`;
      bindAppActions(list);
    };
    search.addEventListener("input", debounce(() => paint(search.value), 120));
    $("#app-search")?.focus?.();
    $("[data-new-app]", view)?.addEventListener("click", () => openAppModal());
    paint();
  }

  function bindAppActions(root) {
    $$("[data-new-app]", root).forEach((btn) => btn.addEventListener("click", () => openAppModal()));
    $$("[data-edit]", root).forEach((btn) => btn.addEventListener("click", () => {
      const app = state.apps.find((item) => item.id === Number(btn.dataset.edit));
      if (app) openAppModal(app);
    }));
    $$("[data-delete]", root).forEach((btn) => btn.addEventListener("click", async () => {
      const app = state.apps.find((item) => item.id === Number(btn.dataset.delete));
      if (!app) return;
      const ok = await confirmDialog({
        title: "Delete app?",
        message: `Delete <b>${esc(app.package_name)}</b>? The key owner will no longer resolve this package.`,
        confirmText: "Delete app",
      });
      if (!ok) return;
      try {
        await api(`/api/apps/${app.id}`, { method: "DELETE" });
        state.removedAppIds = state.removedAppIds || new Set();
        state.removedAppIds.add(app.id);
        state.apps = state.apps.filter((item) => item.id !== app.id);
        state.route = "apps";
        routeFromHash();
        toast("App deleted.");
      } catch (err) { toast(err.message, "error"); }
    }));
    $$("[data-copy-url]", root).forEach((btn) => btn.addEventListener("click", async () => {
      const app = state.apps.find((item) => item.id === Number(btn.dataset.copyUrl));
      if (!app) return;
      const ok = await copyText(app.url);
      toast(ok ? "App URL copied." : "Could not copy URL.", ok ? "success" : "error");
    }));
  }

  function openAppModal(app = null) {
    const editing = Boolean(app);
    openModal({
      title: editing ? "Edit app" : "Add app",
      subtitle: editing ? "Update the package mapping. Changes apply on the next resolve." : "Map an Android package to a native library URL.",
      body: `
        <form id="app-form" class="auth-form" novalidate>
          <div class="form-grid">
            <div class="field full"><label for="app-name">App name <span class="muted-2">(optional)</span></label><input class="input" id="app-name" name="app_name" maxlength="64" placeholder="My Game" value="${esc(app?.app_name || "")}"></div>
            <div class="field full"><label for="app-pkg">Package name</label><input class="input" id="app-pkg" name="package_name" placeholder="com.example.game" value="${esc(app?.package_name || "")}" required><div class="hint">Each dot-separated segment must start with a letter.</div></div>
            <div class="field"><label for="app-lib">Library name</label><input class="input" id="app-lib" name="lib_name" placeholder="libarc.so" value="${esc(app?.lib_name || "")}" required><div class="hint">.so is added automatically.</div></div>
            <div class="field"><label for="app-url">Library URL</label><input class="input" id="app-url" name="url" placeholder="https://example.com/libarc.so" value="${esc(app?.url || "")}" required><div class="hint">HTTPS, or HTTP for native/LAN setups.</div></div>
          </div>
          <div class="form-error" id="app-error"></div>
          <div class="form-actions">
            <button type="button" class="btn" data-cancel>Cancel</button>
            <button type="submit" class="btn btn-primary" id="app-save">${editing ? "Save changes" : "Add app"} ${icon("check", 14)}</button>
          </div>
        </form>`,
      onMount(modal) {
        const form = $("#app-form", modal);
        modal.querySelector("[data-cancel]").onclick = () => closeModal();
        form.addEventListener("submit", async (event) => {
          event.preventDefault();
          const save = $("#app-save", modal);
          $("#app-error", modal).classList.remove("show");
          const payload = {
            app_name: fieldValue(form, "app_name"),
            package_name: fieldValue(form, "package_name"),
            lib_name: fieldValue(form, "lib_name"),
            url: fieldValue(form, "url"),
          };
          if (!payload.package_name || !payload.lib_name || !payload.url) {
            showFormError(form, "Package name, library name and URL are required.");
            return;
          }
          setButtonBusy(save, true);
          try {
            const data = await api(editing ? `/api/apps/${app.id}` : "/api/apps", {
              method: editing ? "PUT" : "POST",
              body: JSON.stringify(payload),
            });
            if (editing) {
              state.apps = state.apps.map((item) => item.id === app.id ? data.app : item);
            } else {
              state.pendingApp = data.app;
              state.apps = [data.app, ...state.apps];
            }
            closeModal();
            state.route = "apps";
            routeFromHash();
            toast(editing ? "App updated." : "App added.");
          } catch (err) {
            showFormError(form, err.message);
          } finally {
            setButtonBusy(save, false);
          }
        });
        setTimeout(() => $("#app-pkg", modal)?.focus?.(), 40);
      },
    });
  }

  /* ------------------------------------------------------------------ */
  /* Keys                                                               */
  /* ------------------------------------------------------------------ */

  async function renderKeys(view) {
    const data = await api("/api/keys");
    let items = data.items || [];
    if (state.pendingKey && !items.some((item) => item.id === state.pendingKey.id)) {
      items = [state.pendingKey, ...items];
    }
    if (state.removedKeyIds?.size) {
      items = items.filter((item) => !state.removedKeyIds.has(item.id));
      state.removedKeyIds.clear();
    }
    state.pendingKey = null;
    state.keys = items;
    const active = state.keys.filter((item) => item.status === "active").length;
    const max = data.max_active_keys || 2;
    view.innerHTML = `
      <div class="page">
        <div class="page-head">
          <div><div class="page-eyebrow">Workspace</div><h1 class="page-title">Keys</h1><p class="page-sub">Keys authenticate the native client. Keep at most ${max} active and rotate them when needed.</p></div>
          <div class="page-actions"><button class="btn btn-primary" data-new-key ${active >= max ? "disabled" : ""}>${icon("plus", 15)} Generate key</button></div>
        </div>
        <div class="card" style="margin-bottom:16px">
          <div class="card-body row wrap" style="gap:18px">
            <div class="row"><div class="stat-icon cyan">${icon("key", 17)}</div><div><div style="font-size:20px;font-weight:750;letter-spacing:-.04em">${active}<span class="muted-2" style="font-size:13px;font-weight:600"> / ${max}</span></div><div class="muted tiny">Active keys</div></div></div>
            <div class="grow" style="min-width:160px"><div class="progress"><span style="width:${Math.min(100, (active / max) * 100)}%"></span></div><div class="muted-2 tiny" style="margin-top:7px">${active >= max ? "Limit reached — revoke or delete a key to free a slot." : "You can generate another key."}</div></div>
          </div>
        </div>
        <div id="keys-list"></div>
      </div>`;
    $("[data-new-key]", view)?.addEventListener("click", () => generateKey());
    const list = $("#keys-list");
    if (!state.keys.length) {
      list.innerHTML = `<div class="empty"><div class="empty-icon">${icon("key", 24)}</div><h3>No keys yet</h3><p>Generate your first key and paste it into the client.</p><button class="btn btn-primary" data-new-key>${icon("plus", 15)} Generate key</button></div>`;
      $("[data-new-key]", list)?.addEventListener("click", () => generateKey());
      return;
    }
    list.innerHTML = `<div class="key-grid">${state.keys.map((key) => `
      <div class="key-card">
        <div class="key-top">
          <div class="row"><div class="app-icon" style="width:36px;height:36px;border-radius:10px">${icon("key", 16)}</div><div><div class="mono" style="font-size:13px;color:#dce7f8">${esc(key.key_prefix)}••••••••</div><div class="muted-2 tiny">Created ${esc(relativeTime(key.created_at))}</div></div></div>
          ${key.status === "active" ? '<span class="badge badge-success">Active</span>' : '<span class="badge badge-muted">Revoked</span>'}
        </div>
        <div class="key-meta">
          <div class="meta-line">${icon("calendar", 13)}<span class="value">Last used ${key.last_used_at ? esc(relativeTime(key.last_used_at)) : "never"}</span></div>
          ${key.revoked_at ? `<div class="meta-line">${icon("x", 13)}<span class="value">Revoked ${esc(relativeTime(key.revoked_at))}</span></div>` : ""}
        </div>
        ${!key.can_copy ? `<div class="key-note">Copy is unavailable for this key. Delete it and generate a fresh one.</div>` : ""}
        <div class="key-actions">
          <button class="btn btn-sm ${key.can_copy ? "" : "btn-ghost"}" data-copy-key="${key.id}" ${key.can_copy ? "" : "disabled"}>${icon("copy", 13)} Copy</button>
          ${key.status === "active" ? `<button class="btn btn-sm" data-revoke-key="${key.id}">${icon("x", 13)} Revoke</button>` : ""}
          <button class="btn btn-sm btn-danger" data-delete-key="${key.id}">${icon("trash", 13)} Delete</button>
        </div>
      </div>`).join("")}</div>`;
    $$("[data-new-key]", list).forEach((btn) => btn.addEventListener("click", () => generateKey()));
    $$("[data-copy-key]", list).forEach((btn) => btn.addEventListener("click", async () => {
      if (btn.disabled) return;
      setButtonBusy(btn, true);
      try {
        const data = await api(`/api/keys/${btn.dataset.copyKey}/reveal`, { method: "POST" });
        const ok = await copyText(data.key.key);
        toast(ok ? "Key copied to clipboard." : "Key revealed, but copy failed.", ok ? "success" : "error");
      } catch (err) {
        toast(err.message, "error");
      } finally {
        setButtonBusy(btn, false);
      }
    }));
    $$("[data-revoke-key]", list).forEach((btn) => btn.addEventListener("click", async () => {
      const ok = await confirmDialog({
        title: "Revoke key?",
        message: "The client will stop resolving with this key immediately. You can still delete it afterwards.",
        confirmText: "Revoke key",
      });
      if (!ok) return;
      try {
        await api(`/api/keys/${btn.dataset.revokeKey}/revoke`, { method: "POST" });
        state.route = "keys";
        routeFromHash();
        toast("Key revoked.");
      } catch (err) { toast(err.message, "error"); }
    }));
    $$("[data-delete-key]", list).forEach((btn) => btn.addEventListener("click", async () => {
      const ok = await confirmDialog({
        title: "Delete key?",
        message: "This permanently removes the key. It cannot be recovered.",
        confirmText: "Delete key",
      });
      if (!ok) return;
      try {
        await api(`/api/keys/${btn.dataset.deleteKey}`, { method: "DELETE" });
        state.removedKeyIds = state.removedKeyIds || new Set();
        state.removedKeyIds.add(Number(btn.dataset.deleteKey));
        state.route = "keys";
        routeFromHash();
        toast("Key deleted.");
      } catch (err) { toast(err.message, "error"); }
    }));
  }

  async function generateKey() {
    try {
      const data = await api("/api/keys", { method: "POST" });
      state.pendingKey = { ...data.key, can_copy: true, last_used_at: null, revoked_at: null };
      openModal({
        title: "Your new key",
        subtitle: "Copy it now. You can reveal it again later from the Keys page.",
        body: `
          <div class="copy-box"><code id="new-key-value">${esc(data.key.key)}</code><button class="btn btn-primary" id="copy-new-key">${icon("copy", 14)} Copy</button></div>
          <p class="muted" style="margin-top:14px;font-size:12px;line-height:1.6">Treat this key like a password. Anyone with it can resolve apps registered to your account.</p>`,
        footer: `<button class="btn" data-close>Done</button>`,
        onMount(modal) {
          $("[data-close]", modal)?.addEventListener("click", () => closeModal());
          $("#copy-new-key", modal).addEventListener("click", async () => {
            const ok = await copyText(data.key.key);
            toast(ok ? "Key copied." : "Could not copy key.", ok ? "success" : "error");
          });
        },
      });
      if (state.route === "keys") routeFromHash();
    } catch (err) {
      toast(err.message, "error");
    }
  }

  /* ------------------------------------------------------------------ */
  /* Profile                                                            */
  /* ------------------------------------------------------------------ */

  async function renderProfile(view) {
    const data = state.user;
    let stats = null;
    try { stats = (await api("/api/me/overview")).stats; } catch { /* ignore */ }
    view.innerHTML = `
      <div class="page">
        <div class="page-head">
          <div><div class="page-eyebrow">Account</div><h1 class="page-title">Profile</h1><p class="page-sub">Your identity, access level and security settings.</p></div>
        </div>
        ${bannerAdmin()}
        <div class="split">
          <div class="stack">
            <div class="card">
              <div class="card-body row" style="gap:16px;padding:22px">
                <div class="avatar lg">${esc(initials(data.username))}</div>
                <div class="grow"><div style="font-size:20px;font-weight:720;letter-spacing:-.04em">${esc(data.username)}</div><div class="row" style="margin-top:6px">${roleBadge(data.role)} ${statusBadge(data.status || "active")}</div></div>
              </div>
              <div class="card-body" style="padding-top:0">
                <div class="detail-list">
                  <div class="detail-row"><span class="k">Username</span><span class="v">${esc(data.username)}</span></div>
                  <div class="detail-row"><span class="k">Role</span><span class="v">${data.role === "professor" ? "Professor" : "Member"}</span></div>
                  <div class="detail-row"><span class="k">Member since</span><span class="v">${esc(fmtDate(data.created_at))}</span></div>
                  <div class="detail-row"><span class="k">Account ID</span><span class="v mono">#${esc(data.id)}</span></div>
                </div>
              </div>
            </div>
            <div class="card">
              <div class="card-head"><h3>Security</h3><span class="badge badge-success">Protected</span></div>
              <div class="card-body">
                <form id="password-form" class="auth-form" novalidate>
                  <div class="field"><label for="current-password">Current password</label><input class="input" id="current-password" name="current_password" type="password" autocomplete="current-password" required></div>
                  <div class="form-grid">
                    <div class="field"><label for="new-password">New password</label><input class="input" id="new-password" name="new_password" type="password" autocomplete="new-password" required><div class="hint">8+ characters with a letter and a number.</div></div>
                    <div class="field"><label for="confirm-password">Confirm new password</label><input class="input" id="confirm-password" name="confirm_password" type="password" autocomplete="new-password" required></div>
                  </div>
                  <div class="form-error" id="password-error"></div>
                  <div class="form-actions"><button class="btn btn-primary" type="submit" id="password-save">${icon("lock", 14)} Update password</button></div>
                </form>
              </div>
            </div>
          </div>
          <div class="stack">
            <div class="card">
              <div class="card-head"><h3>Account summary</h3></div>
              <div class="card-body">
                <div class="detail-list">
                  <div class="detail-row"><span class="k">Apps</span><span class="v">${stats ? stats.apps : "—"}</span></div>
                  <div class="detail-row"><span class="k">Active keys</span><span class="v">${stats ? `${stats.active_keys} / ${stats.max_active_keys}` : "—"}</span></div>
                  <div class="detail-row"><span class="k">Key limit</span><span class="v">${stats?.max_active_keys || state.config?.max_active_keys || 2} active</span></div>
                </div>
              </div>
            </div>
            <div class="card">
              <div class="card-head"><h3>Session</h3></div>
              <div class="card-body">
                <p class="muted" style="font-size:12px;line-height:1.65">Changing your password signs out every other device. Your current session stays active.</p>
                <button class="btn btn-danger btn-block" style="margin-top:14px" data-logout>${icon("logout", 14)} Sign out</button>
              </div>
            </div>
          </div>
        </div>
      </div>`;
    $("[data-logout]", view)?.addEventListener("click", doLogout);
    $$("[data-nav]", view).forEach((btn) => btn.addEventListener("click", () => {
      if (btn.dataset.nav === "profile" && state.route === "profile") {
        $("#password-form")?.scrollIntoView?.({ behavior: "smooth", block: "center" });
        return;
      }
      location.hash = `#/${btn.dataset.nav}`;
    }));
    const form = $("#password-form", view);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const save = $("#password-save", view);
      $("#password-error", view).classList.remove("show");
      if (fieldRaw(form, "new_password") !== fieldRaw(form, "confirm_password")) {
        showFormError(form, "New passwords do not match.");
        return;
      }
      setButtonBusy(save, true);
      try {
        await api("/api/me/password", {
          method: "POST",
          body: JSON.stringify({
            current_password: fieldRaw(form, "current_password"),
            new_password: fieldRaw(form, "new_password"),
          }),
        });
        form.reset();
        toast("Password updated.");
      } catch (err) {
        showFormError(form, err.message);
      } finally {
        setButtonBusy(save, false);
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Admin                                                              */
  /* ------------------------------------------------------------------ */

  async function renderAdmin(view) {
    const tab = state.admin.tab || "overview";
    view.innerHTML = `
      <div class="page">
        <div class="page-head">
          <div><div class="page-eyebrow">Management</div><h1 class="page-title">Admin</h1><p class="page-sub">Users, referrals and platform-wide activity. Visible only to the professor account.</p></div>
          <div class="page-actions">
            <div class="segmented">
              <button class="${tab === "overview" ? "active" : ""}" data-admin-tab="overview">Overview</button>
              <button class="${tab === "users" ? "active" : ""}" data-admin-tab="users">Users</button>
              <button class="${tab === "referrals" ? "active" : ""}" data-admin-tab="referrals">Referrals</button>
            </div>
          </div>
        </div>
        <div id="admin-view"></div>
      </div>`;
    $$("[data-admin-tab]", view).forEach((btn) => btn.addEventListener("click", () => {
      state.admin.tab = btn.dataset.adminTab;
      renderAdmin(view);
    }));
    const panel = $("#admin-view", view);
    if (tab === "users") return renderAdminUsers(panel);
    if (tab === "referrals") return renderAdminReferrals(panel);
    return renderAdminOverview(panel);
  }

  async function renderAdminOverview(panel) {
    const data = await api("/api/professor/overview");
    state.admin.overview = data;
    const s = data.stats;
    panel.innerHTML = `
      <div class="stats-grid">
        <div class="stat-card"><div class="stat-icon">${icon("users", 18)}</div><div class="stat-value">${s.users}</div><div class="stat-label">Total users</div><div class="stat-foot">${s.active_users} active</div></div>
        <div class="stat-card"><div class="stat-icon cyan">${icon("apps", 18)}</div><div class="stat-value">${s.apps}</div><div class="stat-label">Apps</div><div class="stat-foot">Across all accounts</div></div>
        <div class="stat-card"><div class="stat-icon green">${icon("key", 18)}</div><div class="stat-value">${s.active_keys}</div><div class="stat-label">Active keys</div><div class="stat-foot">Resolvable right now</div></div>
        <div class="stat-card"><div class="stat-icon pink">${icon("ticket", 18)}</div><div class="stat-value">${s.referrals}</div><div class="stat-label">Referral codes</div><div class="stat-foot">Registration capacity</div></div>
      </div>
      <div class="split" style="margin-top:16px">
        <div class="card">
          <div class="card-head"><h3>Newest users</h3><button class="btn btn-sm btn-ghost" data-admin-tab="users">View all ${icon("chevron", 13)}</button></div>
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>User</th><th>Role</th><th>Apps</th><th>Joined</th></tr></thead>
              <tbody>${(data.recent_users || []).map((u) => `
                <tr><td><div class="user-cell"><div class="avatar sm">${esc(initials(u.username))}</div><div><div class="name">${esc(u.username)}</div><div class="sub">#${esc(u.id)}</div></div></div></td><td>${roleBadge(u.role)}</td><td>${u.app_count}</td><td class="muted-2">${esc(relativeTime(u.created_at))}</td></tr>`).join("") || `<tr><td colspan="4" class="table-empty">No users yet.</td></tr>`}</tbody>
            </table>
          </div>
        </div>
        <div class="stack">
          <div class="card"><div class="card-head"><h3>Admin actions</h3></div><div class="card-body"><div class="quick-grid">
            <button class="quick-card" data-admin-tab="users"><span class="qi">${icon("users", 15)}</span><strong>Manage users</strong><span>Suspend, reactivate or revoke keys.</span></button>
            <button class="quick-card" data-admin-tab="referrals"><span class="qi">${icon("ticket", 15)}</span><strong>Referrals</strong><span>Create and control invite codes.</span></button>
          </div></div></div>
          <div class="card"><div class="card-head"><h3>Platform health</h3></div><div class="card-body"><div class="detail-list">
            <div class="detail-row"><span class="k">Default referral</span><span class="v">${state.config?.default_referral_code ? esc(state.config.default_referral_code) : "Not set"}</span></div>
            <div class="detail-row"><span class="k">Active users</span><span class="v">${s.active_users} / ${s.users}</span></div>
            <div class="detail-row"><span class="k">Key coverage</span><span class="v">${s.active_keys} active key${s.active_keys === 1 ? "" : "s"}</span></div>
          </div></div></div>
        </div>
      </div>`;
    $$("[data-admin-tab]", panel).forEach((btn) => btn.addEventListener("click", () => {
      state.admin.tab = btn.dataset.adminTab;
      renderAdmin($("#view"));
    }));
  }

  async function renderAdminUsers(panel) {
    const data = await api("/api/professor/users?limit=100");
    const users = data.items || [];
    panel.innerHTML = `
      <div class="card">
        <div class="card-head"><h3>Users</h3><span class="muted tiny">${users.length} loaded</span></div>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>User</th><th>Role</th><th>Status</th><th>Apps</th><th>Keys</th><th>Referral</th><th>Joined</th><th></th></tr></thead>
            <tbody>${users.map((u) => `
              <tr>
                <td><div class="user-cell"><div class="avatar sm">${esc(initials(u.username))}</div><div><div class="name">${esc(u.username)}</div><div class="sub">#${esc(u.id)}</div></div></div></td>
                <td>${roleBadge(u.role)}</td>
                <td>${statusBadge(u.status)}</td>
                <td>${u.app_count}</td>
                <td>${u.active_keys}</td>
                <td class="mono muted-2">${esc(u.referral_code || "—")}</td>
                <td class="muted-2">${esc(fmtDate(u.created_at))}</td>
                <td><div class="actions"><button class="icon-btn" data-user-detail="${u.id}" title="View user" aria-label="View user">${icon("chevron", 15)}</button></div></td>
              </tr>`).join("") || `<tr><td colspan="8" class="table-empty"><strong>No users</strong>Register a member with a referral code.</td></tr>`}</tbody>
          </table>
        </div>
      </div>`;
    $$("[data-user-detail]", panel).forEach((btn) => btn.addEventListener("click", () => openUserDetail(Number(btn.dataset.userDetail))));
  }

  async function openUserDetail(id) {
    try {
      const data = await api(`/api/professor/users/${id}`);
      const u = data.user;
      const isProfessor = u.role === "professor";
      openModal({
        title: u.username,
        subtitle: `User #${u.id} · ${isProfessor ? "Professor" : "Member"}`,
        wide: true,
        body: `
          <div class="row wrap" style="gap:10px;margin-bottom:16px">${statusBadge(u.status)}${roleBadge(u.role)}${u.referral_code ? `<span class="badge badge-muted">Ref ${esc(u.referral_code)}</span>` : ""}</div>
          <div class="detail-list">
            <div class="detail-row"><span class="k">Member since</span><span class="v">${esc(fmtDate(u.created_at))}</span></div>
            <div class="detail-row"><span class="k">Apps</span><span class="v">${u.app_count}</span></div>
            <div class="detail-row"><span class="k">Active keys</span><span class="v">${u.active_keys}</span></div>
            <div class="detail-row"><span class="k">Revoked keys</span><span class="v">${u.revoked_keys}</span></div>
          </div>
          <div class="modal-section"><h4>Apps</h4>${data.apps.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Package</th><th>Library</th><th>Status</th></tr></thead><tbody>${data.apps.map((a) => `<tr><td><div class="name">${esc(a.app_name || a.package_name)}</div><div class="sub mono muted-2">${esc(a.package_name)}</div></td><td class="mono">${esc(a.lib_name)}</td><td>${statusBadge(a.status)}</td></tr>`).join("")}</tbody></table></div>` : `<p class="muted tiny">No apps registered.</p>`}</div>
          <div class="modal-section"><h4>Keys</h4>${data.keys.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Prefix</th><th>Status</th><th>Last used</th></tr></thead><tbody>${data.keys.map((k) => `<tr><td class="mono">${esc(k.key_prefix)}••••</td><td>${k.status === "active" ? '<span class="badge badge-success">Active</span>' : '<span class="badge badge-muted">Revoked</span>'}</td><td class="muted-2">${k.last_used_at ? esc(relativeTime(k.last_used_at)) : "never"}</td></tr>`).join("")}</tbody></table></div>` : `<p class="muted tiny">No keys generated.</p>`}</div>`,
        footer: isProfessor ? `<button class="btn" data-close>Close</button>` : `
          <button class="btn btn-danger" data-revoke-user-keys>${icon("key", 14)} Revoke keys</button>
          ${u.status === "active" ? `<button class="btn btn-danger" data-suspend>${icon("x", 14)} Suspend</button>` : `<button class="btn" data-reactivate>${icon("check", 14)} Reactivate</button>`}
          <button class="btn" data-close>Close</button>`,
        onMount(modal) {
          modal.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => closeModal()));
          modal.querySelector("[data-suspend]")?.addEventListener("click", async () => {
            const ok = await confirmDialog({ title: "Suspend user?", message: `Suspend <b>${esc(u.username)}</b>? Their sessions and keys stop working immediately.`, confirmText: "Suspend user" });
            if (!ok) return;
            try { await api(`/api/professor/users/${u.id}/suspend`, { method: "POST" }); closeModal(); state.admin.tab = "users"; renderAdmin($("#view")); toast("User suspended."); } catch (err) { toast(err.message, "error"); }
          });
          modal.querySelector("[data-reactivate]")?.addEventListener("click", async () => {
            try { await api(`/api/professor/users/${u.id}/reactivate`, { method: "POST" }); closeModal(); state.admin.tab = "users"; renderAdmin($("#view")); toast("User reactivated."); } catch (err) { toast(err.message, "error"); }
          });
          modal.querySelector("[data-revoke-user-keys]")?.addEventListener("click", async () => {
            const ok = await confirmDialog({ title: "Revoke all keys?", message: `Revoke every active key for <b>${esc(u.username)}</b>?`, confirmText: "Revoke keys" });
            if (!ok) return;
            try { const res = await api(`/api/professor/users/${u.id}/revoke-keys`, { method: "POST" }); closeModal(); state.admin.tab = "users"; renderAdmin($("#view")); toast(`${res.revoked} key${res.revoked === 1 ? "" : "s"} revoked.`); } catch (err) { toast(err.message, "error"); }
          });
        },
      });
    } catch (err) {
      toast(err.message, "error");
    }
  }

  async function renderAdminReferrals(panel) {
    const data = await api("/api/professor/referrals?limit=100");
    const items = data.items || [];
    const hasDefault = items.some((item) => item.is_default);
    panel.innerHTML = `
      <div class="toolbar">
        <button class="btn btn-primary" data-new-referral>${icon("plus", 15)} Create referral</button>
        ${hasDefault ? `<button class="btn btn-sm" data-clear-default>${icon("x", 13)} Clear default</button>` : ""}
        <span class="muted tiny">${items.length} code${items.length === 1 ? "" : "s"}</span>
      </div>
      <div class="card">
        <div class="card-head"><h3>Referral codes</h3><span class="muted tiny">Registration capacity</span></div>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Code</th><th>Usage</th><th>Status</th><th>Expires</th><th>Created</th><th></th></tr></thead>
            <tbody>${items.map((r) => {
              const pct = Math.min(100, Math.round((r.registrations_used / Math.max(1, r.account_limit)) * 100));
              return `<tr>
                <td><div class="mono" style="font-size:12px;color:#dce7f8">${esc(r.code)}</div>${r.is_default ? '<span class="badge badge-accent" style="margin-top:4px">Default</span>' : ""}${r.description ? `<div class="sub muted-2">${esc(r.description)}</div>` : ""}</td>
                <td style="min-width:130px"><div class="progress"><span style="width:${pct}%"></span></div><div class="muted-2 tiny" style="margin-top:5px">${r.registrations_used} / ${r.account_limit} used</div></td>
                <td>${r.status === "active" ? (r.is_expired ? '<span class="badge badge-warning">Expired</span>' : '<span class="badge badge-success">Active</span>') : r.status === "disabled" ? '<span class="badge badge-warning">Disabled</span>' : '<span class="badge badge-danger">Revoked</span>'}</td>
                <td class="muted-2">${r.expires_at ? esc(fmtDate(r.expires_at)) : "Never"}</td>
                <td class="muted-2">${esc(fmtDate(r.created_at))}</td>
                <td><div class="actions">
                  <button class="icon-btn" data-edit-referral="${r.id}" title="Edit">${icon("edit", 14)}</button>
                  ${r.usable && !r.is_default ? `<button class="icon-btn" data-default-referral="${r.id}" title="Set default">${icon("check", 14)}</button>` : ""}
                  ${r.status === "active" ? `<button class="icon-btn" data-disable-referral="${r.id}" title="Disable">${icon("x", 14)}</button>` : `<button class="icon-btn" data-enable-referral="${r.id}" title="Enable">${icon("check", 14)}</button>`}
                  ${r.status !== "revoked" ? `<button class="icon-btn" data-revoke-referral="${r.id}" title="Revoke">${icon("trash", 14)}</button>` : ""}
                </div></td>
              </tr>`;
            }).join("") || `<tr><td colspan="6" class="table-empty"><strong>No referral codes</strong>Create one to let users register.</td></tr>`}</tbody>
          </table>
        </div>
      </div>`;
    $("[data-new-referral]", panel)?.addEventListener("click", () => openReferralModal());
    $("[data-clear-default]", panel)?.addEventListener("click", async () => {
      const ok = await confirmDialog({ title: "Clear default?", message: "New registrations will need a referral code that is explicitly shared.", confirmText: "Clear default", danger: false });
      if (!ok) return;
      try { await api("/api/professor/referrals/default", { method: "DELETE" }); refreshAdminReferrals(); toast("Default cleared."); } catch (err) { toast(err.message, "error"); }
    });
    $$("[data-edit-referral]", panel).forEach((btn) => btn.addEventListener("click", () => {
      const item = items.find((r) => r.id === Number(btn.dataset.editReferral));
      if (item) openReferralModal(item);
    }));
    $$("[data-default-referral]", panel).forEach((btn) => btn.addEventListener("click", async () => {
      try { await api(`/api/professor/referrals/${btn.dataset.defaultReferral}/default`, { method: "POST" }); refreshAdminReferrals(); toast("Default referral updated."); } catch (err) { toast(err.message, "error"); }
    }));
    $$("[data-enable-referral]", panel).forEach((btn) => btn.addEventListener("click", async () => {
      try { await api(`/api/professor/referrals/${btn.dataset.enableReferral}/enable`, { method: "POST" }); refreshAdminReferrals(); toast("Referral enabled."); } catch (err) { toast(err.message, "error"); }
    }));
    $$("[data-disable-referral]", panel).forEach((btn) => btn.addEventListener("click", async () => {
      try { await api(`/api/professor/referrals/${btn.dataset.disableReferral}/disable`, { method: "POST" }); refreshAdminReferrals(); toast("Referral disabled."); } catch (err) { toast(err.message, "error"); }
    }));
    $$("[data-revoke-referral]", panel).forEach((btn) => btn.addEventListener("click", async () => {
      const ok = await confirmDialog({ title: "Revoke referral?", message: "The code can no longer be used, even if it is re-enabled later.", confirmText: "Revoke code" });
      if (!ok) return;
      try { await api(`/api/professor/referrals/${btn.dataset.revokeReferral}/revoke`, { method: "POST" }); refreshAdminReferrals(); toast("Referral revoked."); } catch (err) { toast(err.message, "error"); }
    }));
  }

  function refreshAdminReferrals() {
    state.admin.tab = "referrals";
    renderAdmin($("#view"));
  }

  function openReferralModal(referral = null) {
    const editing = Boolean(referral);
    openModal({
      title: editing ? "Edit referral" : "Create referral",
      subtitle: editing ? "Update capacity or expiry. The code itself never changes." : "Generate a code that members can use to register.",
      body: `
        <form id="referral-form" class="auth-form" novalidate>
          <div class="field"><label for="ref-description">Description <span class="muted-2">(optional)</span></label><input class="input" id="ref-description" name="description" maxlength="200" placeholder="Batch 2026 · Android class" value="${esc(referral?.description || "")}"></div>
          <div class="form-grid">
            <div class="field"><label for="ref-limit">Account limit</label><input class="input" id="ref-limit" name="account_limit" type="number" min="1" max="100000" value="${esc(referral?.account_limit || 25)}" required></div>
            <div class="field"><label for="ref-expiry">Expires <span class="muted-2">(optional)</span></label><input class="input" id="ref-expiry" name="expires_at" type="datetime-local" value="${esc(toLocalInput(referral?.expires_at))}"></div>
          </div>
          <div class="form-error" id="ref-error"></div>
          <div class="form-actions"><button type="button" class="btn" data-cancel>Cancel</button><button type="submit" class="btn btn-primary" id="ref-save">${editing ? "Save changes" : "Create code"} ${icon("check", 14)}</button></div>
        </form>`,
      onMount(modal) {
        const form = $("#referral-form", modal);
        modal.querySelector("[data-cancel]").onclick = () => closeModal();
        form.addEventListener("submit", async (event) => {
          event.preventDefault();
          const save = $("#ref-save", modal);
          $("#ref-error", modal).classList.remove("show");
          let expiresAt = null;
          const rawExpiry = fieldValue(form, "expires_at");
          if (rawExpiry) {
            const parsed = new Date(rawExpiry);
            if (Number.isNaN(parsed.getTime())) {
              showFormError(form, "Enter a valid expiry date.");
              return;
            }
            expiresAt = parsed.toISOString();
          }
          const payload = {
            description: fieldValue(form, "description"),
            account_limit: Number(fieldValue(form, "account_limit")),
            expires_at: expiresAt,
          };
          if (!Number.isInteger(payload.account_limit) || payload.account_limit < 1) {
            showFormError(form, "Account limit must be at least 1.");
            return;
          }
          setButtonBusy(save, true);
          try {
            await api(editing ? `/api/professor/referrals/${referral.id}` : "/api/professor/referrals", {
              method: editing ? "PATCH" : "POST",
              body: JSON.stringify(payload),
            });
            closeModal();
            refreshAdminReferrals();
            toast(editing ? "Referral updated." : "Referral created.");
          } catch (err) {
            showFormError(form, err.message);
          } finally {
            setButtonBusy(save, false);
          }
        });
        setTimeout(() => $("#ref-limit", modal)?.focus?.(), 40);
      },
    });
  }

  /* ------------------------------------------------------------------ */
  /* Boot                                                               */
  /* ------------------------------------------------------------------ */

  async function boot() {
    try {
      state.config = await api("/api/public/config");
    } catch (err) {
      $("#app").innerHTML = `<div class="boot-screen"><div class="boot-mark">!</div><p class="muted">Could not load configuration. ${esc(err.message)}</p></div>`;
      return;
    }
    try {
      const me = await api("/api/auth/me");
      state.user = me.user;
      state.csrf = me.csrf_token;
      location.hash = location.hash || "#/dashboard";
      renderShell();
      routeFromHash();
    } catch (err) {
      if (err.status === 401) renderAuth();
      else $("#app").innerHTML = `<div class="boot-screen"><div class="boot-mark">!</div><p class="muted">${esc(err.message)}</p></div>`;
    }
  }

  boot();
})();
