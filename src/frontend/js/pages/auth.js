// Login and registration page.

  /* ------------------------------------------------------------------ */
  /* Auth                                                               */
  /* ------------------------------------------------------------------ */

  function renderAuth(mode = "login") {
    state.user = null;
    state.csrf = null;
    document.title = "CrackLib · Sign in";
    const referral = state.config?.default_referral_code || "";
    const isLogin = mode === "login";
    $("#app").innerHTML = `
      <div class="auth-shell">
        <section class="auth-brand">
          <div class="brand-row">
            <div class="logo-mark">CL</div>
            <div><div class="brand-name">CrackLib</div><div class="brand-tag">Native library cloud</div></div>
          </div>
          <div class="auth-copy">
            <div class="auth-kicker"><i></i> Premium control panel</div>
            <h1 class="auth-title">Your apps.<br><span>Your libraries.</span><br>One panel.</h1>
            <p class="auth-sub">Register a package, point it at a native library and issue a key. CrackLib resolves the right config for every request — instantly.</p>
            <div class="auth-points">
              <div class="auth-point"><span class="tick">${icon("check", 13)}</span><span>Per-app library mapping with package-level control.</span></div>
              <div class="auth-point"><span class="tick">${icon("check", 13)}</span><span>Two active keys per account, copyable at any time.</span></div>
              <div class="auth-point"><span class="tick">${icon("check", 13)}</span><span>Professor tools for users, referrals and audit history.</span></div>
            </div>
            <div class="auth-preview">
              <div class="preview-top"><span class="dots"><i></i><i></i><i></i></span><span>resolve · edge</span></div>
              <pre><span class="k">POST</span> /api/v1/resolve
{ <span class="s">"pkg"</span>: <span class="s">"com.example.game"</span> }
<span class="ok">200 OK</span> · libarc.so → ready</pre>
            </div>
          </div>
          <div class="auth-foot">CrackLib · Built for speed, privacy and clean mobile workflows.</div>
        </section>
        <section class="auth-panel">
          <div class="auth-card">
            <h2>${isLogin ? "Welcome back" : "Create your account"}</h2>
            <p class="sub">${isLogin ? "Sign in to manage your apps and keys." : "Use the referral code from your professor."}</p>
            <div class="auth-tabs">
              <button class="auth-tab ${isLogin ? "active" : ""}" data-auth-tab="login">Sign in</button>
              <button class="auth-tab ${!isLogin ? "active" : ""}" data-auth-tab="register">Register</button>
            </div>
            <form class="auth-form" id="auth-form" novalidate>
              <div class="field">
                <label for="auth-username">Username</label>
                <input class="input" id="auth-username" name="username" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="your_username" maxlength="24" required>
              </div>
              <div class="field">
                <label for="auth-password">Password</label>
                <input class="input" id="auth-password" name="password" type="password" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="At least 8 characters" maxlength="128" required>
              </div>
              ${isLogin ? "" : `
                <div class="field">
                  <label for="auth-referral">Referral code</label>
                  <input class="input" id="auth-referral" name="referral_code" placeholder="ARC-XXXXXX" value="${esc(referral)}" autocomplete="off" maxlength="64" required>
                  <div class="hint">${state.config?.default_referral_valid ? `Default code <b>${esc(referral)}</b> is active and prefilled.` : "Ask your professor for a valid referral code."}</div>
                </div>`}
              <div class="form-error" id="auth-error"></div>
              <button class="btn btn-primary btn-block" type="submit" id="auth-submit">${isLogin ? "Sign in" : "Create account"} ${icon("chevron", 15)}</button>
            </form>
            <div class="auth-note">${isLogin ? `First run? The bootstrap account is <b>admin</b> / <b>admin123</b>. Change the password immediately.` : `Registration is limited by referral capacity. Never share your password.`}</div>
          </div>
        </section>
      </div>`;
    $$("[data-auth-tab]").forEach((btn) => {
      btn.addEventListener("click", () => renderAuth(btn.dataset.authTab));
    });
    const form = $("#auth-form");
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const submit = $("#auth-submit");
      const errorBox = $("#auth-error");
      errorBox.classList.remove("show");
      const payload = {
        username: fieldValue(form, "username"),
        password: fieldRaw(form, "password"),
      };
      if (!payload.username || !payload.password) {
        showFormError(form, "Enter your username and password.");
        return;
      }
      if (!isLogin) {
        payload.referral_code = fieldValue(form, "referral_code").toUpperCase();
        if (!payload.referral_code) {
          showFormError(form, "A referral code is required.");
          return;
        }
      }
      setButtonBusy(submit, true);
      try {
        const data = await api(`/api/auth/${isLogin ? "login" : "register"}`, {
          method: "POST",
          body: JSON.stringify(payload),
        });
        state.user = data.user;
        state.csrf = data.csrf_token;
        api("/api/public/config").then((cfg) => { state.config = cfg; }).catch(() => {});
        const next = state.authRedirect && ROUTES[state.authRedirect] ? state.authRedirect : "dashboard";
        state.authRedirect = null;
        renderShell();
        navigate(next, { replace: true });
        toast(isLogin ? `Welcome back, ${data.user.username}.` : "Account created. You are signed in.");
      } catch (err) {
        showFormError(form, err.message);
        field(form, "password")?.focus?.();
      } finally {
        setButtonBusy(submit, false);
      }
    });
    setTimeout(() => $("#auth-username")?.focus?.(), 30);
  }
