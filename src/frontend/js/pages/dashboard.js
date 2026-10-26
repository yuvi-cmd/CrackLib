// Dashboard page.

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
    if (typeof s.premium === "boolean") {
      state.user.premium = s.premium;
      state.user.premium_until = s.premium_until || null;
    }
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
        ${premiumBanner(s)}
        <div class="status-strip">
          <div class="status-item"><span class="status-pulse"></span><div><strong>Resolver online</strong><span>Edge worker · D1</span></div></div>
          <div class="status-item">${icon("shield", 15)}<div><strong>Keys protected</strong><span>Encrypted at rest</span></div></div>
          <div class="status-item">${icon("fingerprint", 15)}<div><strong>Session secure</strong><span>HttpOnly · SameSite</span></div></div>
        </div>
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
                  ${state.user?.role === "professor" ? `
                  <button class="quick-card" data-nav="online"><span class="qi">${icon("activity", 15)}</span><strong>Online Manage</strong><span>Deadhand kill switch and remote logs.</span></button>
                  <button class="quick-card" data-nav="admin"><span class="qi">${icon("shield", 15)}</span><strong>Admin panel</strong><span>Users, referrals and premium grants.</span></button>` : ""}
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
    $$("[data-nav]", view).forEach((btn) => btn.addEventListener("click", () => { navigate(btn.dataset.nav); }));
  }

  function bindCommonActions(view) {
    $$("[data-action='new-app']", view).forEach((btn) => btn.addEventListener("click", () => openAppModal()));
    $$("[data-action='new-key']", view).forEach((btn) => btn.addEventListener("click", () => generateKey()));
  }
