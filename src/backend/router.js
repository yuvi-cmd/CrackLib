// API route table, dispatcher and error response.

const ROUTES = [
  ["POST", /^\/api\/auth\/register$/, "none", register],
  ["POST", /^\/api\/auth\/login$/, "none", login],
  ["POST", /^\/api\/auth\/logout$/, "user", logout],
  ["GET", /^\/api\/auth\/me$/, "user", me],
  ["POST", /^\/api\/setup\/professor$/, "none", setupProfessor],
  ["GET", /^\/api\/public\/config$/, "none", publicConfig],
  ["GET", /^\/api\/me\/overview$/, "user", overview],
  ["GET", /^\/api\/me\/activity$/, "user", activity],
  ["POST", /^\/api\/me\/password$/, "user", changePassword],
  ["GET", /^\/api\/apps$/, "user", appsList],
  ["POST", /^\/api\/apps$/, "user", appCreate],
  ["GET", /^\/api\/apps\/(\d+)$/, "user", appGet],
  ["PUT", /^\/api\/apps\/(\d+)$/, "user", appUpdate],
  ["DELETE", /^\/api\/apps\/(\d+)$/, "user", appRemove],
  ["GET", /^\/api\/keys$/, "user", keysList],
  ["POST", /^\/api\/keys$/, "user", keyCreate],
  ["POST", /^\/api\/keys\/(\d+)\/revoke$/, "user", keyRevoke],
  ["POST", /^\/api\/keys\/(\d+)\/reveal$/, "user", keyReveal],
  ["DELETE", /^\/api\/keys\/(\d+)$/, "user", keyRemove],
  ["GET", /^\/api\/professor\/overview$/, "professor", professorOverview],
  ["GET", /^\/api\/professor\/deadhand$/, "professor", professorDeadhand],
  ["POST", /^\/api\/professor\/deadhand$/, "professor", professorSetDeadhand],
  ["GET", /^\/api\/professor\/logs$/, "professor", professorLogs],
  ["POST", /^\/api\/professor\/logs$/, "professor", professorSetLogs],
  ["GET", /^\/api\/professor\/users$/, "professor", professorUsers],
  ["GET", /^\/api\/professor\/users\/(\d+)$/, "professor", professorUserDetail],
  ["GET", /^\/api\/professor\/users\/(\d+)\/audit$/, "professor", professorUserAudit],
  ["DELETE", /^\/api\/professor\/users\/(\d+)$/, "professor", deleteUser],
  ["POST", /^\/api\/professor\/users\/(\d+)\/suspend$/, "professor", suspendUser],
  ["POST", /^\/api\/professor\/users\/(\d+)\/reactivate$/, "professor", reactivateUser],
  ["POST", /^\/api\/professor\/users\/(\d+)\/revoke-keys$/, "professor", revokeUserKeys],
  ["POST", /^\/api\/professor\/users\/(\d+)\/premium$/, "professor", grantPremium],
  ["DELETE", /^\/api\/professor\/users\/(\d+)\/premium$/, "professor", revokePremium],
  ["GET", /^\/api\/professor\/referrals$/, "professor", referralsList],
  ["POST", /^\/api\/professor\/referrals$/, "professor", referralCreate],
  ["DELETE", /^\/api\/professor\/referrals\/default$/, "professor", referralClearDefault],
  ["PATCH", /^\/api\/professor\/referrals\/(\d+)$/, "professor", referralUpdate],
  ["POST", /^\/api\/professor\/referrals\/(\d+)\/enable$/, "professor", referralEnable],
  ["POST", /^\/api\/professor\/referrals\/(\d+)\/disable$/, "professor", referralDisable],
  ["POST", /^\/api\/professor\/referrals\/(\d+)\/revoke$/, "professor", referralRevoke],
  ["POST", /^\/api\/professor\/referrals\/(\d+)\/default$/, "professor", referralDefault],
  ["GET", /^\/api\/professor\/referrals\/(\d+)\/users$/, "professor", referralUsers],
  ["POST", /^\/api\/v1\/control$/, "none", controlByRequest],
  ["POST", /^\/api\/v1\/resolve$/, "none", resolveByRequest],
  ["POST", /^\/api\/v1\/resolve\/([^/]+)$/, "none", resolveByCode],
  ["POST", /^\/api\/v1\/compat\/([^/]+)$/, "none", resolveCompat],
];

function errorResponse(err) {
  if (err instanceof ApiError) {
    return json({ success: false, error: err.code, message: err.message }, err.status);
  }
  console.error("unhandled_api_error", err && err.message ? err.message : String(err));
  return json({ success: false, error: "INTERNAL_ERROR", message: "Something went wrong." }, 500);
}

async function handleApi(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.length > 1 && url.pathname.endsWith("/")
    ? url.pathname.replace(/\/+$/, "")
    : url.pathname;
  let match = null;
  let route = null;
  for (const candidate of ROUTES) {
    if (candidate[0] !== request.method) continue;
    const found = candidate[1].exec(path);
    if (found) {
      route = candidate;
      match = found;
      break;
    }
  }
  if (!route) return json({ success: false, error: "NOT_FOUND", message: "API route not found." }, 404);
  try {
    await ensureSchema(env);
    let session = null;
    if (route[2] !== "none") {
      session = await loadSession(request, env);
      if (route[2] === "professor") requireProfessor(session);
      else requireAuth(session);
      if (!["GET", "HEAD", "OPTIONS"].includes(request.method)) {
        requireCsrf(request, session);
        assertSameOrigin(request, env);
      }
    }
    return await route[3]({ request, env, ctx: null, url, params: match, session });
  } catch (err) {
    return errorResponse(err);
  }
}
