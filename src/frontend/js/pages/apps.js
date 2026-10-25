// Apps page and app editor modal.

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
    const premium = Boolean(state.user?.premium || state.user?.role === "professor");
    const appLimit = premium ? null : state.config?.free_app_limit ?? 3;
    const atLimit = appLimit !== null && state.apps.length >= appLimit;
    view.innerHTML = `
      <div class="page">
        <div class="page-head">
          <div><div class="page-eyebrow">Workspace</div><h1 class="page-title">Apps</h1><p class="page-sub">Register a package and point it at the native library the client should load.</p></div>
          <div class="page-actions">${atLimit
            ? `<button class="btn btn-primary" data-nav="premium">${icon("crown", 15)} Upgrade for more apps</button>`
            : `<button class="btn btn-primary" data-new-app>${icon("plus", 15)} Add app</button>`}</div>
        </div>
        <div class="toolbar">
          <div class="search">${icon("search", 16)}<input class="input" id="app-search" placeholder="Search package or app name…" autocomplete="off"></div>
          <span class="muted tiny" id="app-count">${state.apps.length}${appLimit !== null ? ` / ${appLimit}` : ""} app${state.apps.length === 1 ? "" : "s"}${premium ? " · unlimited" : ""}</span>
        </div>
        ${atLimit ? `<div class="premium-inline-note">${icon("crown", 15)}<span>Free plan app limit reached. <b>Upgrade to Premium</b> for unlimited apps.</span><button class="btn btn-sm btn-primary" data-nav="premium">Go Premium</button></div>` : ""}
        <div id="apps-list"></div>
      </div>`;
    const list = $("#apps-list");
    const search = $("#app-search");
    const paint = (query = "") => {
      const q = query.trim().toLowerCase();
      const items = q
        ? state.apps.filter((app) => `${app.app_name || ""} ${app.package_name}`.toLowerCase().includes(q))
        : state.apps;
      $("#app-count").textContent = `${items.length}${appLimit !== null ? ` / ${appLimit}` : ""} app${items.length === 1 ? "" : "s"}${premium ? " · unlimited" : ""}`;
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
    $("[data-new-app]", view)?.addEventListener("click", () => openAppModal());
    $$("[data-nav]", view).forEach((btn) => btn.addEventListener("click", () => navigate(btn.dataset.nav)));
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
        routeFromPath();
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
            routeFromPath();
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
