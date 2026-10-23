import { readFileSync } from "node:fs";
import { parseHTML } from "linkedom";

export async function bootApp({ path = "/dashboard", routes = {} }) {
  const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
  const { window, document } = parseHTML(html);
  const initial = new URL(path, "http://localhost");

  const location = {
    pathname: initial.pathname,
    search: initial.search,
    origin: "http://localhost",
    protocol: "http:",
  };

  const history = {
    pushState(_state, _title, url) {
      const next = new URL(url, "http://localhost");
      location.pathname = next.pathname;
      location.search = next.search;
    },
    replaceState(_state, _title, url) {
      this.pushState(_state, _title, url);
    },
  };

  let cookie = "arc_csrf=csrf-cookie";
  Object.defineProperty(document, "cookie", {
    configurable: true,
    get: () => cookie,
    set: (value) => {
      cookie = value;
    },
  });

  globalThis.window = window;
  globalThis.document = document;
  globalThis.location = location;
  globalThis.history = history;

  class FormDataPolyfill {
    constructor(form) {
      this.values = new Map();
      if (!form || typeof form.querySelectorAll !== "function") return;
      for (const field of form.querySelectorAll("input, select, textarea")) {
        if (!field.name) continue;
        this.values.set(field.name, field.value ?? "");
      }
    }

    get(name) {
      return this.values.has(name) ? this.values.get(name) : null;
    }
  }
  globalThis.FormData = FormDataPolyfill;

  const calls = [];
  const handlers = new Map(Object.entries(routes));

  globalThis.fetch = async (input, init = {}) => {
    const method = String(init.method || "GET").toUpperCase();
    const requestPath = String(input);
    const cleanPath = requestPath.split("?")[0];
    const handler =
      handlers.get(`${method} ${requestPath}`) ||
      handlers.get(`${method} ${cleanPath}`) ||
      handlers.get(cleanPath);

    if (!handler) throw new Error(`Unexpected API call: ${method} ${requestPath}`);

    calls.push({ method, path: requestPath, init });
    const result = typeof handler === "function" ? await handler({ method, path: requestPath, init }) : handler;
    const status = result && typeof result === "object" && "status" in result && "data" in result
      ? result.status
      : 200;
    const data = result && typeof result === "object" && "status" in result && "data" in result
      ? result.data
      : result;

    return new Response(JSON.stringify(data), {
      status,
      headers: { "content-type": "application/json" },
    });
  };

  const appUrl = new URL("../public/assets/app.js", import.meta.url);
  appUrl.searchParams.set("v", `${Date.now()}-${Math.random()}`);
  await import(appUrl.href);

  return {
    window,
    document,
    location,
    history,
    calls,
    async go(url) {
      history.pushState({}, "", url);
      window.dispatchEvent(new window.Event("popstate"));
      await new Promise((resolve) => setTimeout(resolve, 20));
    },
  };
}

export async function waitFor(check, timeoutMs = 10000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (check()) return;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error("Timed out waiting for UI state");
}

export function click(window, document, selector) {
  const target = document.querySelector(selector);
  if (!target) throw new Error(`Missing element: ${selector}`);
  const event = new window.Event("click", { bubbles: true, cancelable: true });
  event.button = 0;
  event.metaKey = false;
  event.ctrlKey = false;
  event.shiftKey = false;
  event.altKey = false;
  target.dispatchEvent(event);
}
