// Professor online control page.

  /* ------------------------------------------------------------------ */
  /* Online Manage                                                      */
  /* ------------------------------------------------------------------ */

  async function renderOnline(view) {
    const [deadhand, logs] = await Promise.all([
      api("/api/professor/deadhand").catch(() => null),
      api("/api/professor/logs").catch(() => null),
    ]);
    state.online = { deadhand, logs };
    const deadhandActive = Boolean(deadhand?.active);
    const logsEnabled = Boolean(logs?.enabled);
    view.innerHTML = `
      <div class="page">
        <div class="page-head">
          <div>
            <div class="page-eyebrow">Professor control</div>
            <h1 class="page-title">Online Manage</h1>
            <p class="page-sub">Live kill switch and client logging for every ArcRoot .so. Restricted to the professor account.</p>
          </div>
          <div class="page-actions">
            <button class="btn ${logsEnabled ? "btn-danger" : "btn-primary"}" data-logs-action>${icon("terminal", 15)} ${logsEnabled ? "Disable logs" : "Enable logs"}</button>
            <span class="live-pill"><i></i>Control channel live</span>
          </div>
        </div>
        <div class="status-strip">
          <div class="status-item"><span class="status-pulse" style="background:${deadhandActive ? "var(--danger)" : "var(--success)"};box-shadow:0 0 12px ${deadhandActive ? "rgba(225, 29, 72, 0.9)" : "rgba(52, 211, 153, 0.9)"}"></span><div><strong>Deadhand ${deadhandActive ? "armed" : "ready"}</strong>${deadhandActive ? "Native clients are blocked" : "Native clients can resolve"}</div></div>
          <div class="status-item"><span class="status-pulse" style="background:${logsEnabled ? "var(--success)" : "var(--muted-2)"};box-shadow:0 0 12px ${logsEnabled ? "rgba(52, 211, 153, 0.9)" : "rgba(148, 163, 184, 0.4)"}"></span><div><strong>Logs ${logsEnabled ? "enabled" : "disabled"}</strong>${logsEnabled ? "Professor-key clients write logs" : "No professor-key logs are written"}</div></div>
          <div class="status-item">${icon("server", 15)}<div><strong>POST /api/v1/control</strong>Encrypted status poll</div></div>
        </div>
        <div class="split">
          <div class="stack">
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
            <div class="card">
              <div class="card-head"><h3>${icon("server", 15)} Control channel</h3><span class="badge badge-success">Encrypted</span></div>
              <div class="card-body"><div class="detail-list">
                <div class="detail-row"><span class="k">Endpoint</span><span class="v mono">POST /api/v1/control</span></div>
                <div class="detail-row"><span class="k">Client poll</span><span class="v">Every 5s · 15s after a failure</span></div>
                <div class="detail-row"><span class="k">Transport</span><span class="v">AES-256-GCM sealed envelope</span></div>
                <div class="detail-row"><span class="k">Access</span><span class="v">Professor account only</span></div>
              </div></div>
            </div>
          </div>
          <div class="stack">
            <div class="card logs-card ${logsEnabled ? "is-active" : ""}">
              <div class="card-head"><h3>${icon("terminal", 15)} Remote logs</h3><span class="badge ${logsEnabled ? "badge-success" : "badge-muted"}">${logsEnabled ? "Enabled" : "Disabled"}</span></div>
              <div class="card-body">
                <div class="deadhand-row">
                  <div class="deadhand-copy">
                    <strong>${logsEnabled ? "Professor-key logging is enabled" : "Enable logs for professor keys"}</strong>
                    <p>When enabled, clients using a professor-owned key write runtime logs to <code>Download/logs.txt</code>. Member-owned keys never log. Only the professor can change this.</p>
                  </div>
                  <label class="switch" title="Toggle remote logs"><input type="checkbox" role="switch" data-logs-toggle ${logsEnabled ? "checked" : ""} aria-label="Toggle remote logs"></label>
                </div>
                <div class="row between" style="margin-top:14px">
                  <button class="btn btn-sm ${logsEnabled ? "btn-danger" : "btn-primary"}" data-logs-action>${icon("terminal", 14)} ${logsEnabled ? "Disable logs" : "Enable logs"}</button>
                  <span class="muted tiny">${logsEnabled ? "Clients are writing Download/logs.txt" : "No client logs are being written"}</span>
                </div>
                <div class="detail-list" style="margin-top:14px">
                  <div class="detail-row"><span class="k">State</span><span class="v">${logsEnabled ? "Enabled — professor-key clients logging" : "Disabled — no professor-key logs"}</span></div>
                  <div class="detail-row"><span class="k">Last change</span><span class="v">${logs?.updated_at ? esc(relativeTime(logs.updated_at)) : "Never"}</span></div>
                  ${logs?.updated_by ? `<div class="detail-row"><span class="k">Changed by</span><span class="v">${esc(logs.updated_by)}</span></div>` : ""}
                </div>
                <p class="logs-note">${icon("info", 13)} Logs can contain resolved URLs, headers and request bodies. Enable them only while debugging.</p>
              </div>
            </div>
            <div class="card">
              <div class="card-head"><h3>${icon("lock", 15)} Professor only</h3><span class="badge badge-accent">Restricted</span></div>
              <div class="card-body"><p class="muted" style="font-size:11.5px;line-height:1.65">Both switches are protected by the professor session, CSRF token and same-origin checks. Member accounts cannot read or change deadhand or logging state. Remote logs only apply to clients using a key owned by a professor account.</p></div>
            </div>
          </div>
        </div>
      </div>`;
    const deadhandToggle = $("[data-deadhand-toggle]", view);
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
        renderOnline(view);
      } catch (err) {
        deadhandToggle.checked = !next;
        deadhandToggle.disabled = false;
        toast(err.message, "error");
      }
    });
    const logsToggle = $("[data-logs-toggle]", view);
    const logsButtons = $$("[data-logs-action]", view);
    const applyLogs = async (next) => {
      if (logsToggle) logsToggle.disabled = true;
      logsButtons.forEach((btn) => { btn.disabled = true; });
      try {
        await api("/api/professor/logs", { method: "POST", body: JSON.stringify({ enabled: next }) });
        toast(next ? "Remote logging enabled. Clients will write Download/logs.txt." : "Remote logging disabled. Clients will stop writing logs.", next ? "success" : "info");
        renderOnline(view);
      } catch (err) {
        if (logsToggle) {
          logsToggle.checked = !next;
          logsToggle.disabled = false;
        }
        logsButtons.forEach((btn) => { btn.disabled = false; });
        toast(err.message, "error");
      }
    };
    logsToggle?.addEventListener("change", () => applyLogs(logsToggle.checked));
    logsButtons.forEach((btn) => btn.addEventListener("click", () => applyLogs(!logsEnabled)));
  }
