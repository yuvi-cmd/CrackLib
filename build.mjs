import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const read = (name) => readFileSync(join(root, "src", name), "utf8");

const backend = read("backend.js");
const html = read("index.html");
const css = read("app.css");
const js = read("app.js");

const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#8b5cf6"/>
      <stop offset="1" stop-color="#22d3ee"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="16" fill="#070b15"/>
  <rect x="6" y="6" width="52" height="52" rx="14" fill="url(#g)" opacity=".18"/>
  <path d="M23 22h18v6H29v14h12v6H23z" fill="url(#g)"/>
</svg>`;

const assets = {
  "/": html,
  "/index.html": html,
  "/assets/app.css": css,
  "/assets/app.js": js,
  "/favicon.svg": favicon,
  "/robots.txt": "User-agent: *\nDisallow: /\n",
};

const marker = "__ASSETS__";
const count = backend.split(marker).length - 1;
if (count !== 1) {
  throw new Error(`Expected exactly one ${marker} placeholder, found ${count}.`);
}

const output = backend.replace(marker, () => JSON.stringify(assets));
if (output.includes(marker)) throw new Error("Asset placeholder was not fully replaced.");

const target = join(root, "worker.js");
writeFileSync(target, output);
console.log(`Built ${target}`);
console.log(`  worker.js: ${Buffer.byteLength(output).toLocaleString()} bytes`);
console.log(`  html: ${Buffer.byteLength(html).toLocaleString()} bytes`);
console.log(`  css:  ${Buffer.byteLength(css).toLocaleString()} bytes`);
console.log(`  js:   ${Buffer.byteLength(js).toLocaleString()} bytes`);
