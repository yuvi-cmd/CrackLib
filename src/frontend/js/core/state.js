// Application state.

  const state = {
    user: null,
    csrf: null,
    config: null,
    route: "dashboard",
    apps: [],
    keys: [],
    admin: { overview: null, users: [], referrals: [], tab: "overview" },
    activeModalClose: null,
    adminWarningDismissed: false,
  };
