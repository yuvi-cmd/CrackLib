import { fail, json, readPayload, assertSameOrigin } from "../lib/http.js";
import {
  validatePackageName,
  validateLibName,
  validateUrl,
  validateAppName,
  parsePagination,
  escapeLike,
} from "../lib/validate.js";
import { requireAuth, requireCsrf } from "../lib/session.js";
import { writeAudit } from "../lib/audit.js";

function rowToApp(row) {
  return {
    id: row.id,
    app_name: row.app_name,
    package_name: row.package_name,
    url: row.url,
    lib_name: row.lib_name,
    status: row.status,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function parseId(value) {
  const id = Number.parseInt(value, 10);
  if (!Number.isInteger(id) || id <= 0) fail(404, "NOT_FOUND", "App not found.");
  return id;
}

export async function list({ request, env, session, url }) {
  requireAuth(session);
  const { page, limit, offset } = parsePagination(url, { defaultLimit: 20, maxLimit: 50 });
  const q = String(url.searchParams.get("q") || "").trim();

  let where = "WHERE user_id = ?";
  const binds = [session.user.id];
  if (q) {
    where += " AND (package_name LIKE ? ESCAPE '\\' OR app_name LIKE ? ESCAPE '\\')";
    const needle = `%${escapeLike(q)}%`;
    binds.push(needle, needle);
  }

  const totalRow = await env.DB.prepare(`SELECT COUNT(*) AS total FROM apps ${where}`)
    .bind(...binds)
    .first();

  const rows = await env.DB.prepare(
    `SELECT id, app_name, package_name, url, lib_name, status, created_at, updated_at
       FROM apps ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
  )
    .bind(...binds, limit, offset)
    .all();

  return json({
    success: true,
    page,
    limit,
    total: Number(totalRow?.total || 0),
    items: (rows.results || []).map(rowToApp),
  });
}

export async function create({ request, env, session }) {
  requireAuth(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);

  const body = await readPayload(request, 16 * 1024);
  const packageName = validatePackageName(body.package_name);
  const appName = validateAppName(body.app_name, packageName);
  const url = validateUrl(body.url, env);
  const libName = validateLibName(body.lib_name);
  const now = new Date().toISOString();

  let result;
  try {
    result = await env.DB.prepare(
      `INSERT INTO apps (user_id, app_name, package_name, url, lib_name, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'active', ?, ?)`,
    )
      .bind(session.user.id, appName, packageName, url, libName, now, now)
      .run();
  } catch (err) {
    if (/UNIQUE|constraint/i.test(String(err && err.message))) {
      fail(409, "DUPLICATE_PACKAGE", "You already have an app with this package name.");
    }
    throw err;
  }

  const appId = Number(result.meta.last_row_id);
  await writeAudit(env, session.user.id, "app.create", "app", appId, {
    package_name: packageName,
  });

  return json(
    {
      success: true,
      app: {
        id: appId,
        app_name: appName,
        package_name: packageName,
        url,
        lib_name: libName,
        status: "active",
        created_at: now,
        updated_at: now,
      },
    },
    201,
  );
}

export async function get({ env, session, params }) {
  requireAuth(session);
  const id = parseId(params[1]);
  const row = await env.DB.prepare(
    `SELECT id, app_name, package_name, url, lib_name, status, created_at, updated_at
       FROM apps WHERE id = ? AND user_id = ?`,
  )
    .bind(id, session.user.id)
    .first();
  if (!row) fail(404, "NOT_FOUND", "App not found.");
  return json({ success: true, app: rowToApp(row) });
}

export async function update({ request, env, session, params }) {
  requireAuth(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);

  const id = parseId(params[1]);
  const existing = await env.DB.prepare(
    "SELECT id FROM apps WHERE id = ? AND user_id = ?",
  )
    .bind(id, session.user.id)
    .first();
  if (!existing) fail(404, "NOT_FOUND", "App not found.");

  const body = await readPayload(request, 16 * 1024);
  const packageName = validatePackageName(body.package_name);
  const appName = validateAppName(body.app_name, packageName);
  const url = validateUrl(body.url, env);
  const libName = validateLibName(body.lib_name);
  const now = new Date().toISOString();

  try {
    await env.DB.prepare(
      `UPDATE apps
          SET app_name = ?, package_name = ?, url = ?, lib_name = ?, updated_at = ?
        WHERE id = ? AND user_id = ?`,
    )
      .bind(appName, packageName, url, libName, now, id, session.user.id)
      .run();
  } catch (err) {
    if (/UNIQUE|constraint/i.test(String(err && err.message))) {
      fail(409, "DUPLICATE_PACKAGE", "You already have an app with this package name.");
    }
    throw err;
  }

  await writeAudit(env, session.user.id, "app.update", "app", id, {
    package_name: packageName,
  });

  return json({
    success: true,
    app: {
      id,
      app_name: appName,
      package_name: packageName,
      url,
      lib_name: libName,
      status: "active",
      updated_at: now,
    },
  });
}

export async function remove({ request, env, session, params }) {
  requireAuth(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);

  const id = parseId(params[1]);
  const row = await env.DB.prepare(
    "SELECT package_name FROM apps WHERE id = ? AND user_id = ?",
  )
    .bind(id, session.user.id)
    .first();
  if (!row) fail(404, "NOT_FOUND", "App not found.");

  await env.DB.prepare("DELETE FROM apps WHERE id = ? AND user_id = ?")
    .bind(id, session.user.id)
    .run();

  await writeAudit(env, session.user.id, "app.delete", "app", id, {
    package_name: row.package_name,
  });

  return json({ success: true });
}
