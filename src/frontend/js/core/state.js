// Application state.

  const state = {
    user: null,
    csrf: null,
    config: null,
    route: "dashboard",
    authRedirect: null,
    apps: [],
    keys: [],
    admin: { overview: null, deadhand: null, users: [], referrals: [], tab: "overview" },
    activeModalClose: null,
    adminWarningDismissed: false,
  };
