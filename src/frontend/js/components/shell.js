// Application shell, navigation and router.

  /* ------------------------------------------------------------------ */
  /* Shell                                                              */
  /* ------------------------------------------------------------------ */

  function navItems() {
    const items = [
      ["dashboard", "Dashboard", "dashboard"],
      ["apps", "Apps", "apps"],
      ["keys", "Keys", "key"],
      ["premium", "Premium", "crown"],
      ["profile", "Profile", "user"],
    ];
    if (state.user?.role === "professor") {
      items.push(["online", "Online Manage", "activity"]);
      items.push(["admin", "Admin", "shield"]);
    }
    return items;
  }

  function renderShell() {
    const user = state.user;
    if (!user) return renderAuth();
    const items = navItems();
    const navHtml = items.map(([route, label, iconName]) => `
      <a class="nav-link ${state.route === route ? "active" : ""}" href="/${route}" data-nav="${route}"${state.route === route ? ' aria-current="page"' : ""}>
        ${icon(iconName, 17)}<span>${label}</span>
      </a>`).join("");
    $("#app").innerHTML = `
      <div class="app-shell">
        <header class="topnav">
          <div class="topnav-inner">
            <a class="topnav-brand" href="/dashboard" data-nav="dashboard" aria-label="CrackLib dashboard">
              <span class="logo-mark">CL</span>
              <span class="brand-copy"><span class="brand-name">CrackLib</span><span class="brand-tag">Control panel</span></span>
            </a>
            <nav class="topnav-links" aria-label="Primary navigation">${navHtml}</nav>
            <div class="topnav-actions">
              <span class="live-pill"><i></i>Online</span>
              <button class="icon-btn" data-refresh title="Refresh" aria-label="Refresh">${icon("refresh", 17)}</button>
              <div class="user-chip" title="${esc(user.username)}">
                <span class="avatar sm">${esc(initials(user.username))}</span>
                <span class="meta"><span class="name">${esc(user.username)}</span><span class="role">${user.role === "professor" ? "Professor" : "Member"}</span></span>
              </div>
              <button class="icon-btn logout-btn" data-logout title="Sign out" aria-label="Sign out">${icon("logout", 17)}</button>
            </div>
          </div>
        </header>
        <main class="content" id="view"></main>
        <footer class="site-foot"><span>CrackLib · Native library control</span><span class="row">${icon("lock", 12)} Secure by default</span></footer>
      </div>`;
    $$("[data-nav]").forEach((link) => {
      link.addEventListener("click", (event) => {
        event.preventDefault();
        navigate(link.dataset.nav);
      });
    });
    $("[data-logout]")?.addEventListener("click", doLogout);
    $("[data-refresh]")?.addEventListener("click", () => {
      routeFromPath();
      toast("Refreshed.", "info");
    });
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
    state.apps = [];
    state.keys = [];
    state.route = "dashboard";
    goToLogin({ remember: false });
    toast("Signed out.", "info");
  }

  function updateTopbar() {
    const route = state.route;
    const titles = {
      dashboard: "Dashboard",
      apps: "Apps",
      keys: "Keys",
      premium: "Premium",
      profile: "Profile",
      online: "Online Manage",
      admin: "Admin",
    };
    const title = titles[route] || titles.dashboard;
    $$(".nav-link[data-nav]").forEach((el) => {
      const active = el.dataset.nav === route;
      el.classList.toggle("active", active);
      if (active) el.setAttribute("aria-current", "page");
      else el.removeAttribute("aria-current");
    });
    document.title = `${title} · CrackLib`;
  }

  const ROUTES = {
    dashboard: { title: "Dashboard", render: renderDashboard },
    apps: { title: "Apps", render: renderApps },
    keys: { title: "Keys", render: renderKeys },
    premium: { title: "Premium", render: renderPremium },
    profile: { title: "Profile", render: renderProfile },
    online: { title: "Online Manage", render: renderOnline, admin: true },
    admin: { title: "Admin", render: renderAdmin, admin: true },
  };

  function currentAppRoute() {
    const hash = location.hash.replace(/^#\/?/, "").split("?")[0];
    if (ROUTES[hash]) return hash;
    const path = location.pathname.replace(/\/+$/, "") || "/";
    const route = path.slice(1);
    return ROUTES[route] ? route : null;
  }

  function currentRoute() {
    return currentAppRoute() || "dashboard";
  }

  function replacePath(path) {
    if (typeof history !== "undefined" && history.replaceState) {
      history.replaceState(null, "", path);
    }
  }

  function navigate(route, { replace = false } = {}) {
    if (!ROUTES[route]) route = "dashboard";
    const path = `/${route}`;
    if (typeof history !== "undefined" && history.pushState) {
      const same = location.pathname === path && !location.hash && !location.search;
      if (replace) history.replaceState(null, "", path);
      else if (!same) history.pushState(null, "", path);
    } else {
      location.hash = `#/${route}`;
    }
    routeFromPath();
  }

  function goToLogin({ remember = true } = {}) {
    state.authRedirect = remember ? currentAppRoute() : null;
    state.user = null;
    state.csrf = null;
    replacePath("/login");
    renderAuth();
  }

  function routeFromPath() {
    if (!state.user) return goToLogin();
    let route = currentRoute();
    if (ROUTES[route].admin && state.user.role !== "professor") route = "dashboard";
    state.route = route;
    const canonical = `/${route}`;
    if (location.pathname !== canonical || location.search || location.hash) replacePath(canonical);
    updateTopbar();
    const view = $("#view");
    if (!view) return;
    view.innerHTML = skeletonFor(route);
    ROUTES[route].render(view).catch((err) => renderError(view, err));
    window.scrollTo?.({ top: 0, behavior: "smooth" });
  }

  window.addEventListener("popstate", routeFromPath);
  window.addEventListener("hashchange", routeFromPath);
  window.addEventListener("scroll", () => {
    $(".topnav")?.classList.toggle("is-scrolled", (window.scrollY || 0) > 6);
  }, { passive: true });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && $("#modal-root")?.children.length) closeModal();
  });

  document.addEventListener("click", (event) => {
    const target = event.target?.closest?.("[data-dismiss-warning]");
    if (!target) return;
    state.adminWarningDismissed = true;
    target.closest(".banner")?.remove();
  });
