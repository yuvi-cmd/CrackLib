// Premium plans, usage and manual activation.

  /* ------------------------------------------------------------------ */
  /* Premium                                                            */
  /* ------------------------------------------------------------------ */

  function premiumPlans() {
    return state.config?.premium_plans?.length
      ? state.config.premium_plans
      : [
          { id: "premium-15d", days: 15, price_inr: 199, label: "15 days", tagline: "Short sprint" },
          { id: "premium-45d", days: 45, price_inr: 399, label: "45 days", tagline: "Best value" },
        ];
  }

  function premiumBadge(user) {
    if (!user?.premium) return '<span class="badge badge-muted">Free</span>';
    const label = user.role === "professor" ? "Professor" : "Premium";
    return `<span class="badge badge-accent">${label}</span>${user.premium_until ? `<div class="sub muted-2">${esc(fmtDate(user.premium_until))}</div>` : ""}`;
  }

  function premiumBanner(stats) {
    const premium = Boolean(stats?.premium);
    const professor = state.user?.role === "professor";
    const limit = stats?.app_limit ?? state.config?.free_app_limit ?? 3;
    const daily = stats?.daily_resolve_limit ?? state.config?.free_daily_resolve_limit ?? 3;
    if (premium) {
      return `<div class="premium-banner is-active">
        <div class="premium-banner-icon">${icon("crown", 19)}</div>
        <div class="grow"><div class="premium-banner-title">${professor ? "Professor access" : "Premium active"}</div><div class="premium-banner-sub">${professor ? "Unlimited apps and resolves, forever." : `Unlimited apps and resolves${stats?.premium_until ? ` until ${esc(fmtDate(stats.premium_until))}` : ""}.`}</div></div>
        <button class="btn btn-sm" data-nav="premium">${icon("crown", 13)} View plan</button>
      </div>`;
    }
    return `<div class="premium-banner">
      <div class="premium-banner-icon">${icon("crown", 19)}</div>
      <div class="grow"><div class="premium-banner-title">You're on the Free plan</div><div class="premium-banner-sub">${stats?.apps ?? 0}/${limit} apps · ${stats?.resolves_today ?? 0}/${daily} resolves today (IST). Upgrade for unlimited.</div></div>
      <button class="btn btn-sm btn-primary" data-nav="premium">${icon("rocket", 13)} Go Premium</button>
    </div>`;
  }

  function openTelegram() {
    const url = state.config?.premium_telegram_url || "https://t.me/Yuvicodes";
    if (typeof window !== "undefined" && typeof window.open === "function") {
      const opened = window.open(url, "_blank", "noopener,noreferrer");
      if (opened) return;
    }
    if (typeof location !== "undefined") location.href = url;
  }

  function openPremiumContact(plan = null) {
    const contact = state.config?.premium_contact || "Yuvicodes";
    const username = state.user?.username || "";
    openModal({
      title: "Activate Premium",
      subtitle: "Premium is activated manually by the professor.",
      body: `
        <div class="premium-contact-card">
          <div class="premium-contact-avatar">${icon("crown", 22)}</div>
          <div class="grow"><strong>@${esc(contact)}</strong><p>Message on Telegram with your username and plan.</p></div>
        </div>
        ${plan ? `<div class="detail-list" style="margin-top:16px">
          <div class="detail-row"><span class="k">Plan</span><span class="v">${esc(plan.label)} Premium</span></div>
          <div class="detail-row"><span class="k">Price</span><span class="v">₹${esc(plan.price_inr)}</span></div>
          <div class="detail-row"><span class="k">Access</span><span class="v">Unlimited apps + unlimited resolves</span></div>
        </div>` : ""}
        <div class="modal-section"><h4>Your username</h4><div class="copy-box"><code>${esc(username)}</code><button class="btn btn-sm" id="copy-premium-username">${icon("copy", 14)} Copy</button></div></div>
        <p class="muted" style="margin-top:14px;font-size:12px;line-height:1.65">Send the payment and your username on Telegram. The professor will grant Premium from <b>Admin → Users → Access premium</b>. Activation is manual, so allow a little time for a reply.</p>`,
      footer: `<button class="btn" data-close>Close</button><button class="btn btn-primary" id="open-telegram">${icon("external", 14)} Open Telegram</button>`,
      onMount(modal) {
        $("[data-close]", modal)?.addEventListener("click", () => closeModal());
        $("#open-telegram", modal)?.addEventListener("click", () => openTelegram());
        $("#copy-premium-username", modal)?.addEventListener("click", async () => {
          const ok = await copyText(username);
          toast(ok ? "Username copied." : "Could not copy username.", ok ? "success" : "error");
        });
      },
    });
  }

  async function renderPremium(view) {
    const data = await api("/api/me/overview");
    const s = data.stats;
    if (typeof s.premium === "boolean") {
      state.user.premium = s.premium;
      state.user.premium_until = s.premium_until || null;
    }
    const premium = Boolean(s.premium);
    const professor = state.user?.role === "professor";
    const plans = premiumPlans();
    const appLimit = s.app_limit ?? state.config?.free_app_limit ?? 3;
    const dailyLimit = s.daily_resolve_limit ?? state.config?.free_daily_resolve_limit ?? 3;
    const appPct = premium ? 100 : Math.min(100, Math.round((s.apps / Math.max(1, appLimit)) * 100));
    const resolvePct = premium ? 100 : Math.min(100, Math.round((s.resolves_today / Math.max(1, dailyLimit)) * 100));
    view.innerHTML = `
      <div class="page premium-page">
        <div class="premium-hero ${premium ? "is-active" : ""}">
          <div class="premium-hero-copy">
            <div class="premium-kicker">${icon("crown", 14)} CrackLib Premium</div>
            <h1 class="premium-title">${premium ? (professor ? "Professor access." : "You're unlimited.") : "Break every limit."}</h1>
            <p class="premium-sub">${premium
              ? (professor ? "Your professor account includes unlimited apps and unlimited .so resolves, forever." : `Unlimited apps and unlimited resolves${s.premium_until ? ` until ${esc(fmtDate(s.premium_until))}` : ""}. No daily caps. No counting.`)
              : `Free plan is capped at ${appLimit} apps and ${dailyLimit} resolves per IST day. Premium removes both limits.`}</p>
            ${professor ? "" : `<div class="premium-hero-actions">
              <button class="btn ${premium ? "" : "btn-primary"}" data-premium-contact>${icon("crown", 15)} ${premium ? "Extend Premium" : "Buy Premium"}</button>
              <button class="btn" data-premium-contact>${icon("ticket", 15)} Contact Admin</button>
            </div>`}
            ${premium ? `<div class="premium-active-pill">${icon("check", 13)} ${professor ? "Professor plan · never expires" : `Active until ${esc(fmtDate(s.premium_until))}`}</div>` : ""}
          </div>
          <div class="premium-hero-art" aria-hidden="true">
            <div class="premium-orbit"></div>
            <div class="premium-orb">${icon("crown", 34)}</div>
            <span class="premium-spark spark-a"></span><span class="premium-spark spark-b"></span><span class="premium-spark spark-c"></span>
          </div>
        </div>

        <div class="premium-usage-grid">
          <div class="premium-usage-card ${premium ? "is-unlimited" : ""}">
            <div class="premium-usage-head"><span>Apps</span>${icon("apps", 16)}</div>
            <div class="premium-usage-value">${premium ? "Unlimited" : `${s.apps}<span> / ${appLimit}</span>`}</div>
            <div class="progress"><span style="width:${appPct}%"></span></div>
            <p>${premium ? "Register as many packages as you need." : s.apps >= appLimit ? "Limit reached. Upgrade to add more apps." : `${Math.max(0, appLimit - s.apps)} app slot${appLimit - s.apps === 1 ? "" : "s"} left.`}</p>
          </div>
          <div class="premium-usage-card ${premium ? "is-unlimited" : ""}">
            <div class="premium-usage-head"><span>Resolves today</span>${icon("zap", 16)}</div>
            <div class="premium-usage-value">${premium ? "Unlimited" : `${s.resolves_today}<span> / ${dailyLimit}</span>`}</div>
            <div class="progress"><span style="width:${resolvePct}%"></span></div>
            <p>${premium ? "No daily request cap." : s.resolves_remaining > 0 ? `${s.resolves_remaining} resolve${s.resolves_remaining === 1 ? "" : "s"} left today (IST).` : "Daily limit reached. Resets at midnight IST."}</p>
          </div>
          <div class="premium-usage-card">
            <div class="premium-usage-head"><span>Current plan</span>${icon("shield", 16)}</div>
            <div class="premium-usage-value premium-plan-name">${professor ? "Professor" : premium ? "Premium" : "Free"}</div>
            <div class="premium-plan-line">${professor ? "Unlimited access" : premium ? `Expires ${esc(fmtDate(s.premium_until))}` : `${appLimit} apps · ${dailyLimit} resolves/day`}</div>
            <p>${premium ? "Thanks for supporting CrackLib." : "Upgrade for unlimited apps and resolves."}</p>
          </div>
        </div>

        ${professor ? `
          <div class="card premium-professor-card">
            <div class="card-body row" style="gap:14px;padding:22px">
              <div class="stat-icon">${icon("shield", 19)}</div>
              <div class="grow"><div class="premium-professor-title">Professor access is already unlimited</div><p class="muted" style="font-size:12px;line-height:1.6;margin-top:3px">You can grant Premium to any user from Admin → Users → Access premium.</p></div>
              <button class="btn btn-primary" data-nav="admin">${icon("users", 14)} Manage users</button>
            </div>
          </div>` : `
          <div class="premium-section-head"><div><div class="page-eyebrow">Plans</div><h2 class="premium-section-title">Choose your Premium pass</h2></div><span class="badge badge-accent">2 plans only</span></div>
          <div class="premium-plans">
            ${plans.map((plan) => `
              <div class="premium-plan ${plan.days === 45 ? "is-featured" : ""}">
                ${plan.days === 45 ? '<span class="premium-plan-badge">Best value</span>' : ""}
                <div class="premium-plan-top"><span class="premium-plan-label">${esc(plan.label)}</span>${icon("crown", 17)}</div>
                <div class="premium-plan-price"><span>₹</span>${esc(plan.price_inr)}</div>
                <div class="premium-plan-days">${esc(plan.days)} days of unlimited access</div>
                <ul class="premium-plan-list">
                  <li>${icon("check", 13)} Unlimited apps</li>
                  <li>${icon("check", 13)} Unlimited .so resolves</li>
                  <li>${icon("check", 13)} No IST daily cap</li>
                  <li>${icon("check", 13)} Priority manual support</li>
                </ul>
                <button class="btn ${plan.days === 45 ? "btn-primary" : ""} btn-block" data-premium-plan="${esc(plan.id)}">Choose ${esc(plan.label)}</button>
              </div>`).join("")}
          </div>
          <div class="premium-fineprint">${icon("info", 14)} <span>Payments are handled manually. Choose a plan, then contact <b>@${esc(state.config?.premium_contact || "Yuvicodes")}</b> on Telegram. The professor activates Premium from the admin panel.</span></div>`}
      </div>`;
    $$("[data-premium-contact]", view).forEach((btn) => btn.addEventListener("click", () => openPremiumContact()));
    $$("[data-premium-plan]", view).forEach((btn) => btn.addEventListener("click", () => {
      const plan = plans.find((item) => item.id === btn.dataset.premiumPlan);
      openPremiumContact(plan || null);
    }));
    $$("[data-nav]", view).forEach((btn) => btn.addEventListener("click", () => navigate(btn.dataset.nav)));
  }
