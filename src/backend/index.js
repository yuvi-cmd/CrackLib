// Worker entrypoint: fetch and scheduled handlers.

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      return handleApi(request, env);
    }
    if (request.method === "POST" && isLegacyResolvePath(url.pathname)) {
      try {
        await ensureSchema(env);
        return await resolveLegacy({ request, env, url });
      } catch (err) {
        return errorResponse(err);
      }
    }
    const assetPath = url.pathname === "/" ? "/" : url.pathname;
    const asset = ASSETS[assetPath] ?? ASSETS["/"];
    if (!asset) return new Response("Not found", { status: 404 });
    const headers = new Headers();
    headers.set("content-type", contentTypeFor(assetPath === "/" ? ".html" : assetPath));
    headers.set("cache-control", "no-cache");
    headers.set("content-length", String(encoder.encode(asset).byteLength));
    return withSecurityHeaders(new Response(request.method === "HEAD" ? null : asset, { headers }));
  },

  async scheduled(event, env, ctx) {
    const iso = new Date().toISOString();
    const rateCutoff = Math.floor(Date.now() / 1000) - 86400;
    const auditCutoff = new Date(Date.now() - 365 * 86400 * 1000).toISOString();
    const usageCutoff = istDayKey(new Date(Date.now() - 30 * 86400 * 1000));
    ctx.waitUntil(
      env.DB.batch([
        env.DB.prepare("DELETE FROM rate_limits WHERE window_start < ?").bind(rateCutoff),
        env.DB.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(iso),
        env.DB.prepare("DELETE FROM audit_logs WHERE created_at < ?").bind(auditCutoff),
        env.DB.prepare("DELETE FROM resolve_usage WHERE day < ?").bind(usageCutoff),
      ]),
    );
  },
};
