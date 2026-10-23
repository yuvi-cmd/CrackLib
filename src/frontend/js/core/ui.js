// Toasts, modals, skeletons and error views.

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
