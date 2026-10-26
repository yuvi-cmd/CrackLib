// Status, role and audit action badges.

  function statusBadge(status) {
    const cls = status === "active" ? "success" : status === "suspended" ? "danger" : "muted";
    return `<span class="badge badge-${cls}">${esc(status)}</span>`;
  }

  function roleBadge(role) {
    return `<span class="badge ${role === "professor" ? "badge-accent" : "badge-muted"}">${role === "professor" ? "Professor" : "User"}</span>`;
  }

  const ACTION_LABELS = {
    login: "Signed in",
    "login.failed": "Failed sign-in",
    logout: "Signed out",
    register: "Account created",
    "app.create": "App added",
    "app.update": "App updated",
    "app.delete": "App deleted",
    "key.create": "Key generated",
    "key.copy": "Key copied",
    "key.revoke": "Key revoked",
    "key.delete": "Key deleted",
    "password.change": "Password changed",
    "professor.bootstrap": "Professor created",
    "professor.setup": "Professor set up",
    "user.suspend": "User suspended",
    "user.reactivate": "User reactivated",
    "user.revoke_keys": "User keys revoked",
    "user.delete": "User deleted",
    "deadhand.enable": "Deadhand armed",
    "deadhand.disable": "Deadhand released",
    "logs.enable": "Remote logs enabled",
    "logs.disable": "Remote logs disabled",
    "referral.create": "Referral created",
    "referral.update": "Referral updated",
    "referral.enable": "Referral enabled",
    "referral.disable": "Referral disabled",
    "referral.revoke": "Referral revoked",
    "referral.default": "Default referral set",
    "referral.default_clear": "Default referral cleared",
  };

  function actionLabel(action) {
    return ACTION_LABELS[action] || String(action || "Activity").replace(/[._]/g, " ");
  }

  function actionIcon(action) {
    if (String(action).startsWith("app.")) return "apps";
    if (String(action).startsWith("key.")) return "key";
    if (String(action).startsWith("referral.")) return "ticket";
    if (String(action).startsWith("user.")) return "users";
    if (String(action).includes("password")) return "lock";
    if (String(action).includes("login")) return "shield";
    return "activity";
  }
