// DOM and form field helpers.

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const field = (form, name) => form.querySelector(`[name="${name}"]`);
  const fieldValue = (form, name) => String(field(form, name)?.value ?? "").trim();
  const fieldRaw = (form, name) => String(field(form, name)?.value ?? "");
