// Keys page and key generation.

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
