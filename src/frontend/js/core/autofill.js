// Browser autofill and suggestion suppression.

  const AUTOFILL_SKIP_TYPES = new Set([
    "hidden", "submit", "button", "reset", "file", "checkbox", "radio", "range", "color",
  ]);

  function guardAutofillField(input) {
    if (!input || typeof input.getAttribute !== "function") return;
    const type = String(input.getAttribute("type") || "text").toLowerCase();
    if (AUTOFILL_SKIP_TYPES.has(type)) return;
    input.setAttribute("autocomplete", type === "password" ? "new-password" : "off");
    input.setAttribute("autocorrect", "off");
    input.setAttribute("autocapitalize", "off");
    input.setAttribute("spellcheck", "false");
    input.setAttribute("aria-autocomplete", "none");
    input.setAttribute("data-lpignore", "true");
    input.setAttribute("data-1p-ignore", "true");
    input.setAttribute("data-bwignore", "true");
    input.setAttribute("data-form-type", "other");
    if (type !== "password" || input.hasAttribute("data-autofill-guard")) return;
    input.setAttribute("data-autofill-guard", "true");
    input.setAttribute("readonly", "");
    const unlock = () => {
      input.removeAttribute("readonly");
      input.removeEventListener("focus", unlock);
      input.removeEventListener("pointerdown", unlock);
      input.removeEventListener("keydown", unlock);
    };
    input.addEventListener("focus", unlock);
    input.addEventListener("pointerdown", unlock);
    input.addEventListener("keydown", unlock);
  }

  function guardAutofill(root) {
    if (!root || typeof root.querySelectorAll !== "function") return;
    if (typeof root.matches === "function" && root.matches("form")) {
      root.setAttribute("autocomplete", "off");
      root.setAttribute("data-form-type", "other");
    }
    if (typeof root.matches === "function" && root.matches("input, textarea")) {
      guardAutofillField(root);
    }
    root.querySelectorAll("form").forEach((form) => {
      form.setAttribute("autocomplete", "off");
      form.setAttribute("data-form-type", "other");
    });
    root.querySelectorAll("input, textarea").forEach(guardAutofillField);
  }

  function initAutofillGuard() {
    guardAutofill(document);
    if (typeof MutationObserver === "undefined") return;
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node.nodeType !== 1) continue;
          guardAutofill(node);
        }
      }
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }
