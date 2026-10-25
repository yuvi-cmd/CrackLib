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
      renderShell();
      routeFromPath();
    } catch (err) {
      if (err.status === 401) goToLogin();
      else $("#app").innerHTML = `<div class="boot-screen"><div class="boot-mark">!</div><p class="muted">${esc(err.message)}</p></div>`;
    }
  }
