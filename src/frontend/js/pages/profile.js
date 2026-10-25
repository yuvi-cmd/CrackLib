// Profile page.

  /* ------------------------------------------------------------------ */
  /* Profile                                                            */
  /* ------------------------------------------------------------------ */

  async function renderProfile(view) {
    const data = state.user;
    let stats = null;
    try {
      stats = (await api("/api/me/overview")).stats;
      if (stats && typeof stats.premium === "boolean") {
        state.user.premium = stats.premium;
        state.user.premium_until = stats.premium_until || null;
      }
    } catch { /* ignore */ }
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
                <div class="grow"><div style="font-size:20px;font-weight:720;letter-spacing:-.04em">${esc(data.username)}</div><div class="row" style="margin-top:6px">${roleBadge(data.role)} ${statusBadge(data.status || "active")} ${data.role === "professor" ? "" : stats?.premium ? '<span class="badge badge-accent">Premium</span>' : '<span class="badge badge-muted">Free</span>'}</div></div>
              </div>
              <div class="card-body" style="padding-top:0">
                <div class="detail-list">
                  <div class="detail-row"><span class="k">Username</span><span class="v">${esc(data.username)}</span></div>
                  <div class="detail-row"><span class="k">Role</span><span class="v">${data.role === "professor" ? "Professor" : "Member"}</span></div>
                  <div class="detail-row"><span class="k">Plan</span><span class="v">${stats?.premium ? (data.role === "professor" ? "Professor · unlimited" : `Premium until ${esc(fmtDate(stats.premium_until))}`) : "Free · limited"}</span></div>
                  <div class="detail-row"><span class="k">Member since</span><span class="v">${esc(fmtDate(data.created_at))}</span></div>
                  <div class="detail-row"><span class="k">Account ID</span><span class="v mono">#${esc(data.id)}</span></div>
                </div>
              </div>
            </div>
            <div class="card">
              <div class="card-head"><h3>Security</h3><span class="badge badge-success">Protected</span></div>
              <div class="card-body">
                <form id="password-form" class="auth-form" novalidate>
                  <div class="field"><label for="current-password">Current password</label><input class="input" id="current-password" name="current_password" type="password" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" required></div>
                  <div class="form-grid">
                    <div class="field"><label for="new-password">New password</label><input class="input" id="new-password" name="new_password" type="password" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" required><div class="hint">8+ characters with a letter and a number.</div></div>
                    <div class="field"><label for="confirm-password">Confirm new password</label><input class="input" id="confirm-password" name="confirm_password" type="password" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" required></div>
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
                  <div class="detail-row"><span class="k">Plan</span><span class="v">${data.role === "professor" ? '<span class="badge badge-accent">Professor</span>' : stats?.premium ? '<span class="badge badge-accent">Premium</span>' : '<span class="badge badge-muted">Free</span>'}</span></div>
                  <div class="detail-row"><span class="k">Apps</span><span class="v">${stats ? `${stats.apps}${stats.app_limit ? ` / ${stats.app_limit}` : " · unlimited"}` : "—"}</span></div>
                  <div class="detail-row"><span class="k">Resolves today</span><span class="v">${stats ? (stats.premium ? "Unlimited" : `${stats.resolves_today} / ${stats.daily_resolve_limit}`) : "—"}</span></div>
                  <div class="detail-row"><span class="k">Active keys</span><span class="v">${stats ? `${stats.active_keys} / ${stats.max_active_keys}` : "—"}</span></div>
                </div>
                <button class="btn ${stats?.premium ? "" : "btn-primary"} btn-block" style="margin-top:14px" data-nav="premium">${icon("crown", 14)} ${stats?.premium ? "View Premium" : "Upgrade to Premium"}</button>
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
      navigate(btn.dataset.nav);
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
