// Application state.

  const state = {
    user: null,
    csrf: null,
    config: null,
    route: "dashboard",
    authRedirect: null,
    apps: [],
    keys: [],
    online: { deadhand: null, logs: null },
    admin: { overview: null, users: [], referrals: [], tab: "overview" },
    activeModalClose: null,
    adminWarningDismissed: false,
  };
