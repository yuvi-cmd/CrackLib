// Native resolve and deadhand control API routes.

async function resolveCore({ request, env, url, key = "", inlinePkg = "", prefetchedBody }) {
  let body = prefetchedBody;
  if (body === undefined) {
    body = {};
    if (request.method !== "GET" && request.method !== "HEAD") body = await readPayload(request, 8 * 1024);
  }

  let sealedId = null;
  if (isEnvelopeBody(body)) {
    const envelope = await openEnvelope(env, body, "resolve");
    sealedId = envelope.id;
    body = envelope.payload;
  }

  const candidateKey = key || body.key || body.unique_key || body.unique_code;
  if (!isKeyFormatValid(candidateKey)) fail(401, "INVALID_OR_REVOKED_KEY", "Invalid or revoked key.");
  await rateLimit(env, `resolve:ip:${await ipBucket(env, "resolve", request)}`, 600, 60);
  const keyHash = await hashApiKey(env, candidateKey);
  await rateLimit(env, `resolve:key:${keyHash.slice(0, 32)}`, 180, 60);
  const rawPkg = body.pkg ?? body.package_name ?? body.package ?? url.searchParams.get("pkg") ?? inlinePkg;
  let pkg;
  try {
    pkg = validatePackageName(rawPkg);
  } catch {
    fail(400, "BAD_REQUEST", "A valid pkg value is required.");
  }
  const keyRow = await env.DB.prepare(
    `SELECT k.id AS key_id, k.status AS key_status, k.user_id, u.status AS user_status
       FROM user_keys k JOIN users u ON u.id = k.user_id
      WHERE k.key_hash = ? LIMIT 1`,
  )
    .bind(keyHash)
    .first();
  if (!keyRow || keyRow.key_status !== "active") fail(401, "INVALID_OR_REVOKED_KEY", "Invalid or revoked key.");
  if (keyRow.user_status !== "active") fail(403, "ACCOUNT_SUSPENDED", "This account is suspended.");

  if (await isDeadhandActive(env)) {
    if (sealedId) {
      return json(await sealEnvelope(env, "resolve", "res", sealedId, {
        success: false,
        error: "DEADHAND_ACTIVE",
        message: "The remote deadhand switch is active.",
      }));
    }
    fail(423, "DEADHAND_ACTIVE", "The remote deadhand switch is active.");
  }

  const app = await env.DB.prepare(
    `SELECT id, lib_name, url, status FROM apps WHERE user_id = ? AND package_name = ? LIMIT 1`,
  )
    .bind(keyRow.user_id, pkg)
    .first();
  if (!app) fail(404, "PACKAGE_NOT_REGISTERED", "This package is not registered for the key owner.");
  if (app.status !== "active") fail(403, "APP_DISABLED", "This app is disabled.");
  const now = new Date().toISOString();
  const staleThreshold = new Date(Date.now() - 60 * 1000).toISOString();
  await env.DB.prepare(
    `UPDATE user_keys SET last_used_at = ? WHERE id = ? AND (last_used_at IS NULL OR last_used_at < ?)`,
  )
    .bind(now, keyRow.key_id, staleThreshold)
    .run();

  const payload = { success: true, libname: app.lib_name, url: app.url, deadhand: false };
  if (sealedId) return json(await sealEnvelope(env, "resolve", "res", sealedId, payload));
  return json(payload);
}

async function resolveByRequest({ request, env, url }) {
  const header = request.headers.get("authorization") || "";
  const match = /^Bearer\s+(.+)$/i.exec(header);
  return resolveCore({ request, env, url, key: match ? match[1].trim() : "" });
}

async function resolveByCode({ request, env, url, params }) {
  return resolveCore({ request, env, url, key: params[1] });
}

async function resolveCompat({ request, env, url, params }) {
  return resolveCore({ request, env, url, key: params[1] });
}

async function resolveLegacy({ request, env, url }) {
  let decoded = url.pathname;
  try {
    decoded = decodeURIComponent(url.pathname);
  } catch {
    fail(400, "BAD_REQUEST", "Malformed path.");
  }
  const marker = decoded.indexOf("|pkg=");
  if (marker < 2) fail(400, "BAD_REQUEST", "Use /{unique_code}|pkg=<package>.");
  const key = decoded.slice(1, marker);
  const inlinePkg = decoded.slice(marker + 5);
  return resolveCore({ request, env, url, key, inlinePkg });
}

async function controlByRequest({ request, env }) {
  const body = await readPayload(request, 8 * 1024);
  const envelope = await openEnvelope(env, body, "control");
  const candidateKey = envelope.payload.key;
  if (!isKeyFormatValid(candidateKey)) {
    return json(await sealEnvelope(env, "control", "res", envelope.id, {
      success: true,
      deadhand: true,
      reason: "KEY_INVALID",
      server_time: new Date().toISOString(),
    }));
  }

  await rateLimit(env, `control:ip:${await ipBucket(env, "control", request)}`, 600, 60);
  const keyHash = await hashApiKey(env, candidateKey);
  await rateLimit(env, `control:key:${keyHash.slice(0, 32)}`, 180, 60);
  const keyRow = await env.DB.prepare(
    `SELECT k.id AS key_id, k.status AS key_status, k.user_id, u.status AS user_status
       FROM user_keys k JOIN users u ON u.id = k.user_id
      WHERE k.key_hash = ? LIMIT 1`,
  )
    .bind(keyHash)
    .first();

  let deadhand = true;
  let reason = "KEY_INVALID";
  if (keyRow && keyRow.key_status === "active") {
    if (keyRow.user_status !== "active") {
      reason = "ACCOUNT_SUSPENDED";
    } else {
      const now = new Date().toISOString();
      const staleThreshold = new Date(Date.now() - 5 * 60 * 1000).toISOString();
      await env.DB.prepare(
        `UPDATE user_keys SET last_used_at = ? WHERE id = ? AND (last_used_at IS NULL OR last_used_at < ?)`,
      )
        .bind(now, keyRow.key_id, staleThreshold)
        .run();
      deadhand = await isDeadhandActive(env);
      reason = deadhand ? "DEADHAND" : null;
    }
  }

  return json(await sealEnvelope(env, "control", "res", envelope.id, {
    success: true,
    deadhand,
    reason,
    server_time: new Date().toISOString(),
  }));
}
