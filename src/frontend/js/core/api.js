// API client and form request helpers.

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
