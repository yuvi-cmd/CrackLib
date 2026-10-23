// Application shell, navigation and router.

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
