import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Script } from "node:vm";

const root = dirname(fileURLToPath(import.meta.url));
const read = (name) => readFileSync(join(root, name), "utf8");
const joinFiles = (names) => names.map((name) => read(name).trim()).join("\n\n");

const BACKEND_FILES = [
  "src/backend/config.js",
  "src/backend/lib/errors.js",
  "src/backend/lib/http.js",
  "src/backend/lib/bytes.js",
  "src/backend/lib/crypto.js",
  "src/backend/lib/envelope.js",
  "src/backend/lib/cookies.js",
  "src/backend/lib/validate.js",
  "src/backend/db/schema.js",
  "src/backend/lib/settings.js",
  "src/backend/lib/audit.js",
  "src/backend/lib/rate-limit.js",
  "src/backend/lib/session.js",
  "src/backend/lib/views.js",
  "src/backend/routes/public.js",
  "src/backend/routes/auth.js",
  "src/backend/routes/profile.js",
  "src/backend/routes/apps.js",
  "src/backend/routes/keys.js",
  "src/backend/routes/professor.js",
  "src/backend/routes/resolve.js",
  "src/backend/router.js",
  "src/backend/lib/static.js",
  "src/backend/index.js",
];

const FRONTEND_JS_FILES = [
  "src/frontend/js/core/dom.js",
  "src/frontend/js/core/autofill.js",
  "src/frontend/js/core/icons.js",
  "src/frontend/js/core/state.js",
  "src/frontend/js/core/format.js",
  "src/frontend/js/components/badges.js",
  "src/frontend/js/core/api.js",
  "src/frontend/js/core/ui.js",
  "src/frontend/js/pages/auth.js",
  "src/frontend/js/components/shell.js",
  "src/frontend/js/pages/dashboard.js",
  "src/frontend/js/pages/apps.js",
  "src/frontend/js/pages/keys.js",
  "src/frontend/js/pages/premium.js",
  "src/frontend/js/pages/profile.js",
  "src/frontend/js/pages/admin.js",
  "src/frontend/js/pages/online.js",
  "src/frontend/js/core/boot.js",
  "src/frontend/js/main.js",
];

const FRONTEND_CSS_FILES = [
  "src/frontend/styles/base.css",
  "src/frontend/styles/auth.css",
  "src/frontend/styles/layout.css",
  "src/frontend/styles/components.css",
  "src/frontend/styles/pages.css",
  "src/frontend/styles/responsive.css",
  "src/frontend/styles/theme-light.css",
];

const html = read("src/frontend/index.html");
const css = `${joinFiles(FRONTEND_CSS_FILES)}\n`;
const js = `(() => {\n  "use strict";\n\n${joinFiles(FRONTEND_JS_FILES)}\n})();\n`;

new Script(js, { filename: "assets/app.js" });

const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#a78bfa"/>
      <stop offset=".45" stop-color="#7c3aed"/>
      <stop offset="1" stop-color="#0891b2"/>
    </linearGradient>
    <linearGradient id="s" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff" stop-opacity=".35"/>
      <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="16" fill="#f8fafc"/>
  <rect x="5" y="5" width="54" height="54" rx="15" fill="url(#g)" opacity=".16"/>
  <rect x="5.5" y="5.5" width="53" height="53" rx="14.5" fill="none" stroke="url(#g)" stroke-opacity=".5"/>
  <rect x="14" y="14" width="36" height="36" rx="11" fill="url(#g)"/>
  <rect x="14" y="14" width="36" height="18" rx="11" fill="url(#s)"/>
  <path d="M25 23h16v5H30v10h11v5H25z" fill="#0f172a" fill-opacity=".82"/>
</svg>`;

const assets = {
  "/": html,
  "/index.html": html,
  "/assets/app.css": css,
  "/assets/app.js": js,
  "/favicon.svg": favicon,
  "/robots.txt": "User-agent: *\nDisallow: /\n",
};

const backend = `${joinFiles(BACKEND_FILES)}\n`;
const output = `const ASSETS = ${JSON.stringify(assets)};\n\n${backend}`;

if (output.includes("__ASSETS__")) throw new Error("Asset placeholder was not fully replaced.");
if (!output.includes("export default {")) throw new Error("Worker entrypoint export is missing.");

mkdirSync(join(root, "dist"), { recursive: true });
writeFileSync(join(root, "dist/app.js"), js);
writeFileSync(join(root, "dist/app.css"), css);
writeFileSync(join(root, "worker.js"), output);

console.log(`Built ${join(root, "worker.js")}`);
console.log(`  worker.js: ${Buffer.byteLength(output).toLocaleString()} bytes`);
console.log(`  html:      ${Buffer.byteLength(html).toLocaleString()} bytes`);
console.log(`  css:       ${Buffer.byteLength(css).toLocaleString()} bytes (${FRONTEND_CSS_FILES.length} files)`);
console.log(`  js:        ${Buffer.byteLength(js).toLocaleString()} bytes (${FRONTEND_JS_FILES.length} files)`);
console.log(`  backend:   ${Buffer.byteLength(backend).toLocaleString()} bytes (${BACKEND_FILES.length} files)`);
