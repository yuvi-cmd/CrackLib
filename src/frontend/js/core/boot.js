// Application bootstrap.

  /* ------------------------------------------------------------------ */
  /* Boot                                                               */
  /* ------------------------------------------------------------------ */

  async function boot() {
    try {
      state.config = await api("/api/public/config");
    } catch (err) {
      $("#app").innerHTML = `<div class="boot-screen"><div class="boot-mark">!</div><p class="muted">Could not load configuration. ${esc(err.message)}</p></div>`;
      return;
    }
    try {
      const me = await api("/api/auth/me");
      state.user = me.user;
      state.csrf = me.csrf_token;
      location.hash = location.hash || "#/dashboard";
      renderShell();
      routeFromHash();
    } catch (err) {
      if (err.status === 401) renderAuth();
      else $("#app").innerHTML = `<div class="boot-screen"><div class="boot-mark">!</div><p class="muted">${esc(err.message)}</p></div>`;
    }
  }
