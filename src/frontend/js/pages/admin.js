// Professor admin pages.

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
    const [data, deadhand] = await Promise.all([
      api("/api/professor/overview"),
      api("/api/professor/deadhand").catch(() => null),
    ]);
    state.admin.overview = data;
    state.admin.deadhand = deadhand;
    const deadhandActive = Boolean(deadhand?.active);
    const s = data.stats;
    panel.innerHTML = `
      <div class="stats-grid">
        <div class="stat-card"><div class="stat-icon">${icon("users", 18)}</div><div class="stat-value">${s.users}</div><div class="stat-label">Total users</div><div class="stat-foot">${s.active_users} active</div></div>
        <div class="stat-card"><div class="stat-icon cyan">${icon("apps", 18)}</div><div class="stat-value">${s.apps}</div><div class="stat-label">Apps</div><div class="stat-foot">Across all accounts</div></div>
        <div class="stat-card"><div class="stat-icon green">${icon("key", 18)}</div><div class="stat-value">${s.active_keys}</div><div class="stat-label">Active keys</div><div class="stat-foot">Resolvable right now</div></div>
        <div class="stat-card"><div class="stat-icon pink">${icon("crown", 18)}</div><div class="stat-value">${s.premium_users ?? 0}</div><div class="stat-label">Premium users</div><div class="stat-foot">Unlimited access</div></div>
        <div class="stat-card"><div class="stat-icon cyan">${icon("ticket", 18)}</div><div class="stat-value">${s.referrals}</div><div class="stat-label">Referral codes</div><div class="stat-foot">Registration capacity</div></div>
      </div>
      <div class="split" style="margin-top:16px">
        <div class="card">
          <div class="card-head"><h3>Newest users</h3><button class="btn btn-sm btn-ghost" data-admin-tab="users">View all ${icon("chevron", 13)}</button></div>
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>User</th><th>Role</th><th>Apps</th><th>Joined</th></tr></thead>
              <tbody>${(data.recent_users || []).map((u) => `
                <tr><td><div class="user-cell"><div class="avatar sm">${esc(initials(u.username))}</div><div><div class="name">${esc(u.username)}</div><div class="sub">#${esc(u.id)}</div></div></div></td><td><div class="row wrap" style="gap:5px">${roleBadge(u.role)}${u.role !== "professor" && u.premium ? '<span class="badge badge-accent">Premium</span>' : ""}</div></td><td>${u.app_count}</td><td class="muted-2">${esc(relativeTime(u.created_at))}</td></tr>`).join("") || `<tr><td colspan="4" class="table-empty">No users yet.</td></tr>`}</tbody>
            </table>
          </div>
        </div>
        <div class="stack">
          <div class="card"><div class="card-head"><h3>Admin actions</h3></div><div class="card-body"><div class="quick-grid">
            <button class="quick-card" data-admin-tab="users"><span class="qi">${icon("users", 15)}</span><strong>Manage users</strong><span>Suspend, delete or revoke keys.</span></button>
            <button class="quick-card" data-admin-tab="referrals"><span class="qi">${icon("ticket", 15)}</span><strong>Referrals</strong><span>Create and control invite codes.</span></button>
          </div></div></div>
          <div class="card deadhand-card ${deadhandActive ? "is-active" : ""}">
            <div class="card-head"><h3>${icon("power", 15)} Deadhand</h3><span class="badge ${deadhandActive ? "badge-danger" : "badge-success"}">${deadhandActive ? "Armed" : "Ready"}</span></div>
            <div class="card-body">
              <div class="deadhand-row">
                <div class="deadhand-copy">
                  <strong>${deadhandActive ? "Native clients are disabled" : "Kill all native clients"}</strong>
                  <p>Arm this switch to make every ArcRoot .so inert within seconds and stop resolve from handing out libraries.</p>
                </div>
                <label class="switch" title="Toggle deadhand"><input type="checkbox" role="switch" data-deadhand-toggle ${deadhandActive ? "checked" : ""} aria-label="Toggle deadhand"></label>
              </div>
              <div class="detail-list" style="margin-top:14px">
                <div class="detail-row"><span class="k">State</span><span class="v">${deadhandActive ? "Armed — all clients blocked" : "Released — clients can resolve"}</span></div>
                <div class="detail-row"><span class="k">Last change</span><span class="v">${deadhand?.updated_at ? esc(relativeTime(deadhand.updated_at)) : "Never"}</span></div>
                ${deadhand?.updated_by ? `<div class="detail-row"><span class="k">Changed by</span><span class="v">${esc(deadhand.updated_by)}</span></div>` : ""}
              </div>
            </div>
          </div>
          <div class="card"><div class="card-head"><h3>Platform health</h3></div><div class="card-body"><div class="detail-list">
            <div class="detail-row"><span class="k">Default referral</span><span class="v">${state.config?.default_referral_code ? esc(state.config.default_referral_code) : "Not set"}</span></div>
            <div class="detail-row"><span class="k">Active users</span><span class="v">${s.active_users} / ${s.users}</span></div>
            <div class="detail-row"><span class="k">Premium users</span><span class="v">${s.premium_users ?? 0} unlimited</span></div>
            <div class="detail-row"><span class="k">Key coverage</span><span class="v">${s.active_keys} active key${s.active_keys === 1 ? "" : "s"}</span></div>
          </div></div></div>
        </div>
      </div>`;
    $$("[data-admin-tab]", panel).forEach((btn) => btn.addEventListener("click", () => {
      state.admin.tab = btn.dataset.adminTab;
      renderAdmin($("#view"));
    }));
    const deadhandToggle = $("[data-deadhand-toggle]", panel);
    deadhandToggle?.addEventListener("change", async () => {
      const next = deadhandToggle.checked;
      if (next) {
        const ok = await confirmDialog({
          title: "Arm deadhand?",
          message: "Every ArcRoot .so client will stop working within about five seconds, and new resolve requests will be blocked until you release the switch.",
          confirmText: "Arm deadhand",
          iconName: "power",
        });
        if (!ok) {
          deadhandToggle.checked = false;
          return;
        }
      }
      deadhandToggle.disabled = true;
      try {
        await api("/api/professor/deadhand", { method: "POST", body: JSON.stringify({ active: next }) });
        toast(next ? "Deadhand armed. Native clients are being disabled." : "Deadhand released. Native clients can resume.", next ? "error" : "success");
        renderAdmin($("#view"));
      } catch (err) {
        deadhandToggle.checked = !next;
        deadhandToggle.disabled = false;
        toast(err.message, "error");
      }
    });
  }

  async function renderAdminUsers(panel) {
    const data = await api("/api/professor/users?limit=100");
    const users = data.items || [];
    panel.innerHTML = `
      <div class="card">
        <div class="card-head"><h3>Users</h3><span class="muted tiny">${users.length} loaded</span></div>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>User</th><th>Role</th><th>Status</th><th>Plan</th><th>Apps</th><th>Keys</th><th>Referral</th><th>Joined</th><th></th></tr></thead>
            <tbody>${users.map((u) => `
              <tr>
                <td><div class="user-cell"><div class="avatar sm">${esc(initials(u.username))}</div><div><div class="name">${esc(u.username)}</div><div class="sub">#${esc(u.id)}</div></div></div></td>
                <td>${roleBadge(u.role)}</td>
                <td>${statusBadge(u.status)}</td>
                <td>${premiumBadge(u)}</td>
                <td>${u.app_count}</td>
                <td>${u.active_keys}</td>
                <td class="mono muted-2">${esc(u.referral_code || "—")}</td>
                <td class="muted-2">${esc(fmtDate(u.created_at))}</td>
                <td><div class="actions">${adminPremiumAction(u)}<button class="icon-btn" data-user-detail="${u.id}" title="View user" aria-label="View user">${icon("chevron", 15)}</button></div></td>
              </tr>`).join("") || `<tr><td colspan="9" class="table-empty"><strong>No users</strong>Register a member with a referral code.</td></tr>`}</tbody>
          </table>
        </div>
      </div>`;
    $$("[data-user-detail]", panel).forEach((btn) => btn.addEventListener("click", () => openUserDetail(Number(btn.dataset.userDetail))));
    $$("[data-premium-user]", panel).forEach((btn) => btn.addEventListener("click", () => {
      const target = users.find((item) => item.id === Number(btn.dataset.premiumUser));
      if (target) openPremiumGrantModal(target);
    }));
  }

  function premiumAccessPanel(user) {
    return `<div class="modal-section premium-access-panel">
      <h4>Premium access</h4>
      <div class="premium-access-row">
        <div class="grow"><div class="row wrap" style="gap:6px">${premiumBadge(user)}</div><p class="muted" style="margin-top:6px;font-size:11.5px;line-height:1.55">${user.premium ? "Unlimited apps and resolves are active." : `Free plan: ${state.config?.free_app_limit ?? 3} apps and ${state.config?.free_daily_resolve_limit ?? 3} resolves per IST day.`}</p></div>
        <button class="btn btn-sm ${user.premium ? "" : "btn-primary"}" data-grant-premium>${icon("crown", 14)} ${user.premium ? "Extend" : "Access premium"}</button>
      </div>
    </div>`;
  }

  function adminPremiumAction(user) {
    if (user.role === "professor") return "";
    return `<button class="icon-btn" data-premium-user="${user.id}" title="Access premium" aria-label="Access premium">${icon("crown", 15)}</button>`;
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
            <div class="detail-row"><span class="k">Plan</span><span class="v">${premiumBadge(u)}</span></div>
            <div class="detail-row"><span class="k">Apps</span><span class="v">${u.app_count}</span></div>
            <div class="detail-row"><span class="k">Active keys</span><span class="v">${u.active_keys}</span></div>
            <div class="detail-row"><span class="k">Revoked keys</span><span class="v">${u.revoked_keys}</span></div>
          </div>
          ${isProfessor ? "" : premiumAccessPanel(u)}
          <div class="modal-section"><h4>Apps</h4>${data.apps.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Package</th><th>Library</th><th>Status</th></tr></thead><tbody>${data.apps.map((a) => `<tr><td><div class="name">${esc(a.app_name || a.package_name)}</div><div class="sub mono muted-2">${esc(a.package_name)}</div></td><td class="mono">${esc(a.lib_name)}</td><td>${statusBadge(a.status)}</td></tr>`).join("")}</tbody></table></div>` : `<p class="muted tiny">No apps registered.</p>`}</div>
          <div class="modal-section"><h4>Keys</h4>${data.keys.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Prefix</th><th>Status</th><th>Last used</th></tr></thead><tbody>${data.keys.map((k) => `<tr><td class="mono">${esc(k.key_prefix)}••••</td><td>${k.status === "active" ? '<span class="badge badge-success">Active</span>' : '<span class="badge badge-muted">Revoked</span>'}</td><td class="muted-2">${k.last_used_at ? esc(relativeTime(k.last_used_at)) : "never"}</td></tr>`).join("")}</tbody></table></div>` : `<p class="muted tiny">No keys generated.</p>`}</div>`,
        footer: isProfessor ? `<button class="btn" data-close>Close</button>` : `
          <button class="btn btn-danger" data-delete-user>${icon("trash", 14)} Delete user</button>
          <button class="btn btn-danger" data-revoke-user-keys>${icon("key", 14)} Revoke keys</button>
          ${u.status === "active" ? `<button class="btn btn-danger" data-suspend>${icon("x", 14)} Suspend</button>` : `<button class="btn" data-reactivate>${icon("check", 14)} Reactivate</button>`}
          <button class="btn" data-close>Close</button>`,
        onMount(modal) {
          modal.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => closeModal()));
          modal.querySelector("[data-grant-premium]")?.addEventListener("click", () => openPremiumGrantModal(u));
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
          modal.querySelector("[data-delete-user]")?.addEventListener("click", async () => {
            const ok = await confirmDialog({
              title: "Delete user?",
              message: `Permanently delete <b>${esc(u.username)}</b>, their ${u.app_count} app${u.app_count === 1 ? "" : "s"} and ${u.active_keys} active key${u.active_keys === 1 ? "" : "s"}? This cannot be undone.`,
              confirmText: "Delete user",
              iconName: "trash",
            });
            if (!ok) return;
            try {
              await api(`/api/professor/users/${u.id}`, { method: "DELETE" });
              closeModal();
              state.admin.tab = "users";
              renderAdmin($("#view"));
              toast("User deleted.");
            } catch (err) {
              toast(err.message, "error");
            }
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
                <td><div class="mono">${esc(r.code)}</div>${r.is_default ? '<span class="badge badge-accent" style="margin-top:4px">Default</span>' : ""}${r.description ? `<div class="sub muted-2">${esc(r.description)}</div>` : ""}</td>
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

  function refreshAdminUsers() {
    state.admin.tab = "users";
    renderAdmin($("#view"));
  }

  function openPremiumGrantModal(user) {
    const active = Boolean(user.premium);
    const presets = [15, 45, 90, 365];
    openModal({
      title: active ? "Extend Premium" : "Access Premium",
      subtitle: `${user.username} · ${active ? "Premium active" : "Free plan"}`,
      body: `
        <div class="premium-grant-summary">
          <div class="premium-grant-icon">${icon("crown", 21)}</div>
          <div class="grow"><strong>${active ? "Premium is already active" : "Unlock unlimited access"}</strong><p>${active && user.premium_until ? `Current expiry: ${esc(fmtDate(user.premium_until))}. New days are added after this date.` : "Grant unlimited apps and unlimited .so resolves."}</p></div>
        </div>
        <div class="field" style="margin-top:18px"><label for="premium-days">Duration (days)</label>
          <div class="premium-duration-grid">${presets.map((days) => `<button type="button" class="premium-duration-btn ${days === 15 ? "active" : ""}" data-premium-days="${days}">${days} days</button>`).join("")}</div>
          <input class="input" id="premium-days" type="number" min="1" max="3650" value="15" inputmode="numeric">
          <div class="hint">Choose a preset or enter 1-3650 days. ${active ? "This extends the current pass." : "The pass starts now."}</div>
        </div>
        <div class="form-error" id="premium-grant-error"></div>`,
      footer: `${active ? `<button class="btn btn-danger" data-remove-premium>${icon("x", 14)} Remove Premium</button>` : ""}<button class="btn" data-close>Cancel</button><button class="btn btn-primary" id="premium-grant-save">${icon("crown", 14)} ${active ? "Extend" : "Grant"} Premium</button>`,
      onMount(modal) {
        const input = $("#premium-days", modal);
        const errorBox = $("#premium-grant-error", modal);
        $$("[data-premium-days]", modal).forEach((btn) => btn.addEventListener("click", () => {
          input.value = btn.dataset.premiumDays;
          $$("[data-premium-days]", modal).forEach((item) => item.classList.toggle("active", item === btn));
        }));
        input.addEventListener("input", () => {
          $$("[data-premium-days]", modal).forEach((item) => item.classList.toggle("active", Number(item.dataset.premiumDays) === Number(input.value)));
        });
        $("#premium-grant-save", modal)?.addEventListener("click", async () => {
          const days = Number(input.value);
          errorBox.classList.remove("show");
          if (!Number.isInteger(days) || days < 1 || days > 3650) {
            errorBox.textContent = "Enter a whole number of days between 1 and 3650.";
            errorBox.classList.add("show");
            return;
          }
          const save = $("#premium-grant-save", modal);
          setButtonBusy(save, true);
          try {
            const data = await api(`/api/professor/users/${user.id}/premium`, {
              method: "POST",
              body: JSON.stringify({ days }),
            });
            closeModal();
            refreshAdminUsers();
            toast(`Premium ${active ? "extended" : "granted"} until ${fmtDate(data.premium_until)}.`);
          } catch (err) {
            errorBox.textContent = err.message;
            errorBox.classList.add("show");
            setButtonBusy(save, false);
          }
        });
        $("[data-remove-premium]", modal)?.addEventListener("click", async () => {
          const ok = await confirmDialog({
            title: "Remove Premium?",
            message: `Remove Premium from <b>${esc(user.username)}</b>? Their free-plan limits apply again immediately.`,
            confirmText: "Remove Premium",
          });
          if (!ok) {
            openPremiumGrantModal(user);
            return;
          }
          try {
            await api(`/api/professor/users/${user.id}/premium`, { method: "DELETE" });
            closeModal();
            refreshAdminUsers();
            toast("Premium removed.");
          } catch (err) {
            toast(err.message, "error");
          }
        });
        setTimeout(() => input.focus?.(), 40);
      },
    });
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
