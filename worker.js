const ASSETS = {"/":"<!doctype html>\n<html lang=\"en\">\n<head>\n  <meta charset=\"utf-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1, viewport-fit=cover\">\n  <meta name=\"theme-color\" content=\"#060913\">\n  <meta name=\"description\" content=\"CrackLib — premium control panel for per-app native libraries.\">\n  <title>CrackLib · Control Panel</title>\n  <link rel=\"icon\" href=\"/favicon.svg\" type=\"image/svg+xml\">\n  <link rel=\"stylesheet\" href=\"/assets/app.css?v=1\">\n</head>\n<body>\n  <div id=\"app\" class=\"app-root\">\n    <div class=\"boot-screen\">\n      <div class=\"boot-mark\">CL</div>\n      <div class=\"boot-bar\"><span></span></div>\n    </div>\n  </div>\n  <div id=\"modal-root\"></div>\n  <div id=\"toast-root\" class=\"toast-root\" aria-live=\"polite\" aria-atomic=\"true\"></div>\n  <script src=\"/assets/app.js?v=1\" defer></script>\n</body>\n</html>\n","/index.html":"<!doctype html>\n<html lang=\"en\">\n<head>\n  <meta charset=\"utf-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1, viewport-fit=cover\">\n  <meta name=\"theme-color\" content=\"#060913\">\n  <meta name=\"description\" content=\"CrackLib — premium control panel for per-app native libraries.\">\n  <title>CrackLib · Control Panel</title>\n  <link rel=\"icon\" href=\"/favicon.svg\" type=\"image/svg+xml\">\n  <link rel=\"stylesheet\" href=\"/assets/app.css?v=1\">\n</head>\n<body>\n  <div id=\"app\" class=\"app-root\">\n    <div class=\"boot-screen\">\n      <div class=\"boot-mark\">CL</div>\n      <div class=\"boot-bar\"><span></span></div>\n    </div>\n  </div>\n  <div id=\"modal-root\"></div>\n  <div id=\"toast-root\" class=\"toast-root\" aria-live=\"polite\" aria-atomic=\"true\"></div>\n  <script src=\"/assets/app.js?v=1\" defer></script>\n</body>\n</html>\n","/assets/app.css":"/* Reset, theme tokens and boot screen. */\n\n/* CrackLib premium panel — hand-written, no framework. */\n:root {\n  --bg: #060913;\n  --bg-2: #08101f;\n  --panel: rgba(14, 22, 40, 0.72);\n  --panel-2: rgba(17, 27, 49, 0.9);\n  --panel-solid: #0d1526;\n  --line: rgba(148, 163, 184, 0.13);\n  --line-strong: rgba(148, 163, 184, 0.24);\n  --text: #eef3ff;\n  --muted: #96a4bd;\n  --muted-2: #6c7a94;\n  --accent: #8b5cf6;\n  --accent-2: #22d3ee;\n  --accent-3: #f472b6;\n  --success: #34d399;\n  --success-bg: rgba(52, 211, 153, 0.12);\n  --warning: #fbbf24;\n  --warning-bg: rgba(251, 191, 36, 0.12);\n  --danger: #fb7185;\n  --danger-bg: rgba(251, 113, 133, 0.12);\n  --radius: 20px;\n  --radius-sm: 13px;\n  --shadow: 0 24px 80px rgba(0, 0, 0, 0.45);\n  --font: \"Inter\", \"SF Pro Display\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, \"Helvetica Neue\", Arial, sans-serif;\n  --mono: \"SFMono-Regular\", \"Cascadia Code\", \"Roboto Mono\", Consolas, monospace;\n}\n\n* { box-sizing: border-box; }\nhtml { -webkit-text-size-adjust: 100%; scroll-behavior: smooth; }\nbody {\n  margin: 0;\n  min-height: 100vh;\n  color: var(--text);\n  background: var(--bg);\n  font-family: var(--font);\n  font-size: 15px;\n  line-height: 1.55;\n  letter-spacing: -0.01em;\n  -webkit-font-smoothing: antialiased;\n}\nbody::before {\n  content: \"\";\n  position: fixed;\n  inset: 0;\n  z-index: -2;\n  pointer-events: none;\n  background:\n    radial-gradient(60% 52% at 12% 0%, rgba(139, 92, 246, 0.18), transparent 62%),\n    radial-gradient(48% 42% at 92% 6%, rgba(34, 211, 238, 0.13), transparent 62%),\n    radial-gradient(46% 46% at 50% 108%, rgba(244, 114, 182, 0.09), transparent 64%),\n    linear-gradient(180deg, #070b15 0%, #060913 46%, #050810 100%);\n}\nbody::after {\n  content: \"\";\n  position: fixed;\n  inset: 0;\n  z-index: -1;\n  pointer-events: none;\n  background-image:\n    linear-gradient(rgba(148, 163, 184, 0.035) 1px, transparent 1px),\n    linear-gradient(90deg, rgba(148, 163, 184, 0.035) 1px, transparent 1px);\n  background-size: 72px 72px;\n  mask-image: radial-gradient(ellipse 80% 60% at 50% 20%, black, transparent 78%);\n  -webkit-mask-image: radial-gradient(ellipse 80% 60% at 50% 20%, black, transparent 78%);\n}\na { color: inherit; text-decoration: none; }\nbutton, input, select, textarea { font: inherit; color: inherit; }\nbutton { cursor: pointer; }\nimg, svg { display: block; }\nh1, h2, h3, h4, p { margin: 0; }\nul { margin: 0; padding: 0; list-style: none; }\n::selection { background: rgba(139, 92, 246, 0.35); color: #fff; }\n:focus-visible { outline: 2px solid rgba(34, 211, 238, 0.7); outline-offset: 2px; }\n::-webkit-scrollbar { width: 10px; height: 10px; }\n::-webkit-scrollbar-track { background: transparent; }\n::-webkit-scrollbar-thumb { background: rgba(148, 163, 184, 0.22); border-radius: 99px; border: 3px solid transparent; background-clip: padding-box; }\n::-webkit-scrollbar-thumb:hover { background: rgba(148, 163, 184, 0.36); background-clip: padding-box; border: 3px solid transparent; }\n\n.boot-screen { min-height: 100vh; display: grid; place-items: center; gap: 22px; }\n.boot-mark {\n  width: 64px; height: 64px; border-radius: 20px; display: grid; place-items: center;\n  font-weight: 800; letter-spacing: -0.08em; font-size: 20px;\n  background: linear-gradient(135deg, var(--accent), var(--accent-2));\n  color: #fff; box-shadow: 0 0 60px rgba(139, 92, 246, 0.35);\n  animation: pulseGlow 2.4s ease-in-out infinite;\n}\n.boot-bar { width: 160px; height: 4px; border-radius: 99px; background: rgba(148, 163, 184, 0.12); overflow: hidden; }\n.boot-bar span { display: block; width: 45%; height: 100%; border-radius: inherit; background: linear-gradient(90deg, var(--accent), var(--accent-2)); animation: bootSlide 1.2s ease-in-out infinite; }\n@keyframes bootSlide { 0% { transform: translateX(-110%); } 100% { transform: translateX(340%); } }\n@keyframes pulseGlow { 0%, 100% { box-shadow: 0 0 34px rgba(139, 92, 246, 0.28); } 50% { box-shadow: 0 0 74px rgba(34, 211, 238, 0.32); } }\n\n/* Authentication screen. */\n\n/* ---------- Auth ---------- */\n.auth-shell { min-height: 100vh; display: grid; grid-template-columns: minmax(0, 1.08fr) minmax(420px, 0.92fr); }\n.auth-brand { position: relative; overflow: hidden; padding: 56px clamp(36px, 6vw, 92px); display: flex; flex-direction: column; justify-content: space-between; border-right: 1px solid var(--line); }\n.auth-brand::before {\n  content: \"\"; position: absolute; width: 520px; height: 520px; border-radius: 50%;\n  right: -160px; top: -120px; filter: blur(10px);\n  background: radial-gradient(circle, rgba(139, 92, 246, 0.22), rgba(34, 211, 238, 0.05) 55%, transparent 70%);\n  animation: floatOrb 12s ease-in-out infinite;\n}\n.auth-brand::after {\n  content: \"\"; position: absolute; width: 380px; height: 380px; border-radius: 50%;\n  left: -120px; bottom: -140px; filter: blur(12px);\n  background: radial-gradient(circle, rgba(244, 114, 182, 0.14), transparent 68%);\n  animation: floatOrb 16s ease-in-out infinite reverse;\n}\n@keyframes floatOrb { 0%, 100% { transform: translate3d(0, 0, 0) scale(1); } 50% { transform: translate3d(-24px, 28px, 0) scale(1.06); } }\n.brand-row { display: flex; align-items: center; gap: 14px; position: relative; z-index: 1; }\n.logo-mark {\n  width: 46px; height: 46px; border-radius: 14px; display: grid; place-items: center;\n  font-weight: 850; letter-spacing: -0.08em; font-size: 16px; color: #fff;\n  background: linear-gradient(135deg, var(--accent), var(--accent-2));\n  box-shadow: 0 12px 30px rgba(139, 92, 246, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.28);\n}\n.brand-name { font-weight: 750; font-size: 18px; letter-spacing: -0.03em; }\n.brand-tag { color: var(--muted); font-size: 12px; letter-spacing: 0.16em; text-transform: uppercase; }\n.auth-copy { position: relative; z-index: 1; max-width: 620px; padding: 8vh 0; }\n.auth-kicker { display: inline-flex; align-items: center; gap: 8px; padding: 7px 12px; border: 1px solid var(--line-strong); border-radius: 99px; color: var(--muted); font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; background: rgba(148, 163, 184, 0.05); }\n.auth-kicker i { width: 6px; height: 6px; border-radius: 50%; background: var(--success); box-shadow: 0 0 12px var(--success); }\n.auth-title { margin-top: 22px; font-size: clamp(42px, 5.4vw, 76px); line-height: 0.98; letter-spacing: -0.055em; font-weight: 780; }\n.auth-title span { background: linear-gradient(100deg, #fff 10%, #c4b5fd 46%, #67e8f9 92%); -webkit-background-clip: text; background-clip: text; color: transparent; }\n.auth-sub { margin-top: 22px; max-width: 500px; color: var(--muted); font-size: 16px; line-height: 1.7; }\n.auth-points { display: grid; gap: 12px; margin-top: 34px; max-width: 500px; }\n.auth-point { display: flex; gap: 12px; align-items: flex-start; color: #c8d3e7; font-size: 14px; }\n.auth-point .tick { flex: none; width: 22px; height: 22px; border-radius: 8px; display: grid; place-items: center; color: var(--accent-2); background: rgba(34, 211, 238, 0.08); border: 1px solid rgba(34, 211, 238, 0.18); }\n.auth-foot { position: relative; z-index: 1; color: var(--muted-2); font-size: 12px; letter-spacing: 0.04em; }\n.auth-panel { display: flex; align-items: center; justify-content: center; padding: 40px clamp(22px, 4vw, 64px); }\n.auth-card { width: min(440px, 100%); padding: 32px; border-radius: 26px; background: linear-gradient(180deg, rgba(20, 30, 54, 0.82), rgba(11, 18, 34, 0.92)); border: 1px solid var(--line-strong); box-shadow: var(--shadow); backdrop-filter: blur(22px); }\n.auth-card h2 { font-size: 26px; letter-spacing: -0.04em; font-weight: 730; }\n.auth-card .sub { margin-top: 6px; color: var(--muted); font-size: 13.5px; }\n.auth-tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 5px; margin: 24px 0 22px; border-radius: 13px; background: rgba(3, 7, 18, 0.55); border: 1px solid var(--line); }\n.auth-tab { border: 0; border-radius: 9px; padding: 10px 12px; background: transparent; color: var(--muted); font-weight: 600; font-size: 13px; transition: 0.18s ease; }\n.auth-tab:hover { color: var(--text); }\n.auth-tab.active { color: #fff; background: linear-gradient(180deg, rgba(139, 92, 246, 0.28), rgba(139, 92, 246, 0.14)); box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 8px 20px rgba(139, 92, 246, 0.16); }\n.auth-form { display: grid; gap: 15px; }\n.auth-form .btn { margin-top: 6px; }\n.auth-note { margin-top: 18px; padding-top: 16px; border-top: 1px solid var(--line); color: var(--muted-2); font-size: 12px; line-height: 1.6; }\n.auth-note b { color: var(--muted); font-weight: 600; }\n\n/* Application shell and page layout. */\n\n/* ---------- Layout ---------- */\n.app-shell { min-height: 100vh; display: grid; grid-template-columns: 272px minmax(0, 1fr); }\n.sidebar {\n  position: sticky; top: 0; height: 100vh; padding: 22px 16px 18px;\n  display: flex; flex-direction: column; gap: 22px;\n  background: linear-gradient(180deg, rgba(9, 15, 29, 0.86), rgba(7, 12, 24, 0.74));\n  border-right: 1px solid var(--line); backdrop-filter: blur(20px);\n}\n.sidebar-brand { display: flex; align-items: center; gap: 12px; padding: 4px 8px 0; }\n.sidebar-brand .logo-mark { width: 38px; height: 38px; border-radius: 12px; font-size: 13px; }\n.sidebar-brand .brand-name { font-size: 16px; }\n.sidebar-brand .brand-tag { font-size: 10px; letter-spacing: 0.15em; }\n.nav { display: grid; gap: 4px; }\n.nav-label { padding: 16px 12px 7px; color: var(--muted-2); font-size: 10px; font-weight: 700; letter-spacing: 0.18em; text-transform: uppercase; }\n.nav-item { position: relative; display: flex; align-items: center; gap: 11px; padding: 10px 12px; border-radius: 11px; color: var(--muted); font-size: 13.5px; font-weight: 570; transition: 0.16s ease; }\n.nav-item svg { width: 18px; height: 18px; opacity: 0.75; }\n.nav-item:hover { color: var(--text); background: rgba(148, 163, 184, 0.07); }\n.nav-item.active { color: #fff; background: linear-gradient(90deg, rgba(139, 92, 246, 0.2), rgba(139, 92, 246, 0.07)); box-shadow: inset 0 0 0 1px rgba(139, 92, 246, 0.22); }\n.nav-item.active svg { opacity: 1; color: #c4b5fd; }\n.nav-item.active::before { content: \"\"; position: absolute; left: 0; top: 50%; width: 3px; height: 18px; border-radius: 0 4px 4px 0; background: linear-gradient(180deg, var(--accent), var(--accent-2)); transform: translateY(-50%); }\n.nav-badge { margin-left: auto; min-width: 20px; padding: 2px 6px; border-radius: 99px; background: rgba(139, 92, 246, 0.2); color: #d8c9ff; font-size: 10px; font-weight: 700; text-align: center; }\n.sidebar-spacer { flex: 1; }\n.sidebar-card { padding: 14px; border-radius: 15px; border: 1px solid var(--line); background: linear-gradient(145deg, rgba(139, 92, 246, 0.1), rgba(34, 211, 238, 0.04)); }\n.sidebar-card h4 { font-size: 12.5px; font-weight: 650; }\n.sidebar-card p { margin-top: 4px; color: var(--muted); font-size: 11.5px; line-height: 1.55; }\n.sidebar-card .btn { margin-top: 10px; width: 100%; }\n.user-card { display: flex; align-items: center; gap: 10px; padding: 10px; border-radius: 13px; border: 1px solid var(--line); background: rgba(10, 17, 31, 0.6); }\n.user-card .avatar { width: 34px; height: 34px; font-size: 12px; }\n.user-card .meta { min-width: 0; flex: 1; }\n.user-card .name { font-size: 12.5px; font-weight: 650; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }\n.user-card .role { color: var(--muted-2); font-size: 10.5px; letter-spacing: 0.06em; text-transform: uppercase; }\n.icon-btn { width: 32px; height: 32px; display: grid; place-items: center; border: 1px solid transparent; border-radius: 9px; background: transparent; color: var(--muted); transition: 0.15s ease; }\n.icon-btn:hover { color: var(--text); background: rgba(148, 163, 184, 0.08); border-color: var(--line); }\n.main { min-width: 0; display: flex; flex-direction: column; }\n.topbar { position: sticky; top: 0; z-index: 20; height: 68px; padding: 0 clamp(18px, 3.2vw, 38px); display: flex; align-items: center; gap: 14px; background: rgba(6, 9, 19, 0.68); border-bottom: 1px solid var(--line); backdrop-filter: blur(18px); }\n.topbar-title { font-size: 15px; font-weight: 680; letter-spacing: -0.02em; }\n.topbar-crumb { color: var(--muted-2); font-size: 12px; }\n.topbar-spacer { flex: 1; }\n.topbar-actions { display: flex; align-items: center; gap: 8px; }\n.mobile-menu { display: none; }\n.content { width: 100%; max-width: 1440px; margin: 0 auto; padding: clamp(22px, 3.2vw, 38px); padding-bottom: 96px; }\n.page { animation: pageIn 0.35s cubic-bezier(0.22, 1, 0.36, 1) both; }\n@keyframes pageIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }\n.page-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; margin-bottom: 26px; flex-wrap: wrap; }\n.page-eyebrow { color: var(--accent-2); font-size: 11px; font-weight: 700; letter-spacing: 0.16em; text-transform: uppercase; }\n.page-title { margin-top: 4px; font-size: clamp(26px, 3.2vw, 38px); line-height: 1.08; letter-spacing: -0.05em; font-weight: 760; }\n.page-sub { margin-top: 8px; max-width: 640px; color: var(--muted); font-size: 13.5px; line-height: 1.65; }\n.page-actions { display: flex; align-items: center; gap: 9px; flex-wrap: wrap; }\n\n/* Buttons, forms, cards, tables, modals, toasts and misc UI. */\n\n/* ---------- Buttons ---------- */\n.btn {\n  display: inline-flex; align-items: center; justify-content: center; gap: 8px;\n  min-height: 40px; padding: 0 16px; border-radius: 11px; border: 1px solid var(--line-strong);\n  background: rgba(148, 163, 184, 0.07); color: var(--text);\n  font-size: 13px; font-weight: 620; letter-spacing: -0.01em;\n  transition: transform 0.15s ease, background 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;\n  white-space: nowrap;\n}\n.btn:hover { background: rgba(148, 163, 184, 0.12); border-color: rgba(148, 163, 184, 0.34); transform: translateY(-1px); }\n.btn:active { transform: translateY(0); }\n.btn:disabled { opacity: 0.55; cursor: not-allowed; transform: none; }\n.btn svg { width: 16px; height: 16px; }\n.btn-primary { border-color: transparent; color: #fff; background: linear-gradient(135deg, #7c3aed, #8b5cf6 46%, #06b6d4 130%); box-shadow: 0 10px 26px rgba(124, 58, 237, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.22); }\n.btn-primary:hover { background: linear-gradient(135deg, #8b5cf6, #a78bfa 46%, #22d3ee 130%); box-shadow: 0 14px 34px rgba(124, 58, 237, 0.36); }\n.btn-danger { color: #ffe4e9; background: rgba(251, 113, 133, 0.12); border-color: rgba(251, 113, 133, 0.28); }\n.btn-danger:hover { background: rgba(251, 113, 133, 0.2); border-color: rgba(251, 113, 133, 0.42); }\n.btn-ghost { background: transparent; border-color: transparent; color: var(--muted); }\n.btn-ghost:hover { color: var(--text); background: rgba(148, 163, 184, 0.08); border-color: var(--line); }\n.btn-sm { min-height: 32px; padding: 0 11px; border-radius: 9px; font-size: 12px; }\n.btn-sm svg { width: 14px; height: 14px; }\n.btn-icon { width: 36px; min-height: 36px; padding: 0; border-radius: 10px; }\n.btn-block { width: 100%; }\n.btn.loading { position: relative; color: transparent !important; pointer-events: none; }\n.btn.loading::after { content: \"\"; position: absolute; width: 16px; height: 16px; border-radius: 50%; border: 2px solid rgba(255, 255, 255, 0.3); border-top-color: #fff; animation: spin 0.7s linear infinite; }\n@keyframes spin { to { transform: rotate(360deg); } }\n\n/* ---------- Forms ---------- */\n.field { display: grid; gap: 7px; }\n.field label, .label { color: #c7d2e8; font-size: 12px; font-weight: 620; letter-spacing: 0.01em; }\n.field .hint { color: var(--muted-2); font-size: 11px; line-height: 1.5; }\n.input, .select, .textarea {\n  width: 100%; min-height: 42px; padding: 10px 13px;\n  border-radius: 11px; border: 1px solid var(--line-strong);\n  background: rgba(5, 10, 22, 0.62); color: var(--text);\n  font-size: 13.5px; outline: none;\n  transition: border-color 0.15s ease, box-shadow 0.15s ease, background 0.15s ease;\n}\n.input::placeholder, .textarea::placeholder { color: #5d6b84; }\n.input:hover, .select:hover, .textarea:hover { border-color: rgba(148, 163, 184, 0.34); }\n.input:focus, .select:focus, .textarea:focus { border-color: rgba(139, 92, 246, 0.6); box-shadow: 0 0 0 3px rgba(139, 92, 246, 0.13); background: rgba(5, 10, 22, 0.78); }\n.textarea { min-height: 90px; resize: vertical; }\n.select { appearance: none; background-image: linear-gradient(45deg, transparent 50%, var(--muted) 50%), linear-gradient(135deg, var(--muted) 50%, transparent 50%); background-position: calc(100% - 18px) 18px, calc(100% - 13px) 18px; background-size: 5px 5px, 5px 5px; background-repeat: no-repeat; padding-right: 36px; }\n.form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }\n.form-grid .full { grid-column: 1 / -1; }\n.form-error { display: none; padding: 10px 12px; border-radius: 10px; background: var(--danger-bg); border: 1px solid rgba(251, 113, 133, 0.26); color: #fecdd3; font-size: 12.5px; line-height: 1.5; }\n.form-error.show { display: block; }\n.form-actions { display: flex; justify-content: flex-end; gap: 9px; margin-top: 6px; }\n.input-group { display: flex; gap: 8px; }\n.input-group .input { flex: 1; }\n.switch { display: inline-flex; align-items: center; gap: 9px; color: var(--muted); font-size: 12.5px; }\n.switch input { appearance: none; width: 34px; height: 19px; border-radius: 99px; background: rgba(148, 163, 184, 0.2); position: relative; transition: 0.2s ease; cursor: pointer; }\n.switch input::after { content: \"\"; position: absolute; top: 3px; left: 3px; width: 13px; height: 13px; border-radius: 50%; background: #fff; transition: 0.2s ease; }\n.switch input:checked { background: linear-gradient(90deg, var(--accent), var(--accent-2)); }\n.switch input:checked::after { transform: translateX(15px); }\n\n/* ---------- Cards / stats ---------- */\n.grid { display: grid; gap: 16px; }\n.stats-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }\n.stat-card { position: relative; overflow: hidden; padding: 18px; border-radius: var(--radius); border: 1px solid var(--line); background: linear-gradient(155deg, rgba(18, 28, 51, 0.8), rgba(10, 17, 32, 0.84)); box-shadow: 0 18px 50px rgba(0, 0, 0, 0.22); }\n.stat-card::after { content: \"\"; position: absolute; right: -28px; top: -32px; width: 110px; height: 110px; border-radius: 50%; background: radial-gradient(circle, rgba(139, 92, 246, 0.16), transparent 68%); }\n.stat-icon { width: 36px; height: 36px; border-radius: 11px; display: grid; place-items: center; color: #d8c9ff; background: rgba(139, 92, 246, 0.13); border: 1px solid rgba(139, 92, 246, 0.2); }\n.stat-icon.cyan { color: #a5f3fc; background: rgba(34, 211, 238, 0.1); border-color: rgba(34, 211, 238, 0.2); }\n.stat-icon.green { color: #a7f3d0; background: rgba(52, 211, 153, 0.1); border-color: rgba(52, 211, 153, 0.2); }\n.stat-icon.pink { color: #fbcfe8; background: rgba(244, 114, 182, 0.1); border-color: rgba(244, 114, 182, 0.2); }\n.stat-value { margin-top: 16px; font-size: 28px; line-height: 1; letter-spacing: -0.05em; font-weight: 760; }\n.stat-label { margin-top: 6px; color: var(--muted); font-size: 11.5px; letter-spacing: 0.04em; text-transform: uppercase; }\n.stat-foot { margin-top: 12px; color: var(--muted-2); font-size: 11px; }\n.card { border-radius: var(--radius); border: 1px solid var(--line); background: linear-gradient(170deg, rgba(16, 25, 45, 0.8), rgba(9, 15, 29, 0.86)); box-shadow: 0 20px 60px rgba(0, 0, 0, 0.24); overflow: hidden; }\n.card-head { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 17px 19px; border-bottom: 1px solid var(--line); }\n.card-head h3 { font-size: 14px; font-weight: 680; letter-spacing: -0.02em; }\n.card-head .muted { color: var(--muted); font-size: 12px; }\n.card-body { padding: 19px; }\n.card-body.tight { padding: 0; }\n.card-footer { padding: 13px 19px; border-top: 1px solid var(--line); }\n.split { display: grid; grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr); gap: 16px; align-items: start; }\n.stack { display: grid; gap: 16px; }\n\n/* ---------- Badges / avatars ---------- */\n.badge { display: inline-flex; align-items: center; gap: 6px; padding: 4px 8px; border-radius: 7px; font-size: 10.5px; font-weight: 650; letter-spacing: 0.04em; text-transform: uppercase; border: 1px solid transparent; white-space: nowrap; }\n.badge::before { content: \"\"; width: 5px; height: 5px; border-radius: 50%; background: currentColor; }\n.badge-success { color: #86efac; background: var(--success-bg); border-color: rgba(52, 211, 153, 0.22); }\n.badge-warning { color: #fde68a; background: var(--warning-bg); border-color: rgba(251, 191, 36, 0.22); }\n.badge-danger { color: #fda4af; background: var(--danger-bg); border-color: rgba(251, 113, 133, 0.22); }\n.badge-muted { color: #a8b4ca; background: rgba(148, 163, 184, 0.09); border-color: rgba(148, 163, 184, 0.18); }\n.badge-accent { color: #c4b5fd; background: rgba(139, 92, 246, 0.13); border-color: rgba(139, 92, 246, 0.24); }\n.avatar { flex: none; width: 36px; height: 36px; border-radius: 11px; display: grid; place-items: center; font-size: 12px; font-weight: 760; letter-spacing: -0.04em; color: #e9e4ff; background: linear-gradient(135deg, rgba(139, 92, 246, 0.35), rgba(34, 211, 238, 0.22)); border: 1px solid rgba(255, 255, 255, 0.09); }\n.avatar.lg { width: 52px; height: 52px; border-radius: 16px; font-size: 16px; }\n.avatar.sm { width: 28px; height: 28px; border-radius: 8px; font-size: 10px; }\n.mono { font-family: var(--mono); font-size: 12px; letter-spacing: -0.02em; }\n.muted { color: var(--muted); }\n.muted-2 { color: var(--muted-2); }\n.tiny { font-size: 11px; }\n.truncate { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }\n.row { display: flex; align-items: center; gap: 10px; }\n.row.wrap { flex-wrap: wrap; }\n.row.between { justify-content: space-between; }\n.row.end { justify-content: flex-end; }\n.grow { flex: 1; min-width: 0; }\n.dot { width: 6px; height: 6px; border-radius: 50%; background: var(--muted-2); }\n.divider { height: 1px; background: var(--line); margin: 4px 0; }\n\n/* ---------- Toolbar / search ---------- */\n.toolbar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 16px; }\n.search { position: relative; flex: 1; min-width: 200px; max-width: 380px; }\n.search svg { position: absolute; left: 12px; top: 50%; width: 16px; height: 16px; transform: translateY(-50%); color: var(--muted-2); pointer-events: none; }\n.search .input { padding-left: 36px; }\n.segmented { display: inline-flex; padding: 3px; border-radius: 10px; border: 1px solid var(--line); background: rgba(5, 10, 22, 0.5); }\n.segmented button { border: 0; background: transparent; color: var(--muted); padding: 6px 10px; border-radius: 7px; font-size: 11.5px; font-weight: 600; }\n.segmented button.active { color: #fff; background: rgba(139, 92, 246, 0.2); }\n\n/* ---------- Tables ---------- */\n.table-wrap { overflow-x: auto; }\n.table { width: 100%; border-collapse: collapse; font-size: 12.5px; }\n.table th { padding: 11px 16px; text-align: left; color: var(--muted-2); font-size: 10px; font-weight: 700; letter-spacing: 0.13em; text-transform: uppercase; border-bottom: 1px solid var(--line); white-space: nowrap; }\n.table td { padding: 13px 16px; border-bottom: 1px solid var(--line); vertical-align: middle; }\n.table tr:last-child td { border-bottom: 0; }\n.table tbody tr { transition: background 0.15s ease; }\n.table tbody tr:hover { background: rgba(148, 163, 184, 0.045); }\n.table .user-cell { display: flex; align-items: center; gap: 10px; min-width: 160px; }\n.table .user-cell .name { font-weight: 620; font-size: 12.5px; }\n.table .user-cell .sub { color: var(--muted-2); font-size: 10.5px; }\n.table .actions { display: flex; gap: 4px; justify-content: flex-end; }\n.table-empty { padding: 46px 20px; text-align: center; color: var(--muted); }\n.table-empty strong { display: block; color: var(--text); font-size: 14px; margin-bottom: 4px; }\n\n/* ---------- Empty / skeleton ---------- */\n.empty { padding: 56px 24px; text-align: center; }\n.empty-icon { width: 58px; height: 58px; margin: 0 auto 16px; border-radius: 18px; display: grid; place-items: center; color: #c4b5fd; background: linear-gradient(135deg, rgba(139, 92, 246, 0.18), rgba(34, 211, 238, 0.07)); border: 1px solid rgba(139, 92, 246, 0.2); }\n.empty h3 { font-size: 16px; font-weight: 700; letter-spacing: -0.03em; }\n.empty p { margin: 6px auto 18px; max-width: 380px; color: var(--muted); font-size: 12.5px; line-height: 1.6; }\n.skeleton { border-radius: 10px; background: linear-gradient(90deg, rgba(148, 163, 184, 0.06) 25%, rgba(148, 163, 184, 0.13) 50%, rgba(148, 163, 184, 0.06) 75%); background-size: 200% 100%; animation: shimmer 1.4s ease-in-out infinite; }\n@keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }\n.sk-card { height: 168px; border-radius: var(--radius); }\n.sk-line { height: 12px; }\n.sk-stat { height: 132px; border-radius: var(--radius); }\n\n/* ---------- Modal ---------- */\n.modal-root { position: fixed; inset: 0; z-index: 100; display: none; }\n.modal-root.open { display: block; }\n.modal-backdrop { position: absolute; inset: 0; background: rgba(2, 5, 12, 0.72); backdrop-filter: blur(7px); animation: fadeIn 0.18s ease both; }\n.modal {\n  position: relative; z-index: 1; width: min(560px, calc(100vw - 28px)); max-height: calc(100vh - 48px);\n  margin: 7vh auto 0; display: flex; flex-direction: column;\n  border-radius: 22px; border: 1px solid var(--line-strong);\n  background: linear-gradient(180deg, #121d34, #0a1222);\n  box-shadow: 0 40px 120px rgba(0, 0, 0, 0.62);\n  animation: modalIn 0.28s cubic-bezier(0.22, 1, 0.36, 1) both;\n  overflow: hidden;\n}\n.modal.wide { width: min(820px, calc(100vw - 28px)); }\n.modal.narrow { width: min(420px, calc(100vw - 28px)); }\n@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }\n@keyframes modalIn { from { opacity: 0; transform: translateY(16px) scale(0.985); } to { opacity: 1; transform: none; } }\n.modal-head { display: flex; align-items: flex-start; gap: 12px; padding: 20px 22px 16px; border-bottom: 1px solid var(--line); }\n.modal-head h3 { font-size: 17px; font-weight: 720; letter-spacing: -0.035em; }\n.modal-head p { margin-top: 4px; color: var(--muted); font-size: 12px; line-height: 1.5; }\n.modal-head .icon-btn { margin-left: auto; flex: none; }\n.modal-body { padding: 20px 22px; overflow-y: auto; }\n.modal-foot { display: flex; justify-content: flex-end; gap: 9px; padding: 15px 22px 19px; border-top: 1px solid var(--line); flex-wrap: wrap; }\n.modal-foot .btn-danger { margin-right: auto; }\n.modal-section { margin-top: 18px; }\n.modal-section:first-child { margin-top: 0; }\n.modal-section h4 { margin-bottom: 9px; color: var(--muted); font-size: 10.5px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; }\n.detail-list { display: grid; gap: 9px; }\n.detail-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 18px; font-size: 12.5px; }\n.detail-row + .detail-row { padding-top: 9px; border-top: 1px solid var(--line); }\n.detail-row .k { color: var(--muted); flex: none; }\n.detail-row .v { text-align: right; min-width: 0; word-break: break-word; }\n.copy-box { display: flex; gap: 8px; align-items: center; padding: 12px; border-radius: 11px; border: 1px solid rgba(139, 92, 246, 0.28); background: rgba(139, 92, 246, 0.08); }\n.copy-box code { flex: 1; min-width: 0; color: #ddd2ff; font-family: var(--mono); font-size: 12.5px; word-break: break-all; }\n.confirm-icon { width: 44px; height: 44px; border-radius: 13px; display: grid; place-items: center; color: #fecdd3; background: var(--danger-bg); border: 1px solid rgba(251, 113, 133, 0.24); margin-bottom: 14px; }\n.confirm-message { color: var(--muted); font-size: 13px; line-height: 1.65; }\n.confirm-message b { color: var(--text); font-weight: 650; }\n\n/* ---------- Toasts ---------- */\n.toast-root { position: fixed; right: 20px; bottom: 20px; z-index: 200; display: grid; gap: 9px; width: min(360px, calc(100vw - 40px)); pointer-events: none; }\n.toast { display: flex; align-items: flex-start; gap: 10px; padding: 12px 14px; border-radius: 12px; border: 1px solid var(--line-strong); background: rgba(14, 22, 40, 0.94); box-shadow: 0 18px 50px rgba(0, 0, 0, 0.45); backdrop-filter: blur(16px); animation: toastIn 0.3s cubic-bezier(0.22, 1, 0.36, 1) both; pointer-events: auto; }\n.toast.removing { animation: toastOut 0.22s ease both; }\n@keyframes toastIn { from { opacity: 0; transform: translateY(10px) scale(0.98); } to { opacity: 1; transform: none; } }\n@keyframes toastOut { to { opacity: 0; transform: translateY(6px) scale(0.98); } }\n.toast .tick { flex: none; width: 22px; height: 22px; border-radius: 7px; display: grid; place-items: center; }\n.toast.success .tick { color: #86efac; background: var(--success-bg); }\n.toast.error .tick { color: #fda4af; background: var(--danger-bg); }\n.toast.info .tick { color: #a5f3fc; background: rgba(34, 211, 238, 0.1); }\n.toast .msg { flex: 1; min-width: 0; font-size: 12.5px; line-height: 1.5; color: #dbe5f7; }\n.toast .close { flex: none; width: 22px; height: 22px; display: grid; place-items: center; border: 0; background: transparent; color: var(--muted-2); border-radius: 6px; }\n.toast .close:hover { color: var(--text); background: rgba(148, 163, 184, 0.08); }\n\n/* ---------- Activity / misc ---------- */\n.activity { display: grid; gap: 0; }\n.activity-item { display: flex; gap: 12px; padding: 12px 0; border-bottom: 1px solid var(--line); }\n.activity-item:last-child { border-bottom: 0; }\n.activity-icon { flex: none; width: 30px; height: 30px; border-radius: 9px; display: grid; place-items: center; color: var(--muted); background: rgba(148, 163, 184, 0.07); border: 1px solid var(--line); }\n.activity-body { flex: 1; min-width: 0; }\n.activity-text { font-size: 12px; color: #d3deef; }\n.activity-text b { font-weight: 650; }\n.activity-time { margin-top: 2px; color: var(--muted-2); font-size: 10.5px; }\n.quick-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }\n.quick-card { display: flex; flex-direction: column; gap: 8px; padding: 14px; border-radius: 13px; border: 1px solid var(--line); background: rgba(148, 163, 184, 0.04); transition: 0.16s ease; text-align: left; }\n.quick-card:hover { border-color: rgba(139, 92, 246, 0.3); background: rgba(139, 92, 246, 0.07); transform: translateY(-1px); }\n.quick-card .qi { width: 30px; height: 30px; border-radius: 9px; display: grid; place-items: center; color: #c4b5fd; background: rgba(139, 92, 246, 0.13); }\n.quick-card strong { font-size: 12px; font-weight: 650; }\n.quick-card span { color: var(--muted-2); font-size: 10.5px; line-height: 1.45; }\n.banner { display: flex; align-items: flex-start; gap: 12px; padding: 13px 15px; border-radius: 13px; border: 1px solid rgba(251, 191, 36, 0.22); background: linear-gradient(90deg, rgba(251, 191, 36, 0.1), rgba(251, 191, 36, 0.03)); color: #efe0b0; font-size: 12px; line-height: 1.55; }\n.banner svg { flex: none; width: 18px; height: 18px; color: var(--warning); margin-top: 1px; }\n.banner b { color: #fff3c4; font-weight: 650; }\n.banner .btn { margin-left: auto; flex: none; }\n.pagination { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 13px 18px; border-top: 1px solid var(--line); color: var(--muted); font-size: 11.5px; }\n.pagination .btns { display: flex; gap: 6px; }\n.progress { height: 5px; border-radius: 99px; background: rgba(148, 163, 184, 0.12); overflow: hidden; }\n.progress span { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, var(--accent), var(--accent-2)); }\n.kbd { padding: 2px 6px; border-radius: 5px; border: 1px solid var(--line-strong); background: rgba(5, 10, 22, 0.5); color: var(--muted); font-family: var(--mono); font-size: 10px; }\n.bottom-nav { display: none; }\n\n/* App cards and key cards. */\n\n/* ---------- App cards ---------- */\n.app-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 14px; }\n.app-card { position: relative; padding: 17px; border-radius: var(--radius); border: 1px solid var(--line); background: linear-gradient(160deg, rgba(18, 28, 51, 0.72), rgba(9, 15, 29, 0.88)); transition: 0.2s ease; }\n.app-card:hover { transform: translateY(-2px); border-color: rgba(139, 92, 246, 0.28); box-shadow: 0 22px 50px rgba(0, 0, 0, 0.3); }\n.app-top { display: flex; align-items: flex-start; gap: 12px; }\n.app-icon { flex: none; width: 42px; height: 42px; border-radius: 12px; display: grid; place-items: center; color: #c4b5fd; background: linear-gradient(135deg, rgba(139, 92, 246, 0.22), rgba(34, 211, 238, 0.08)); border: 1px solid rgba(139, 92, 246, 0.2); }\n.app-title { font-size: 14px; font-weight: 680; letter-spacing: -0.02em; }\n.app-pkg { margin-top: 2px; color: var(--muted); font-size: 11.5px; font-family: var(--mono); }\n.app-actions { display: flex; gap: 3px; margin-left: auto; }\n.app-meta { display: grid; gap: 8px; margin-top: 16px; padding-top: 14px; border-top: 1px solid var(--line); }\n.meta-line { display: flex; align-items: center; gap: 8px; color: var(--muted); font-size: 11.5px; min-width: 0; }\n.meta-line svg { flex: none; width: 14px; height: 14px; color: var(--muted-2); }\n.meta-line .value { color: #c6d2e6; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }\n.app-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 14px; }\n.app-foot .date { color: var(--muted-2); font-size: 10.5px; }\n\n/* ---------- Keys ---------- */\n.key-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 14px; }\n.key-card { position: relative; padding: 18px; border-radius: var(--radius); border: 1px solid var(--line); background: linear-gradient(160deg, rgba(17, 27, 49, 0.78), rgba(8, 14, 27, 0.9)); overflow: hidden; }\n.key-card::after { content: \"\"; position: absolute; right: -40px; bottom: -50px; width: 130px; height: 130px; border-radius: 50%; background: radial-gradient(circle, rgba(34, 211, 238, 0.1), transparent 68%); pointer-events: none; }\n.key-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; }\n.key-code { margin-top: 15px; display: flex; align-items: center; gap: 9px; padding: 11px 12px; border-radius: 10px; border: 1px dashed rgba(148, 163, 184, 0.22); background: rgba(3, 7, 18, 0.45); }\n.key-code .prefix { font-family: var(--mono); font-size: 13px; color: #d8e4f8; letter-spacing: 0.04em; }\n.key-code .mask { color: var(--muted-2); font-family: var(--mono); font-size: 13px; letter-spacing: 0.1em; }\n.key-meta { display: grid; gap: 6px; margin-top: 13px; }\n.key-actions { display: flex; gap: 7px; margin-top: 15px; flex-wrap: wrap; }\n.key-actions .btn { flex: 1; min-width: 78px; }\n.key-note { margin-top: 12px; padding: 9px 10px; border-radius: 9px; background: rgba(251, 191, 36, 0.07); border: 1px solid rgba(251, 191, 36, 0.14); color: #e8d9a8; font-size: 11px; line-height: 1.5; }\n\n/* Responsive breakpoints and reduced motion. */\n\n/* ---------- Responsive ---------- */\n@media (max-width: 1180px) {\n  .stats-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }\n  .split { grid-template-columns: 1fr; }\n}\n@media (max-width: 980px) {\n  .app-shell { grid-template-columns: 1fr; }\n  .sidebar { display: none; }\n  .sidebar.open { display: flex; position: fixed; inset: 0 auto 0 0; width: min(290px, 84vw); z-index: 80; background: #0a1222; box-shadow: 30px 0 80px rgba(0, 0, 0, 0.5); }\n  .mobile-menu { display: grid; }\n  .topbar { height: 60px; }\n  .content { padding: 20px 16px 96px; }\n  .bottom-nav {\n    display: grid; position: fixed; left: 12px; right: 12px; bottom: 12px; z-index: 60;\n    grid-template-columns: repeat(5, 1fr); gap: 2px; padding: 7px;\n    border-radius: 18px; border: 1px solid var(--line-strong);\n    background: rgba(9, 15, 29, 0.92); backdrop-filter: blur(20px);\n    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);\n  }\n  .bottom-nav button { display: flex; flex-direction: column; align-items: center; gap: 4px; border: 0; background: transparent; color: var(--muted-2); padding: 7px 2px; border-radius: 12px; font-size: 9.5px; font-weight: 600; }\n  .bottom-nav button svg { width: 19px; height: 19px; }\n  .bottom-nav button.active { color: #e9e4ff; background: rgba(139, 92, 246, 0.16); }\n  .auth-shell { grid-template-columns: 1fr; }\n  .auth-brand { display: none; }\n  .auth-panel { min-height: 100vh; padding: 22px 16px; }\n  .auth-card { padding: 24px; border-radius: 22px; }\n  .toast-root { bottom: 88px; right: 14px; width: calc(100vw - 28px); }\n}\n@media (max-width: 720px) {\n  .stats-grid { grid-template-columns: 1fr 1fr; gap: 10px; }\n  .stat-card { padding: 14px; }\n  .stat-value { font-size: 24px; }\n  .page-head { align-items: flex-start; }\n  .page-title { font-size: 28px; }\n  .form-grid { grid-template-columns: 1fr; }\n  .app-grid, .key-grid { grid-template-columns: 1fr; }\n  .modal { margin-top: 3vh; max-height: calc(100vh - 24px); border-radius: 18px; }\n  .modal-body { padding: 16px 18px; }\n  .modal-head, .modal-foot { padding-left: 18px; padding-right: 18px; }\n  .copy-box { flex-direction: column; align-items: stretch; }\n  .copy-box .btn { width: 100%; }\n  .table th, .table td { padding-left: 12px; padding-right: 12px; }\n  .auth-title { font-size: 44px; }\n  .quick-grid { grid-template-columns: 1fr; }\n  .topbar-crumb { display: none; }\n  .page-actions { width: 100%; }\n  .page-actions .btn { flex: 1; }\n  .pagination { flex-direction: column; align-items: flex-start; }\n}\n@media (max-width: 420px) {\n  .stats-grid { grid-template-columns: 1fr; }\n  .key-actions .btn { flex: 1 1 100%; }\n}\n@media (prefers-reduced-motion: reduce) {\n  *, *::before, *::after { animation-duration: 0.001ms !important; animation-iteration-count: 1 !important; transition-duration: 0.001ms !important; scroll-behavior: auto !important; }\n}\n","/assets/app.js":"(() => {\n  \"use strict\";\n\n// DOM and form field helpers.\n\n  const $ = (sel, root = document) => root.querySelector(sel);\n  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));\n  const field = (form, name) => form.querySelector(`[name=\"${name}\"]`);\n  const fieldValue = (form, name) => String(field(form, name)?.value ?? \"\").trim();\n  const fieldRaw = (form, name) => String(field(form, name)?.value ?? \"\");\n\n// Inline SVG icon set.\n\n  const ICONS = {\n    dashboard: '<rect x=\"3\" y=\"3\" width=\"7\" height=\"7\" rx=\"1.6\"/><rect x=\"14\" y=\"3\" width=\"7\" height=\"7\" rx=\"1.6\"/><rect x=\"3\" y=\"14\" width=\"7\" height=\"7\" rx=\"1.6\"/><rect x=\"14\" y=\"14\" width=\"7\" height=\"7\" rx=\"1.6\"/>',\n    apps: '<rect x=\"4\" y=\"4\" width=\"16\" height=\"16\" rx=\"3\"/><path d=\"M9 9h6v6H9z\"/>',\n    key: '<circle cx=\"8\" cy=\"15\" r=\"4\"/><path d=\"M10.8 12.2 20 3m-4 4 3 3\"/>',\n    user: '<circle cx=\"12\" cy=\"8\" r=\"4\"/><path d=\"M4 21a8 8 0 0 1 16 0\"/>',\n    users: '<path d=\"M17 21a5 5 0 0 0-10 0\"/><circle cx=\"12\" cy=\"8\" r=\"4\"/><path d=\"M22 21a4 4 0 0 0-2.5-3.7\"/>',\n    shield: '<path d=\"M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3z\"/><path d=\"m9 12 2 2 4-4\"/>',\n    plus: '<path d=\"M12 5v14M5 12h14\"/>',\n    copy: '<rect x=\"9\" y=\"9\" width=\"11\" height=\"11\" rx=\"2\"/><path d=\"M5 15V5a2 2 0 0 1 2-2h8\"/>',\n    trash: '<path d=\"M4 7h16M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2m-9 0 1 13h8l1-13\"/>',\n    edit: '<path d=\"M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z\"/><path d=\"m14 6 4 4\"/>',\n    logout: '<path d=\"M10 17l5-5-5-5\"/><path d=\"M15 12H3\"/><path d=\"M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4\"/>',\n    search: '<circle cx=\"11\" cy=\"11\" r=\"7\"/><path d=\"m20 20-3.5-3.5\"/>',\n    chevron: '<path d=\"m9 18 6-6-6-6\"/>',\n    check: '<path d=\"m5 13 4 4L19 7\"/>',\n    x: '<path d=\"M6 6l12 12M18 6 6 18\"/>',\n    refresh: '<path d=\"M20 11a8 8 0 0 0-14.9-3M4 4v4h4\"/><path d=\"M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4\"/>',\n    external: '<path d=\"M14 3h7v7\"/><path d=\"M21 3 10 14\"/><path d=\"M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5\"/>',\n    menu: '<path d=\"M4 6h16M4 12h16M4 18h16\"/>',\n    sparkles: '<path d=\"m12 3 1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8L12 3z\"/>',\n    link: '<path d=\"M10 13a5 5 0 0 0 7.5.5l2-2a5 5 0 0 0-7-7l-1.2 1.2\"/><path d=\"M14 11a5 5 0 0 0-7.5-.5l-2 2a5 5 0 0 0 7 7l1.2-1.2\"/>',\n    calendar: '<rect x=\"3\" y=\"5\" width=\"18\" height=\"16\" rx=\"2\"/><path d=\"M8 3v4M16 3v4M3 11h18\"/>',\n    activity: '<path d=\"M3 12h4l3-8 4 16 3-8h4\"/>',\n    ticket: '<path d=\"M3 9a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4V9z\"/><path d=\"M13 7v10\"/>',\n    info: '<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 11v5M12 8h.01\"/>',\n    alert: '<path d=\"M12 3 2 21h20L12 3z\"/><path d=\"M12 9v5M12 18h.01\"/>',\n    server: '<rect x=\"3\" y=\"4\" width=\"18\" height=\"7\" rx=\"2\"/><rect x=\"3\" y=\"13\" width=\"18\" height=\"7\" rx=\"2\"/><path d=\"M7 7h.01M7 16h.01\"/>',\n    smartphone: '<rect x=\"6\" y=\"2\" width=\"12\" height=\"20\" rx=\"3\"/><path d=\"M11 18h2\"/>',\n    lock: '<rect x=\"4\" y=\"10\" width=\"16\" height=\"11\" rx=\"2\"/><path d=\"M8 10V7a4 4 0 0 1 8 0v3\"/>',\n  };\n\n  function icon(name, size = 18) {\n    const body = ICONS[name] || ICONS.sparkles;\n    return `<svg viewBox=\"0 0 24 24\" width=\"${size}\" height=\"${size}\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\">${body}</svg>`;\n  }\n\n// Application state.\n\n  const state = {\n    user: null,\n    csrf: null,\n    config: null,\n    route: \"dashboard\",\n    apps: [],\n    keys: [],\n    admin: { overview: null, users: [], referrals: [], tab: \"overview\" },\n    activeModalClose: null,\n    adminWarningDismissed: false,\n  };\n\n// Formatting, clipboard and debounce helpers.\n\n  function esc(value) {\n    return String(value ?? \"\").replace(/[&<>\"']/g, (ch) => ({\n      \"&\": \"&amp;\", \"<\": \"&lt;\", \">\": \"&gt;\", '\"': \"&quot;\", \"'\": \"&#39;\",\n    }[ch]));\n  }\n\n  function initials(name) {\n    return String(name || \"?\").slice(0, 2).toUpperCase();\n  }\n\n  function fmtDate(iso) {\n    if (!iso) return \"—\";\n    const d = new Date(iso);\n    if (Number.isNaN(d.getTime())) return \"—\";\n    return d.toLocaleDateString(undefined, { month: \"short\", day: \"numeric\", year: \"numeric\" });\n  }\n\n  function toLocalInput(iso) {\n    if (!iso) return \"\";\n    const d = new Date(iso);\n    if (Number.isNaN(d.getTime())) return \"\";\n    const pad = (n) => String(n).padStart(2, \"0\");\n    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;\n  }\n\n  function relativeTime(iso) {\n    if (!iso) return \"—\";\n    const t = new Date(iso).getTime();\n    if (!Number.isFinite(t)) return \"—\";\n    const diff = Date.now() - t;\n    if (diff < 60_000) return \"just now\";\n    if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;\n    if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;\n    if (diff < 604_800_000) return `${Math.floor(diff / 86_400_000)}d ago`;\n    return fmtDate(iso);\n  }\n\n  function debounce(fn, wait = 250) {\n    let timer = 0;\n    return (...args) => {\n      clearTimeout(timer);\n      timer = setTimeout(() => fn(...args), wait);\n    };\n  }\n\n  async function copyText(text) {\n    try {\n      await navigator.clipboard.writeText(text);\n      return true;\n    } catch {\n      const area = document.createElement(\"textarea\");\n      area.value = text;\n      area.style.position = \"fixed\";\n      area.style.opacity = \"0\";\n      document.body.appendChild(area);\n      area.select();\n      let ok = false;\n      try { ok = document.execCommand(\"copy\"); } catch { ok = false; }\n      area.remove();\n      return ok;\n    }\n  }\n\n// Status, role and audit action badges.\n\n  function statusBadge(status) {\n    const cls = status === \"active\" ? \"success\" : status === \"suspended\" ? \"danger\" : \"muted\";\n    return `<span class=\"badge badge-${cls}\">${esc(status)}</span>`;\n  }\n\n  function roleBadge(role) {\n    return `<span class=\"badge ${role === \"professor\" ? \"badge-accent\" : \"badge-muted\"}\">${role === \"professor\" ? \"Professor\" : \"User\"}</span>`;\n  }\n\n  const ACTION_LABELS = {\n    login: \"Signed in\",\n    \"login.failed\": \"Failed sign-in\",\n    logout: \"Signed out\",\n    register: \"Account created\",\n    \"app.create\": \"App added\",\n    \"app.update\": \"App updated\",\n    \"app.delete\": \"App deleted\",\n    \"key.create\": \"Key generated\",\n    \"key.copy\": \"Key copied\",\n    \"key.revoke\": \"Key revoked\",\n    \"key.delete\": \"Key deleted\",\n    \"password.change\": \"Password changed\",\n    \"professor.bootstrap\": \"Professor created\",\n    \"professor.setup\": \"Professor set up\",\n    \"user.suspend\": \"User suspended\",\n    \"user.reactivate\": \"User reactivated\",\n    \"user.revoke_keys\": \"User keys revoked\",\n    \"referral.create\": \"Referral created\",\n    \"referral.update\": \"Referral updated\",\n    \"referral.enable\": \"Referral enabled\",\n    \"referral.disable\": \"Referral disabled\",\n    \"referral.revoke\": \"Referral revoked\",\n    \"referral.default\": \"Default referral set\",\n    \"referral.default_clear\": \"Default referral cleared\",\n  };\n\n  function actionLabel(action) {\n    return ACTION_LABELS[action] || String(action || \"Activity\").replace(/[._]/g, \" \");\n  }\n\n  function actionIcon(action) {\n    if (String(action).startsWith(\"app.\")) return \"apps\";\n    if (String(action).startsWith(\"key.\")) return \"key\";\n    if (String(action).startsWith(\"referral.\")) return \"ticket\";\n    if (String(action).startsWith(\"user.\")) return \"users\";\n    if (String(action).includes(\"password\")) return \"lock\";\n    if (String(action).includes(\"login\")) return \"shield\";\n    return \"activity\";\n  }\n\n// API client and form request helpers.\n\n  async function api(path, options = {}) {\n    const method = options.method || \"GET\";\n    const headers = new Headers(options.headers || {});\n    if (options.body && !headers.has(\"content-type\")) headers.set(\"content-type\", \"application/json\");\n    if (![\"GET\", \"HEAD\"].includes(method) && state.csrf) headers.set(\"x-csrf-token\", state.csrf);\n    const res = await fetch(path, { ...options, method, headers, credentials: \"same-origin\" });\n    const text = await res.text();\n    let data = {};\n    try { data = text ? JSON.parse(text) : {}; } catch { data = { message: text }; }\n    if (!res.ok) {\n      if (res.status === 401 && state.user) {\n        state.user = null;\n        state.csrf = null;\n        renderAuth();\n      }\n      const err = new Error(data.message || \"Request failed\");\n      err.code = data.error;\n      err.status = res.status;\n      throw err;\n    }\n    return data;\n  }\n\n  function setButtonBusy(btn, busy) {\n    if (!btn) return;\n    btn.classList.toggle(\"loading\", busy);\n    btn.disabled = busy;\n  }\n\n  function showFormError(form, message) {\n    const box = form?.querySelector(\".form-error\") || $(\"#auth-error\");\n    if (box) {\n      box.textContent = message;\n      box.classList.add(\"show\");\n      box.scrollIntoView?.({ behavior: \"smooth\", block: \"nearest\" });\n    }\n    toast(message, \"error\");\n  }\n\n// Toasts, modals, skeletons and error views.\n\n  function toast(message, type = \"success\") {\n    const root = $(\"#toast-root\");\n    if (!root) return;\n    const el = document.createElement(\"div\");\n    el.className = `toast ${type}`;\n    const glyph = type === \"error\" ? \"alert\" : type === \"info\" ? \"info\" : \"check\";\n    el.innerHTML = `<span class=\"tick\">${icon(glyph, 14)}</span><span class=\"msg\">${esc(message)}</span><button class=\"close\" aria-label=\"Dismiss\">${icon(\"x\", 12)}</button>`;\n    root.appendChild(el);\n    const remove = () => {\n      if (!el.isConnected) return;\n      el.classList.add(\"removing\");\n      setTimeout(() => el.remove(), 240);\n    };\n    el.querySelector(\".close\").onclick = remove;\n    setTimeout(remove, type === \"error\" ? 6500 : 3800);\n  }\n\n  function openModal({ title, subtitle = \"\", body, footer = \"\", wide = false, narrow = false, onMount, onClose }) {\n    closeModal();\n    const root = $(\"#modal-root\");\n    const size = wide ? \"wide\" : narrow ? \"narrow\" : \"\";\n    root.innerHTML = `\n      <div class=\"modal-root open\">\n        <div class=\"modal-backdrop\" data-close></div>\n        <div class=\"modal ${size}\" role=\"dialog\" aria-modal=\"true\" aria-label=\"${esc(title)}\">\n          <div class=\"modal-head\">\n            <div><h3>${esc(title)}</h3>${subtitle ? `<p>${esc(subtitle)}</p>` : \"\"}</div>\n            <button class=\"icon-btn\" data-close aria-label=\"Close\">${icon(\"x\", 16)}</button>\n          </div>\n          <div class=\"modal-body\">${body}</div>\n          ${footer ? `<div class=\"modal-foot\">${footer}</div>` : \"\"}\n        </div>\n      </div>`;\n    document.body.style.overflow = \"hidden\";\n    state.activeModalClose = onClose || null;\n    root.querySelectorAll(\"[data-close]\").forEach((el) => {\n      el.addEventListener(\"click\", () => closeModal());\n    });\n    if (onMount) onMount(root.querySelector(\".modal\"));\n  }\n\n  function closeModal() {\n    const root = $(\"#modal-root\");\n    if (!root) return;\n    const had = root.innerHTML.trim().length > 0;\n    root.innerHTML = \"\";\n    document.body.style.overflow = \"\";\n    const cb = state.activeModalClose;\n    state.activeModalClose = null;\n    if (had && cb) cb();\n  }\n\n  function confirmDialog({ title, message, confirmText = \"Confirm\", danger = true, iconName = \"alert\" }) {\n    return new Promise((resolve) => {\n      let settled = false;\n      const done = (value) => {\n        if (settled) return;\n        settled = true;\n        closeModal();\n        resolve(value);\n      };\n      openModal({\n        title,\n        narrow: true,\n        body: `<div class=\"confirm-icon\">${icon(iconName, 20)}</div><div class=\"confirm-message\">${message}</div>`,\n        footer: `<button class=\"btn\" data-confirm-cancel>Cancel</button><button class=\"btn ${danger ? \"btn-danger\" : \"btn-primary\"}\" data-confirm-ok>${esc(confirmText)}</button>`,\n        onMount(modal) {\n          modal.querySelector(\"[data-confirm-cancel]\").onclick = () => done(false);\n          modal.querySelector(\"[data-confirm-ok]\").onclick = () => done(true);\n        },\n        onClose() { if (!settled) { settled = true; resolve(false); } },\n      });\n    });\n  }\n\n  function skeletonFor(route) {\n    if (route === \"dashboard\") {\n      return `<div class=\"page\"><div class=\"sk-line skeleton\" style=\"width:180px;height:18px\"></div><div class=\"sk-line skeleton\" style=\"width:320px;height:38px;margin-top:12px\"></div><div class=\"stats-grid\" style=\"margin-top:24px\">${'<div class=\"sk-stat skeleton\"></div>'.repeat(4)}</div><div class=\"split\" style=\"margin-top:16px\"><div class=\"sk-card skeleton\"></div><div class=\"sk-card skeleton\"></div></div></div>`;\n    }\n    return `<div class=\"page\"><div class=\"sk-line skeleton\" style=\"width:160px;height:16px\"></div><div class=\"sk-line skeleton\" style=\"width:280px;height:36px;margin-top:12px\"></div><div class=\"app-grid\" style=\"margin-top:24px\">${'<div class=\"sk-card skeleton\"></div>'.repeat(3)}</div></div>`;\n  }\n\n  function renderError(view, err) {\n    const message = err?.message || \"Something went wrong.\";\n    view.innerHTML = `<div class=\"page\"><div class=\"empty\"><div class=\"empty-icon\">${icon(\"alert\", 24)}</div><h3>Could not load this page</h3><p>${esc(message)}</p><button class=\"btn btn-primary\" onclick=\"location.reload()\">${icon(\"refresh\", 15)} Retry</button></div></div>`;\n  }\n\n// Login and registration page.\n\n  /* ------------------------------------------------------------------ */\n  /* Auth                                                               */\n  /* ------------------------------------------------------------------ */\n\n  function renderAuth(mode = \"login\") {\n    state.user = null;\n    state.csrf = null;\n    document.title = \"CrackLib · Sign in\";\n    const referral = state.config?.default_referral_code || \"\";\n    const isLogin = mode === \"login\";\n    $(\"#app\").innerHTML = `\n      <div class=\"auth-shell\">\n        <section class=\"auth-brand\">\n          <div class=\"brand-row\">\n            <div class=\"logo-mark\">CL</div>\n            <div><div class=\"brand-name\">CrackLib</div><div class=\"brand-tag\">Native library cloud</div></div>\n          </div>\n          <div class=\"auth-copy\">\n            <div class=\"auth-kicker\"><i></i> Premium control panel</div>\n            <h1 class=\"auth-title\">Your apps.<br><span>Your libraries.</span><br>One panel.</h1>\n            <p class=\"auth-sub\">Register a package, point it at a native library and issue a key. CrackLib resolves the right config for every request — instantly.</p>\n            <div class=\"auth-points\">\n              <div class=\"auth-point\"><span class=\"tick\">${icon(\"check\", 13)}</span><span>Per-app library mapping with package-level control.</span></div>\n              <div class=\"auth-point\"><span class=\"tick\">${icon(\"check\", 13)}</span><span>Two active keys per account, copyable at any time.</span></div>\n              <div class=\"auth-point\"><span class=\"tick\">${icon(\"check\", 13)}</span><span>Professor tools for users, referrals and audit history.</span></div>\n            </div>\n          </div>\n          <div class=\"auth-foot\">CrackLib · Built for speed, privacy and clean mobile workflows.</div>\n        </section>\n        <section class=\"auth-panel\">\n          <div class=\"auth-card\">\n            <h2>${isLogin ? \"Welcome back\" : \"Create your account\"}</h2>\n            <p class=\"sub\">${isLogin ? \"Sign in to manage your apps and keys.\" : \"Use the referral code from your professor.\"}</p>\n            <div class=\"auth-tabs\">\n              <button class=\"auth-tab ${isLogin ? \"active\" : \"\"}\" data-auth-tab=\"login\">Sign in</button>\n              <button class=\"auth-tab ${!isLogin ? \"active\" : \"\"}\" data-auth-tab=\"register\">Register</button>\n            </div>\n            <form class=\"auth-form\" id=\"auth-form\" novalidate>\n              <div class=\"field\">\n                <label for=\"auth-username\">Username</label>\n                <input class=\"input\" id=\"auth-username\" name=\"username\" autocomplete=\"username\" placeholder=\"your_username\" maxlength=\"24\" required>\n              </div>\n              <div class=\"field\">\n                <label for=\"auth-password\">Password</label>\n                <input class=\"input\" id=\"auth-password\" name=\"password\" type=\"password\" autocomplete=\"${isLogin ? \"current-password\" : \"new-password\"}\" placeholder=\"At least 8 characters\" maxlength=\"128\" required>\n              </div>\n              ${isLogin ? \"\" : `\n                <div class=\"field\">\n                  <label for=\"auth-referral\">Referral code</label>\n                  <input class=\"input\" id=\"auth-referral\" name=\"referral_code\" placeholder=\"ARC-XXXXXX\" value=\"${esc(referral)}\" autocomplete=\"off\" maxlength=\"64\" required>\n                  <div class=\"hint\">${state.config?.default_referral_valid ? `Default code <b>${esc(referral)}</b> is active and prefilled.` : \"Ask your professor for a valid referral code.\"}</div>\n                </div>`}\n              <div class=\"form-error\" id=\"auth-error\"></div>\n              <button class=\"btn btn-primary btn-block\" type=\"submit\" id=\"auth-submit\">${isLogin ? \"Sign in\" : \"Create account\"} ${icon(\"chevron\", 15)}</button>\n            </form>\n            <div class=\"auth-note\">${isLogin ? `First run? The bootstrap account is <b>admin</b> / <b>admin123</b>. Change the password immediately.` : `Registration is limited by referral capacity. Never share your password.`}</div>\n          </div>\n        </section>\n      </div>`;\n    $$(\"[data-auth-tab]\").forEach((btn) => {\n      btn.addEventListener(\"click\", () => renderAuth(btn.dataset.authTab));\n    });\n    const form = $(\"#auth-form\");\n    form.addEventListener(\"submit\", async (event) => {\n      event.preventDefault();\n      const submit = $(\"#auth-submit\");\n      const errorBox = $(\"#auth-error\");\n      errorBox.classList.remove(\"show\");\n      const payload = {\n        username: fieldValue(form, \"username\"),\n        password: fieldRaw(form, \"password\"),\n      };\n      if (!payload.username || !payload.password) {\n        showFormError(form, \"Enter your username and password.\");\n        return;\n      }\n      if (!isLogin) {\n        payload.referral_code = fieldValue(form, \"referral_code\").toUpperCase();\n        if (!payload.referral_code) {\n          showFormError(form, \"A referral code is required.\");\n          return;\n        }\n      }\n      setButtonBusy(submit, true);\n      try {\n        const data = await api(`/api/auth/${isLogin ? \"login\" : \"register\"}`, {\n          method: \"POST\",\n          body: JSON.stringify(payload),\n        });\n        state.user = data.user;\n        state.csrf = data.csrf_token;\n        api(\"/api/public/config\").then((cfg) => { state.config = cfg; }).catch(() => {});\n        location.hash = \"#/dashboard\";\n        renderShell();\n        routeFromHash();\n        toast(isLogin ? `Welcome back, ${data.user.username}.` : \"Account created. You are signed in.\");\n      } catch (err) {\n        showFormError(form, err.message);\n        field(form, \"password\")?.focus?.();\n      } finally {\n        setButtonBusy(submit, false);\n      }\n    });\n    setTimeout(() => $(\"#auth-username\")?.focus?.(), 30);\n  }\n\n// Application shell, navigation and router.\n\n  /* ------------------------------------------------------------------ */\n  /* Shell                                                              */\n  /* ------------------------------------------------------------------ */\n\n  function navItems() {\n    const items = [\n      [\"dashboard\", \"Dashboard\", \"dashboard\"],\n      [\"apps\", \"Apps\", \"apps\"],\n      [\"keys\", \"Keys\", \"key\"],\n      [\"profile\", \"Profile\", \"user\"],\n    ];\n    if (state.user?.role === \"professor\") items.push([\"admin\", \"Admin\", \"shield\"]);\n    return items;\n  }\n\n  function renderShell() {\n    const user = state.user;\n    if (!user) return renderAuth();\n    const items = navItems();\n    const mainItems = items.filter(([route]) => route !== \"admin\");\n    const navHtml = mainItems.map(([route, label, iconName]) => `\n      <button class=\"nav-item ${state.route === route ? \"active\" : \"\"}\" data-nav=\"${route}\">\n        ${icon(iconName, 18)}<span>${label}</span>\n      </button>`).join(\"\");\n    const mobileItems = [\n      [\"dashboard\", \"Home\", \"dashboard\"],\n      [\"apps\", \"Apps\", \"apps\"],\n      [\"keys\", \"Keys\", \"key\"],\n      [\"profile\", \"Profile\", \"user\"],\n    ];\n    if (user.role === \"professor\") mobileItems.push([\"admin\", \"Admin\", \"shield\"]);\n    else mobileItems.push([\"logout\", \"Sign out\", \"logout\"]);\n    const bottomHtml = mobileItems.map(([route, label, iconName]) => `\n      <button class=\"${state.route === route ? \"active\" : \"\"}\" data-mobile=\"${route}\">\n        ${icon(iconName, 19)}<span>${label}</span>\n      </button>`).join(\"\");\n    $(\"#app\").innerHTML = `\n      <div class=\"app-shell\">\n        <aside class=\"sidebar\" id=\"sidebar\">\n          <div class=\"sidebar-brand\">\n            <div class=\"logo-mark\">CL</div>\n            <div><div class=\"brand-name\">CrackLib</div><div class=\"brand-tag\">Control panel</div></div>\n          </div>\n          <div class=\"nav\">\n            <div class=\"nav-label\">Workspace</div>\n            ${navHtml}\n            ${user.role === \"professor\" ? `<div class=\"nav-label\">Management</div>${items.filter(([r]) => r === \"admin\").map(([r, l, i]) => `<button class=\"nav-item ${state.route === r ? \"active\" : \"\"}\" data-nav=\"${r}\">${icon(i, 18)}<span>${l}</span></button>`).join(\"\")}` : \"\"}\n          </div>\n          <div class=\"sidebar-spacer\"></div>\n          <div class=\"sidebar-card\">\n            <h4>Need a new key?</h4>\n            <p>Each account can keep two active keys. Old keys can be copied or deleted anytime.</p>\n            <button class=\"btn btn-sm btn-primary\" data-quick-key>${icon(\"plus\", 14)} Generate key</button>\n          </div>\n          <div class=\"user-card\">\n            <div class=\"avatar\">${esc(initials(user.username))}</div>\n            <div class=\"meta\"><div class=\"name\">${esc(user.username)}</div><div class=\"role\">${user.role === \"professor\" ? \"Professor\" : \"Member\"}</div></div>\n            <button class=\"icon-btn\" data-logout title=\"Sign out\" aria-label=\"Sign out\">${icon(\"logout\", 16)}</button>\n          </div>\n        </aside>\n        <div class=\"main\">\n          <header class=\"topbar\">\n            <button class=\"icon-btn mobile-menu\" id=\"menu-btn\" aria-label=\"Open menu\">${icon(\"menu\", 19)}</button>\n            <div><div class=\"topbar-title\" id=\"topbar-title\">Dashboard</div><div class=\"topbar-crumb\" id=\"topbar-crumb\">Workspace / Overview</div></div>\n            <div class=\"topbar-spacer\"></div>\n            <div class=\"topbar-actions\">\n              <button class=\"icon-btn\" data-refresh title=\"Refresh\" aria-label=\"Refresh\">${icon(\"refresh\", 17)}</button>\n              <div class=\"avatar sm\" title=\"${esc(user.username)}\">${esc(initials(user.username))}</div>\n            </div>\n          </header>\n          <main class=\"content\" id=\"view\"></main>\n        </div>\n      </div>\n      <nav class=\"bottom-nav\">${bottomHtml}</nav>`;\n    $$(\"[data-nav]\").forEach((btn) => {\n      btn.addEventListener(\"click\", () => {\n        $(\"#sidebar\")?.classList.remove(\"open\");\n        location.hash = `#/${btn.dataset.nav}`;\n      });\n    });\n    $$(\"[data-mobile]\").forEach((btn) => {\n      btn.addEventListener(\"click\", () => {\n        if (btn.dataset.mobile === \"logout\") return doLogout();\n        location.hash = `#/${btn.dataset.mobile}`;\n      });\n    });\n    $(\"[data-logout]\")?.addEventListener(\"click\", doLogout);\n    $(\"[data-refresh]\")?.addEventListener(\"click\", () => {\n      routeFromHash();\n      toast(\"Refreshed.\", \"info\");\n    });\n    $(\"[data-quick-key]\")?.addEventListener(\"click\", () => generateKey());\n    $(\"#menu-btn\")?.addEventListener(\"click\", () => $(\"#sidebar\")?.classList.toggle(\"open\"));\n    updateTopbar();\n  }\n\n  async function doLogout() {\n    const ok = await confirmDialog({\n      title: \"Sign out?\",\n      message: \"You will need your username and password to sign back in.\",\n      confirmText: \"Sign out\",\n      danger: false,\n      iconName: \"logout\",\n    });\n    if (!ok) return;\n    try { await api(\"/api/auth/logout\", { method: \"POST\" }); } catch { /* ignore */ }\n    state.user = null;\n    state.csrf = null;\n    state.apps = [];\n    state.keys = [];\n    renderAuth();\n    toast(\"Signed out.\", \"info\");\n  }\n\n  function updateTopbar() {\n    const route = state.route;\n    const titles = {\n      dashboard: [\"Dashboard\", \"Workspace / Overview\"],\n      apps: [\"Apps\", \"Workspace / Apps\"],\n      keys: [\"Keys\", \"Workspace / Keys\"],\n      profile: [\"Profile\", \"Account / Profile\"],\n      admin: [\"Admin\", \"Management / Overview\"],\n    };\n    const [title, crumb] = titles[route] || titles.dashboard;\n    const t = $(\"#topbar-title\");\n    const c = $(\"#topbar-crumb\");\n    if (t) t.textContent = title;\n    if (c) c.textContent = crumb;\n    $$(\".nav-item[data-nav]\").forEach((el) => el.classList.toggle(\"active\", el.dataset.nav === route));\n    $$(\".bottom-nav [data-mobile]\").forEach((el) => el.classList.toggle(\"active\", el.dataset.mobile === route));\n    document.title = `${title} · CrackLib`;\n  }\n\n  const ROUTES = {\n    dashboard: { title: \"Dashboard\", render: renderDashboard },\n    apps: { title: \"Apps\", render: renderApps },\n    keys: { title: \"Keys\", render: renderKeys },\n    profile: { title: \"Profile\", render: renderProfile },\n    admin: { title: \"Admin\", render: renderAdmin, admin: true },\n  };\n\n  function currentRoute() {\n    const hash = location.hash.replace(/^#\\/?/, \"\").split(\"?\")[0];\n    return ROUTES[hash] ? hash : \"dashboard\";\n  }\n\n  function routeFromHash() {\n    if (!state.user) return;\n    let route = currentRoute();\n    if (ROUTES[route].admin && state.user.role !== \"professor\") route = \"dashboard\";\n    state.route = route;\n    updateTopbar();\n    const view = $(\"#view\");\n    if (!view) return;\n    view.innerHTML = skeletonFor(route);\n    ROUTES[route].render(view).catch((err) => renderError(view, err));\n  }\n\n  window.addEventListener(\"hashchange\", routeFromHash);\n  document.addEventListener(\"keydown\", (event) => {\n    if (event.key === \"Escape\" && $(\"#modal-root\")?.children.length) closeModal();\n  });\n\n  document.addEventListener(\"click\", (event) => {\n    const target = event.target?.closest?.(\"[data-dismiss-warning]\");\n    if (!target) return;\n    state.adminWarningDismissed = true;\n    target.closest(\".banner\")?.remove();\n  });\n\n// Dashboard page.\n\n  /* ------------------------------------------------------------------ */\n  /* Dashboard                                                          */\n  /* ------------------------------------------------------------------ */\n\n  function bannerAdmin() {\n    if (state.adminWarningDismissed) return \"\";\n    if (state.user?.role !== \"professor\" || !state.config?.default_admin_warning) return \"\";\n    return `<div class=\"banner\" style=\"margin-bottom:16px\">${icon(\"alert\", 18)}<div><b>Default admin account is in use.</b> Make sure you changed the password before sharing keys.</div><button class=\"btn btn-sm\" data-nav=\"profile\">Change password</button><button class=\"icon-btn\" data-dismiss-warning aria-label=\"Dismiss\">${icon(\"x\", 16)}</button></div>`;\n  }\n\n  async function renderDashboard(view) {\n    const data = await api(\"/api/me/overview\");\n    const s = data.stats;\n    const apps = data.recent_apps || [];\n    const activity = data.activity || [];\n    const keyPct = Math.min(100, Math.round((s.active_keys / Math.max(1, s.max_active_keys)) * 100));\n    view.innerHTML = `\n      <div class=\"page\">\n        <div class=\"page-head\">\n          <div>\n            <div class=\"page-eyebrow\">Overview</div>\n            <h1 class=\"page-title\">Hey, ${esc(state.user.username)}</h1>\n            <p class=\"page-sub\">Your apps, keys and account at a glance. Everything resolves from a single clean panel.</p>\n          </div>\n          <div class=\"page-actions\">\n            <button class=\"btn\" data-action=\"new-app\">${icon(\"plus\", 15)} Add app</button>\n            <button class=\"btn btn-primary\" data-action=\"new-key\">${icon(\"key\", 15)} Generate key</button>\n          </div>\n        </div>\n        ${bannerAdmin()}\n        <div class=\"stats-grid\">\n          <div class=\"stat-card\"><div class=\"stat-icon\">${icon(\"apps\", 18)}</div><div class=\"stat-value\">${s.apps}</div><div class=\"stat-label\">Registered apps</div><div class=\"stat-foot\">Package-level library mappings</div></div>\n          <div class=\"stat-card\"><div class=\"stat-icon cyan\">${icon(\"key\", 18)}</div><div class=\"stat-value\">${s.active_keys}<span class=\"muted-2\" style=\"font-size:15px;font-weight:600\"> / ${s.max_active_keys}</span></div><div class=\"stat-label\">Active keys</div><div class=\"stat-foot\">${s.active_keys >= s.max_active_keys ? \"Limit reached\" : `${s.max_active_keys - s.active_keys} slot${s.max_active_keys - s.active_keys === 1 ? \"\" : \"s\"} free`}</div></div>\n          <div class=\"stat-card\"><div class=\"stat-icon green\">${icon(\"shield\", 18)}</div><div class=\"stat-value\" style=\"font-size:22px\">Active</div><div class=\"stat-label\">Account status</div><div class=\"stat-foot\">Member since ${esc(fmtDate(s.member_since))}</div></div>\n          <div class=\"stat-card\"><div class=\"stat-icon pink\">${icon(\"activity\", 18)}</div><div class=\"stat-value\">${activity.length}</div><div class=\"stat-label\">Recent events</div><div class=\"stat-foot\">Latest activity in your account</div></div>\n        </div>\n        <div class=\"split\" style=\"margin-top:16px\">\n          <div class=\"stack\">\n            <div class=\"card\">\n              <div class=\"card-head\"><h3>Recent apps</h3><button class=\"btn btn-sm btn-ghost\" data-nav=\"apps\">View all ${icon(\"chevron\", 13)}</button></div>\n              <div class=\"card-body\">\n                ${apps.length ? `<div class=\"stack\" style=\"gap:0\">${apps.map((app) => `\n                  <div class=\"row\" style=\"padding:11px 0;border-bottom:1px solid var(--line)\">\n                    <div class=\"app-icon\" style=\"width:36px;height:36px;border-radius:10px\">${icon(\"apps\", 16)}</div>\n                    <div class=\"grow\"><div class=\"app-title\" style=\"font-size:13px\">${esc(app.app_name || app.package_name)}</div><div class=\"app-pkg\" style=\"font-size:10.5px\">${esc(app.package_name)}</div></div>\n                    ${statusBadge(app.status)}\n                  </div>`).join(\"\")}</div>` : `<div class=\"empty\" style=\"padding:28px 10px\"><div class=\"empty-icon\">${icon(\"apps\", 22)}</div><h3>No apps yet</h3><p>Register your first package to start resolving libraries.</p><button class=\"btn btn-primary btn-sm\" data-action=\"new-app\">${icon(\"plus\", 14)} Add app</button></div>`}\n              </div>\n            </div>\n            <div class=\"card\">\n              <div class=\"card-head\"><h3>Activity</h3><span class=\"muted tiny\">Last ${activity.length} events</span></div>\n              <div class=\"card-body\">\n                ${activity.length ? `<div class=\"activity\">${activity.map((item) => `\n                  <div class=\"activity-item\">\n                    <div class=\"activity-icon\">${icon(actionIcon(item.action), 14)}</div>\n                    <div class=\"activity-body\"><div class=\"activity-text\"><b>${esc(actionLabel(item.action))}</b>${item.target_type ? ` · ${esc(item.target_type)}` : \"\"}${item.target_id ? ` #${esc(item.target_id)}` : \"\"}</div><div class=\"activity-time\">${esc(relativeTime(item.created_at))}</div></div>\n                  </div>`).join(\"\")}</div>` : `<div class=\"empty\" style=\"padding:28px 10px\"><div class=\"empty-icon\">${icon(\"activity\", 22)}</div><h3>No activity yet</h3><p>Actions you take will appear here.</p></div>`}\n              </div>\n            </div>\n          </div>\n          <div class=\"stack\">\n            <div class=\"card\">\n              <div class=\"card-head\"><h3>Quick actions</h3></div>\n              <div class=\"card-body\">\n                <div class=\"quick-grid\">\n                  <button class=\"quick-card\" data-action=\"new-app\"><span class=\"qi\">${icon(\"plus\", 15)}</span><strong>Add an app</strong><span>Map a package to a .so URL.</span></button>\n                  <button class=\"quick-card\" data-action=\"new-key\"><span class=\"qi\">${icon(\"key\", 15)}</span><strong>Generate key</strong><span>Create a new access key.</span></button>\n                  <button class=\"quick-card\" data-nav=\"apps\"><span class=\"qi\">${icon(\"apps\", 15)}</span><strong>Browse apps</strong><span>Search and edit mappings.</span></button>\n                  <button class=\"quick-card\" data-nav=\"keys\"><span class=\"qi\">${icon(\"copy\", 15)}</span><strong>Copy a key</strong><span>Reveal an existing key.</span></button>\n                </div>\n              </div>\n            </div>\n            <div class=\"card\">\n              <div class=\"card-head\"><h3>Key usage</h3><span class=\"badge badge-accent\">${s.active_keys}/${s.max_active_keys}</span></div>\n              <div class=\"card-body\">\n                <div class=\"progress\"><span style=\"width:${keyPct}%\"></span></div>\n                <p class=\"muted\" style=\"margin-top:12px;font-size:12px;line-height:1.6\">${s.active_keys >= s.max_active_keys ? \"You have reached the active key limit. Revoke or delete a key before generating another.\" : \"Keys are tied to your account and resolve against your registered packages.\"}</p>\n                <button class=\"btn btn-sm\" style=\"margin-top:14px\" data-nav=\"keys\">Manage keys ${icon(\"chevron\", 13)}</button>\n              </div>\n            </div>\n            <div class=\"card\">\n              <div class=\"card-head\"><h3>Account</h3></div>\n              <div class=\"card-body\">\n                <div class=\"detail-list\">\n                  <div class=\"detail-row\"><span class=\"k\">Username</span><span class=\"v\">${esc(state.user.username)}</span></div>\n                  <div class=\"detail-row\"><span class=\"k\">Role</span><span class=\"v\">${roleBadge(state.user.role)}</span></div>\n                  <div class=\"detail-row\"><span class=\"k\">Joined</span><span class=\"v\">${esc(fmtDate(state.user.created_at))}</span></div>\n                </div>\n              </div>\n            </div>\n          </div>\n        </div>\n      </div>`;\n    bindCommonActions(view);\n    $$(\"[data-nav]\", view).forEach((btn) => btn.addEventListener(\"click\", () => { location.hash = `#/${btn.dataset.nav}`; }));\n  }\n\n  function bindCommonActions(view) {\n    $$(\"[data-action='new-app']\", view).forEach((btn) => btn.addEventListener(\"click\", () => openAppModal()));\n    $$(\"[data-action='new-key']\", view).forEach((btn) => btn.addEventListener(\"click\", () => generateKey()));\n  }\n\n// Apps page and app editor modal.\n\n  /* ------------------------------------------------------------------ */\n  /* Apps                                                               */\n  /* ------------------------------------------------------------------ */\n\n  async function renderApps(view) {\n    const data = await api(\"/api/apps?limit=100\");\n    let items = data.items || [];\n    if (state.pendingApp && !items.some((item) => item.id === state.pendingApp.id)) {\n      items = [state.pendingApp, ...items];\n    }\n    if (state.removedAppIds?.size) {\n      items = items.filter((item) => !state.removedAppIds.has(item.id));\n      state.removedAppIds.clear();\n    }\n    state.pendingApp = null;\n    state.apps = items;\n    view.innerHTML = `\n      <div class=\"page\">\n        <div class=\"page-head\">\n          <div><div class=\"page-eyebrow\">Workspace</div><h1 class=\"page-title\">Apps</h1><p class=\"page-sub\">Register a package and point it at the native library the client should load.</p></div>\n          <div class=\"page-actions\"><button class=\"btn btn-primary\" data-new-app>${icon(\"plus\", 15)} Add app</button></div>\n        </div>\n        <div class=\"toolbar\">\n          <div class=\"search\">${icon(\"search\", 16)}<input class=\"input\" id=\"app-search\" placeholder=\"Search package or app name…\" autocomplete=\"off\"></div>\n          <span class=\"muted tiny\" id=\"app-count\">${state.apps.length} app${state.apps.length === 1 ? \"\" : \"s\"}</span>\n        </div>\n        <div id=\"apps-list\"></div>\n      </div>`;\n    const list = $(\"#apps-list\");\n    const search = $(\"#app-search\");\n    const paint = (query = \"\") => {\n      const q = query.trim().toLowerCase();\n      const items = q\n        ? state.apps.filter((app) => `${app.app_name || \"\"} ${app.package_name}`.toLowerCase().includes(q))\n        : state.apps;\n      $(\"#app-count\").textContent = `${items.length} app${items.length === 1 ? \"\" : \"s\"}`;\n      if (!items.length) {\n        list.innerHTML = `<div class=\"empty\"><div class=\"empty-icon\">${icon(\"apps\", 24)}</div><h3>${q ? \"No matches\" : \"No apps yet\"}</h3><p>${q ? \"Try a different package or app name.\" : \"Add your first package and map it to a native library.\"}</p>${q ? \"\" : `<button class=\"btn btn-primary\" data-new-app>${icon(\"plus\", 15)} Add your first app</button>`}</div>`;\n        bindAppActions(list);\n        return;\n      }\n      list.innerHTML = `<div class=\"app-grid\">${items.map((app) => `\n        <div class=\"app-card\">\n          <div class=\"app-top\">\n            <div class=\"app-icon\">${icon(\"apps\", 20)}</div>\n            <div class=\"grow\"><div class=\"app-title\">${esc(app.app_name || app.package_name)}</div><div class=\"app-pkg truncate\">${esc(app.package_name)}</div></div>\n            <div class=\"app-actions\">\n              <button class=\"icon-btn\" data-edit=\"${app.id}\" title=\"Edit\" aria-label=\"Edit\">${icon(\"edit\", 15)}</button>\n              <button class=\"icon-btn\" data-delete=\"${app.id}\" title=\"Delete\" aria-label=\"Delete\">${icon(\"trash\", 15)}</button>\n            </div>\n          </div>\n          <div class=\"app-meta\">\n            <div class=\"meta-line\">${icon(\"server\", 14)}<span class=\"value mono\">${esc(app.lib_name)}</span></div>\n            <div class=\"meta-line\">${icon(\"link\", 14)}<span class=\"value\">${esc(app.url)}</span></div>\n          </div>\n          <div class=\"app-foot\">\n            <span class=\"date\">Added ${esc(relativeTime(app.created_at))}</span>\n            <div class=\"row\" style=\"gap:6px\">\n              ${statusBadge(app.status)}\n              <button class=\"btn btn-sm\" data-copy-url=\"${app.id}\">${icon(\"copy\", 13)} URL</button>\n            </div>\n          </div>\n        </div>`).join(\"\")}</div>`;\n      bindAppActions(list);\n    };\n    search.addEventListener(\"input\", debounce(() => paint(search.value), 120));\n    $(\"#app-search\")?.focus?.();\n    $(\"[data-new-app]\", view)?.addEventListener(\"click\", () => openAppModal());\n    paint();\n  }\n\n  function bindAppActions(root) {\n    $$(\"[data-new-app]\", root).forEach((btn) => btn.addEventListener(\"click\", () => openAppModal()));\n    $$(\"[data-edit]\", root).forEach((btn) => btn.addEventListener(\"click\", () => {\n      const app = state.apps.find((item) => item.id === Number(btn.dataset.edit));\n      if (app) openAppModal(app);\n    }));\n    $$(\"[data-delete]\", root).forEach((btn) => btn.addEventListener(\"click\", async () => {\n      const app = state.apps.find((item) => item.id === Number(btn.dataset.delete));\n      if (!app) return;\n      const ok = await confirmDialog({\n        title: \"Delete app?\",\n        message: `Delete <b>${esc(app.package_name)}</b>? The key owner will no longer resolve this package.`,\n        confirmText: \"Delete app\",\n      });\n      if (!ok) return;\n      try {\n        await api(`/api/apps/${app.id}`, { method: \"DELETE\" });\n        state.removedAppIds = state.removedAppIds || new Set();\n        state.removedAppIds.add(app.id);\n        state.apps = state.apps.filter((item) => item.id !== app.id);\n        state.route = \"apps\";\n        routeFromHash();\n        toast(\"App deleted.\");\n      } catch (err) { toast(err.message, \"error\"); }\n    }));\n    $$(\"[data-copy-url]\", root).forEach((btn) => btn.addEventListener(\"click\", async () => {\n      const app = state.apps.find((item) => item.id === Number(btn.dataset.copyUrl));\n      if (!app) return;\n      const ok = await copyText(app.url);\n      toast(ok ? \"App URL copied.\" : \"Could not copy URL.\", ok ? \"success\" : \"error\");\n    }));\n  }\n\n  function openAppModal(app = null) {\n    const editing = Boolean(app);\n    openModal({\n      title: editing ? \"Edit app\" : \"Add app\",\n      subtitle: editing ? \"Update the package mapping. Changes apply on the next resolve.\" : \"Map an Android package to a native library URL.\",\n      body: `\n        <form id=\"app-form\" class=\"auth-form\" novalidate>\n          <div class=\"form-grid\">\n            <div class=\"field full\"><label for=\"app-name\">App name <span class=\"muted-2\">(optional)</span></label><input class=\"input\" id=\"app-name\" name=\"app_name\" maxlength=\"64\" placeholder=\"My Game\" value=\"${esc(app?.app_name || \"\")}\"></div>\n            <div class=\"field full\"><label for=\"app-pkg\">Package name</label><input class=\"input\" id=\"app-pkg\" name=\"package_name\" placeholder=\"com.example.game\" value=\"${esc(app?.package_name || \"\")}\" required><div class=\"hint\">Each dot-separated segment must start with a letter.</div></div>\n            <div class=\"field\"><label for=\"app-lib\">Library name</label><input class=\"input\" id=\"app-lib\" name=\"lib_name\" placeholder=\"libarc.so\" value=\"${esc(app?.lib_name || \"\")}\" required><div class=\"hint\">.so is added automatically.</div></div>\n            <div class=\"field\"><label for=\"app-url\">Library URL</label><input class=\"input\" id=\"app-url\" name=\"url\" placeholder=\"https://example.com/libarc.so\" value=\"${esc(app?.url || \"\")}\" required><div class=\"hint\">HTTPS, or HTTP for native/LAN setups.</div></div>\n          </div>\n          <div class=\"form-error\" id=\"app-error\"></div>\n          <div class=\"form-actions\">\n            <button type=\"button\" class=\"btn\" data-cancel>Cancel</button>\n            <button type=\"submit\" class=\"btn btn-primary\" id=\"app-save\">${editing ? \"Save changes\" : \"Add app\"} ${icon(\"check\", 14)}</button>\n          </div>\n        </form>`,\n      onMount(modal) {\n        const form = $(\"#app-form\", modal);\n        modal.querySelector(\"[data-cancel]\").onclick = () => closeModal();\n        form.addEventListener(\"submit\", async (event) => {\n          event.preventDefault();\n          const save = $(\"#app-save\", modal);\n          $(\"#app-error\", modal).classList.remove(\"show\");\n          const payload = {\n            app_name: fieldValue(form, \"app_name\"),\n            package_name: fieldValue(form, \"package_name\"),\n            lib_name: fieldValue(form, \"lib_name\"),\n            url: fieldValue(form, \"url\"),\n          };\n          if (!payload.package_name || !payload.lib_name || !payload.url) {\n            showFormError(form, \"Package name, library name and URL are required.\");\n            return;\n          }\n          setButtonBusy(save, true);\n          try {\n            const data = await api(editing ? `/api/apps/${app.id}` : \"/api/apps\", {\n              method: editing ? \"PUT\" : \"POST\",\n              body: JSON.stringify(payload),\n            });\n            if (editing) {\n              state.apps = state.apps.map((item) => item.id === app.id ? data.app : item);\n            } else {\n              state.pendingApp = data.app;\n              state.apps = [data.app, ...state.apps];\n            }\n            closeModal();\n            state.route = \"apps\";\n            routeFromHash();\n            toast(editing ? \"App updated.\" : \"App added.\");\n          } catch (err) {\n            showFormError(form, err.message);\n          } finally {\n            setButtonBusy(save, false);\n          }\n        });\n        setTimeout(() => $(\"#app-pkg\", modal)?.focus?.(), 40);\n      },\n    });\n  }\n\n// Keys page and key generation.\n\n  /* ------------------------------------------------------------------ */\n  /* Keys                                                               */\n  /* ------------------------------------------------------------------ */\n\n  async function renderKeys(view) {\n    const data = await api(\"/api/keys\");\n    let items = data.items || [];\n    if (state.pendingKey && !items.some((item) => item.id === state.pendingKey.id)) {\n      items = [state.pendingKey, ...items];\n    }\n    if (state.removedKeyIds?.size) {\n      items = items.filter((item) => !state.removedKeyIds.has(item.id));\n      state.removedKeyIds.clear();\n    }\n    state.pendingKey = null;\n    state.keys = items;\n    const active = state.keys.filter((item) => item.status === \"active\").length;\n    const max = data.max_active_keys || 2;\n    view.innerHTML = `\n      <div class=\"page\">\n        <div class=\"page-head\">\n          <div><div class=\"page-eyebrow\">Workspace</div><h1 class=\"page-title\">Keys</h1><p class=\"page-sub\">Keys authenticate the native client. Keep at most ${max} active and rotate them when needed.</p></div>\n          <div class=\"page-actions\"><button class=\"btn btn-primary\" data-new-key ${active >= max ? \"disabled\" : \"\"}>${icon(\"plus\", 15)} Generate key</button></div>\n        </div>\n        <div class=\"card\" style=\"margin-bottom:16px\">\n          <div class=\"card-body row wrap\" style=\"gap:18px\">\n            <div class=\"row\"><div class=\"stat-icon cyan\">${icon(\"key\", 17)}</div><div><div style=\"font-size:20px;font-weight:750;letter-spacing:-.04em\">${active}<span class=\"muted-2\" style=\"font-size:13px;font-weight:600\"> / ${max}</span></div><div class=\"muted tiny\">Active keys</div></div></div>\n            <div class=\"grow\" style=\"min-width:160px\"><div class=\"progress\"><span style=\"width:${Math.min(100, (active / max) * 100)}%\"></span></div><div class=\"muted-2 tiny\" style=\"margin-top:7px\">${active >= max ? \"Limit reached — revoke or delete a key to free a slot.\" : \"You can generate another key.\"}</div></div>\n          </div>\n        </div>\n        <div id=\"keys-list\"></div>\n      </div>`;\n    $(\"[data-new-key]\", view)?.addEventListener(\"click\", () => generateKey());\n    const list = $(\"#keys-list\");\n    if (!state.keys.length) {\n      list.innerHTML = `<div class=\"empty\"><div class=\"empty-icon\">${icon(\"key\", 24)}</div><h3>No keys yet</h3><p>Generate your first key and paste it into the client.</p><button class=\"btn btn-primary\" data-new-key>${icon(\"plus\", 15)} Generate key</button></div>`;\n      $(\"[data-new-key]\", list)?.addEventListener(\"click\", () => generateKey());\n      return;\n    }\n    list.innerHTML = `<div class=\"key-grid\">${state.keys.map((key) => `\n      <div class=\"key-card\">\n        <div class=\"key-top\">\n          <div class=\"row\"><div class=\"app-icon\" style=\"width:36px;height:36px;border-radius:10px\">${icon(\"key\", 16)}</div><div><div class=\"mono\" style=\"font-size:13px;color:#dce7f8\">${esc(key.key_prefix)}••••••••</div><div class=\"muted-2 tiny\">Created ${esc(relativeTime(key.created_at))}</div></div></div>\n          ${key.status === \"active\" ? '<span class=\"badge badge-success\">Active</span>' : '<span class=\"badge badge-muted\">Revoked</span>'}\n        </div>\n        <div class=\"key-meta\">\n          <div class=\"meta-line\">${icon(\"calendar\", 13)}<span class=\"value\">Last used ${key.last_used_at ? esc(relativeTime(key.last_used_at)) : \"never\"}</span></div>\n          ${key.revoked_at ? `<div class=\"meta-line\">${icon(\"x\", 13)}<span class=\"value\">Revoked ${esc(relativeTime(key.revoked_at))}</span></div>` : \"\"}\n        </div>\n        ${!key.can_copy ? `<div class=\"key-note\">Copy is unavailable for this key. Delete it and generate a fresh one.</div>` : \"\"}\n        <div class=\"key-actions\">\n          <button class=\"btn btn-sm ${key.can_copy ? \"\" : \"btn-ghost\"}\" data-copy-key=\"${key.id}\" ${key.can_copy ? \"\" : \"disabled\"}>${icon(\"copy\", 13)} Copy</button>\n          ${key.status === \"active\" ? `<button class=\"btn btn-sm\" data-revoke-key=\"${key.id}\">${icon(\"x\", 13)} Revoke</button>` : \"\"}\n          <button class=\"btn btn-sm btn-danger\" data-delete-key=\"${key.id}\">${icon(\"trash\", 13)} Delete</button>\n        </div>\n      </div>`).join(\"\")}</div>`;\n    $$(\"[data-new-key]\", list).forEach((btn) => btn.addEventListener(\"click\", () => generateKey()));\n    $$(\"[data-copy-key]\", list).forEach((btn) => btn.addEventListener(\"click\", async () => {\n      if (btn.disabled) return;\n      setButtonBusy(btn, true);\n      try {\n        const data = await api(`/api/keys/${btn.dataset.copyKey}/reveal`, { method: \"POST\" });\n        const ok = await copyText(data.key.key);\n        toast(ok ? \"Key copied to clipboard.\" : \"Key revealed, but copy failed.\", ok ? \"success\" : \"error\");\n      } catch (err) {\n        toast(err.message, \"error\");\n      } finally {\n        setButtonBusy(btn, false);\n      }\n    }));\n    $$(\"[data-revoke-key]\", list).forEach((btn) => btn.addEventListener(\"click\", async () => {\n      const ok = await confirmDialog({\n        title: \"Revoke key?\",\n        message: \"The client will stop resolving with this key immediately. You can still delete it afterwards.\",\n        confirmText: \"Revoke key\",\n      });\n      if (!ok) return;\n      try {\n        await api(`/api/keys/${btn.dataset.revokeKey}/revoke`, { method: \"POST\" });\n        state.route = \"keys\";\n        routeFromHash();\n        toast(\"Key revoked.\");\n      } catch (err) { toast(err.message, \"error\"); }\n    }));\n    $$(\"[data-delete-key]\", list).forEach((btn) => btn.addEventListener(\"click\", async () => {\n      const ok = await confirmDialog({\n        title: \"Delete key?\",\n        message: \"This permanently removes the key. It cannot be recovered.\",\n        confirmText: \"Delete key\",\n      });\n      if (!ok) return;\n      try {\n        await api(`/api/keys/${btn.dataset.deleteKey}`, { method: \"DELETE\" });\n        state.removedKeyIds = state.removedKeyIds || new Set();\n        state.removedKeyIds.add(Number(btn.dataset.deleteKey));\n        state.route = \"keys\";\n        routeFromHash();\n        toast(\"Key deleted.\");\n      } catch (err) { toast(err.message, \"error\"); }\n    }));\n  }\n\n  async function generateKey() {\n    try {\n      const data = await api(\"/api/keys\", { method: \"POST\" });\n      state.pendingKey = { ...data.key, can_copy: true, last_used_at: null, revoked_at: null };\n      openModal({\n        title: \"Your new key\",\n        subtitle: \"Copy it now. You can reveal it again later from the Keys page.\",\n        body: `\n          <div class=\"copy-box\"><code id=\"new-key-value\">${esc(data.key.key)}</code><button class=\"btn btn-primary\" id=\"copy-new-key\">${icon(\"copy\", 14)} Copy</button></div>\n          <p class=\"muted\" style=\"margin-top:14px;font-size:12px;line-height:1.6\">Treat this key like a password. Anyone with it can resolve apps registered to your account.</p>`,\n        footer: `<button class=\"btn\" data-close>Done</button>`,\n        onMount(modal) {\n          $(\"[data-close]\", modal)?.addEventListener(\"click\", () => closeModal());\n          $(\"#copy-new-key\", modal).addEventListener(\"click\", async () => {\n            const ok = await copyText(data.key.key);\n            toast(ok ? \"Key copied.\" : \"Could not copy key.\", ok ? \"success\" : \"error\");\n          });\n        },\n      });\n      if (state.route === \"keys\") routeFromHash();\n    } catch (err) {\n      toast(err.message, \"error\");\n    }\n  }\n\n// Profile page.\n\n  /* ------------------------------------------------------------------ */\n  /* Profile                                                            */\n  /* ------------------------------------------------------------------ */\n\n  async function renderProfile(view) {\n    const data = state.user;\n    let stats = null;\n    try { stats = (await api(\"/api/me/overview\")).stats; } catch { /* ignore */ }\n    view.innerHTML = `\n      <div class=\"page\">\n        <div class=\"page-head\">\n          <div><div class=\"page-eyebrow\">Account</div><h1 class=\"page-title\">Profile</h1><p class=\"page-sub\">Your identity, access level and security settings.</p></div>\n        </div>\n        ${bannerAdmin()}\n        <div class=\"split\">\n          <div class=\"stack\">\n            <div class=\"card\">\n              <div class=\"card-body row\" style=\"gap:16px;padding:22px\">\n                <div class=\"avatar lg\">${esc(initials(data.username))}</div>\n                <div class=\"grow\"><div style=\"font-size:20px;font-weight:720;letter-spacing:-.04em\">${esc(data.username)}</div><div class=\"row\" style=\"margin-top:6px\">${roleBadge(data.role)} ${statusBadge(data.status || \"active\")}</div></div>\n              </div>\n              <div class=\"card-body\" style=\"padding-top:0\">\n                <div class=\"detail-list\">\n                  <div class=\"detail-row\"><span class=\"k\">Username</span><span class=\"v\">${esc(data.username)}</span></div>\n                  <div class=\"detail-row\"><span class=\"k\">Role</span><span class=\"v\">${data.role === \"professor\" ? \"Professor\" : \"Member\"}</span></div>\n                  <div class=\"detail-row\"><span class=\"k\">Member since</span><span class=\"v\">${esc(fmtDate(data.created_at))}</span></div>\n                  <div class=\"detail-row\"><span class=\"k\">Account ID</span><span class=\"v mono\">#${esc(data.id)}</span></div>\n                </div>\n              </div>\n            </div>\n            <div class=\"card\">\n              <div class=\"card-head\"><h3>Security</h3><span class=\"badge badge-success\">Protected</span></div>\n              <div class=\"card-body\">\n                <form id=\"password-form\" class=\"auth-form\" novalidate>\n                  <div class=\"field\"><label for=\"current-password\">Current password</label><input class=\"input\" id=\"current-password\" name=\"current_password\" type=\"password\" autocomplete=\"current-password\" required></div>\n                  <div class=\"form-grid\">\n                    <div class=\"field\"><label for=\"new-password\">New password</label><input class=\"input\" id=\"new-password\" name=\"new_password\" type=\"password\" autocomplete=\"new-password\" required><div class=\"hint\">8+ characters with a letter and a number.</div></div>\n                    <div class=\"field\"><label for=\"confirm-password\">Confirm new password</label><input class=\"input\" id=\"confirm-password\" name=\"confirm_password\" type=\"password\" autocomplete=\"new-password\" required></div>\n                  </div>\n                  <div class=\"form-error\" id=\"password-error\"></div>\n                  <div class=\"form-actions\"><button class=\"btn btn-primary\" type=\"submit\" id=\"password-save\">${icon(\"lock\", 14)} Update password</button></div>\n                </form>\n              </div>\n            </div>\n          </div>\n          <div class=\"stack\">\n            <div class=\"card\">\n              <div class=\"card-head\"><h3>Account summary</h3></div>\n              <div class=\"card-body\">\n                <div class=\"detail-list\">\n                  <div class=\"detail-row\"><span class=\"k\">Apps</span><span class=\"v\">${stats ? stats.apps : \"—\"}</span></div>\n                  <div class=\"detail-row\"><span class=\"k\">Active keys</span><span class=\"v\">${stats ? `${stats.active_keys} / ${stats.max_active_keys}` : \"—\"}</span></div>\n                  <div class=\"detail-row\"><span class=\"k\">Key limit</span><span class=\"v\">${stats?.max_active_keys || state.config?.max_active_keys || 2} active</span></div>\n                </div>\n              </div>\n            </div>\n            <div class=\"card\">\n              <div class=\"card-head\"><h3>Session</h3></div>\n              <div class=\"card-body\">\n                <p class=\"muted\" style=\"font-size:12px;line-height:1.65\">Changing your password signs out every other device. Your current session stays active.</p>\n                <button class=\"btn btn-danger btn-block\" style=\"margin-top:14px\" data-logout>${icon(\"logout\", 14)} Sign out</button>\n              </div>\n            </div>\n          </div>\n        </div>\n      </div>`;\n    $(\"[data-logout]\", view)?.addEventListener(\"click\", doLogout);\n    $$(\"[data-nav]\", view).forEach((btn) => btn.addEventListener(\"click\", () => {\n      if (btn.dataset.nav === \"profile\" && state.route === \"profile\") {\n        $(\"#password-form\")?.scrollIntoView?.({ behavior: \"smooth\", block: \"center\" });\n        return;\n      }\n      location.hash = `#/${btn.dataset.nav}`;\n    }));\n    const form = $(\"#password-form\", view);\n    form.addEventListener(\"submit\", async (event) => {\n      event.preventDefault();\n      const save = $(\"#password-save\", view);\n      $(\"#password-error\", view).classList.remove(\"show\");\n      if (fieldRaw(form, \"new_password\") !== fieldRaw(form, \"confirm_password\")) {\n        showFormError(form, \"New passwords do not match.\");\n        return;\n      }\n      setButtonBusy(save, true);\n      try {\n        await api(\"/api/me/password\", {\n          method: \"POST\",\n          body: JSON.stringify({\n            current_password: fieldRaw(form, \"current_password\"),\n            new_password: fieldRaw(form, \"new_password\"),\n          }),\n        });\n        form.reset();\n        toast(\"Password updated.\");\n      } catch (err) {\n        showFormError(form, err.message);\n      } finally {\n        setButtonBusy(save, false);\n      }\n    });\n  }\n\n// Professor admin pages.\n\n  /* ------------------------------------------------------------------ */\n  /* Admin                                                              */\n  /* ------------------------------------------------------------------ */\n\n  async function renderAdmin(view) {\n    const tab = state.admin.tab || \"overview\";\n    view.innerHTML = `\n      <div class=\"page\">\n        <div class=\"page-head\">\n          <div><div class=\"page-eyebrow\">Management</div><h1 class=\"page-title\">Admin</h1><p class=\"page-sub\">Users, referrals and platform-wide activity. Visible only to the professor account.</p></div>\n          <div class=\"page-actions\">\n            <div class=\"segmented\">\n              <button class=\"${tab === \"overview\" ? \"active\" : \"\"}\" data-admin-tab=\"overview\">Overview</button>\n              <button class=\"${tab === \"users\" ? \"active\" : \"\"}\" data-admin-tab=\"users\">Users</button>\n              <button class=\"${tab === \"referrals\" ? \"active\" : \"\"}\" data-admin-tab=\"referrals\">Referrals</button>\n            </div>\n          </div>\n        </div>\n        <div id=\"admin-view\"></div>\n      </div>`;\n    $$(\"[data-admin-tab]\", view).forEach((btn) => btn.addEventListener(\"click\", () => {\n      state.admin.tab = btn.dataset.adminTab;\n      renderAdmin(view);\n    }));\n    const panel = $(\"#admin-view\", view);\n    if (tab === \"users\") return renderAdminUsers(panel);\n    if (tab === \"referrals\") return renderAdminReferrals(panel);\n    return renderAdminOverview(panel);\n  }\n\n  async function renderAdminOverview(panel) {\n    const data = await api(\"/api/professor/overview\");\n    state.admin.overview = data;\n    const s = data.stats;\n    panel.innerHTML = `\n      <div class=\"stats-grid\">\n        <div class=\"stat-card\"><div class=\"stat-icon\">${icon(\"users\", 18)}</div><div class=\"stat-value\">${s.users}</div><div class=\"stat-label\">Total users</div><div class=\"stat-foot\">${s.active_users} active</div></div>\n        <div class=\"stat-card\"><div class=\"stat-icon cyan\">${icon(\"apps\", 18)}</div><div class=\"stat-value\">${s.apps}</div><div class=\"stat-label\">Apps</div><div class=\"stat-foot\">Across all accounts</div></div>\n        <div class=\"stat-card\"><div class=\"stat-icon green\">${icon(\"key\", 18)}</div><div class=\"stat-value\">${s.active_keys}</div><div class=\"stat-label\">Active keys</div><div class=\"stat-foot\">Resolvable right now</div></div>\n        <div class=\"stat-card\"><div class=\"stat-icon pink\">${icon(\"ticket\", 18)}</div><div class=\"stat-value\">${s.referrals}</div><div class=\"stat-label\">Referral codes</div><div class=\"stat-foot\">Registration capacity</div></div>\n      </div>\n      <div class=\"split\" style=\"margin-top:16px\">\n        <div class=\"card\">\n          <div class=\"card-head\"><h3>Newest users</h3><button class=\"btn btn-sm btn-ghost\" data-admin-tab=\"users\">View all ${icon(\"chevron\", 13)}</button></div>\n          <div class=\"table-wrap\">\n            <table class=\"table\">\n              <thead><tr><th>User</th><th>Role</th><th>Apps</th><th>Joined</th></tr></thead>\n              <tbody>${(data.recent_users || []).map((u) => `\n                <tr><td><div class=\"user-cell\"><div class=\"avatar sm\">${esc(initials(u.username))}</div><div><div class=\"name\">${esc(u.username)}</div><div class=\"sub\">#${esc(u.id)}</div></div></div></td><td>${roleBadge(u.role)}</td><td>${u.app_count}</td><td class=\"muted-2\">${esc(relativeTime(u.created_at))}</td></tr>`).join(\"\") || `<tr><td colspan=\"4\" class=\"table-empty\">No users yet.</td></tr>`}</tbody>\n            </table>\n          </div>\n        </div>\n        <div class=\"stack\">\n          <div class=\"card\"><div class=\"card-head\"><h3>Admin actions</h3></div><div class=\"card-body\"><div class=\"quick-grid\">\n            <button class=\"quick-card\" data-admin-tab=\"users\"><span class=\"qi\">${icon(\"users\", 15)}</span><strong>Manage users</strong><span>Suspend, reactivate or revoke keys.</span></button>\n            <button class=\"quick-card\" data-admin-tab=\"referrals\"><span class=\"qi\">${icon(\"ticket\", 15)}</span><strong>Referrals</strong><span>Create and control invite codes.</span></button>\n          </div></div></div>\n          <div class=\"card\"><div class=\"card-head\"><h3>Platform health</h3></div><div class=\"card-body\"><div class=\"detail-list\">\n            <div class=\"detail-row\"><span class=\"k\">Default referral</span><span class=\"v\">${state.config?.default_referral_code ? esc(state.config.default_referral_code) : \"Not set\"}</span></div>\n            <div class=\"detail-row\"><span class=\"k\">Active users</span><span class=\"v\">${s.active_users} / ${s.users}</span></div>\n            <div class=\"detail-row\"><span class=\"k\">Key coverage</span><span class=\"v\">${s.active_keys} active key${s.active_keys === 1 ? \"\" : \"s\"}</span></div>\n          </div></div></div>\n        </div>\n      </div>`;\n    $$(\"[data-admin-tab]\", panel).forEach((btn) => btn.addEventListener(\"click\", () => {\n      state.admin.tab = btn.dataset.adminTab;\n      renderAdmin($(\"#view\"));\n    }));\n  }\n\n  async function renderAdminUsers(panel) {\n    const data = await api(\"/api/professor/users?limit=100\");\n    const users = data.items || [];\n    panel.innerHTML = `\n      <div class=\"card\">\n        <div class=\"card-head\"><h3>Users</h3><span class=\"muted tiny\">${users.length} loaded</span></div>\n        <div class=\"table-wrap\">\n          <table class=\"table\">\n            <thead><tr><th>User</th><th>Role</th><th>Status</th><th>Apps</th><th>Keys</th><th>Referral</th><th>Joined</th><th></th></tr></thead>\n            <tbody>${users.map((u) => `\n              <tr>\n                <td><div class=\"user-cell\"><div class=\"avatar sm\">${esc(initials(u.username))}</div><div><div class=\"name\">${esc(u.username)}</div><div class=\"sub\">#${esc(u.id)}</div></div></div></td>\n                <td>${roleBadge(u.role)}</td>\n                <td>${statusBadge(u.status)}</td>\n                <td>${u.app_count}</td>\n                <td>${u.active_keys}</td>\n                <td class=\"mono muted-2\">${esc(u.referral_code || \"—\")}</td>\n                <td class=\"muted-2\">${esc(fmtDate(u.created_at))}</td>\n                <td><div class=\"actions\"><button class=\"icon-btn\" data-user-detail=\"${u.id}\" title=\"View user\" aria-label=\"View user\">${icon(\"chevron\", 15)}</button></div></td>\n              </tr>`).join(\"\") || `<tr><td colspan=\"8\" class=\"table-empty\"><strong>No users</strong>Register a member with a referral code.</td></tr>`}</tbody>\n          </table>\n        </div>\n      </div>`;\n    $$(\"[data-user-detail]\", panel).forEach((btn) => btn.addEventListener(\"click\", () => openUserDetail(Number(btn.dataset.userDetail))));\n  }\n\n  async function openUserDetail(id) {\n    try {\n      const data = await api(`/api/professor/users/${id}`);\n      const u = data.user;\n      const isProfessor = u.role === \"professor\";\n      openModal({\n        title: u.username,\n        subtitle: `User #${u.id} · ${isProfessor ? \"Professor\" : \"Member\"}`,\n        wide: true,\n        body: `\n          <div class=\"row wrap\" style=\"gap:10px;margin-bottom:16px\">${statusBadge(u.status)}${roleBadge(u.role)}${u.referral_code ? `<span class=\"badge badge-muted\">Ref ${esc(u.referral_code)}</span>` : \"\"}</div>\n          <div class=\"detail-list\">\n            <div class=\"detail-row\"><span class=\"k\">Member since</span><span class=\"v\">${esc(fmtDate(u.created_at))}</span></div>\n            <div class=\"detail-row\"><span class=\"k\">Apps</span><span class=\"v\">${u.app_count}</span></div>\n            <div class=\"detail-row\"><span class=\"k\">Active keys</span><span class=\"v\">${u.active_keys}</span></div>\n            <div class=\"detail-row\"><span class=\"k\">Revoked keys</span><span class=\"v\">${u.revoked_keys}</span></div>\n          </div>\n          <div class=\"modal-section\"><h4>Apps</h4>${data.apps.length ? `<div class=\"table-wrap\"><table class=\"table\"><thead><tr><th>Package</th><th>Library</th><th>Status</th></tr></thead><tbody>${data.apps.map((a) => `<tr><td><div class=\"name\">${esc(a.app_name || a.package_name)}</div><div class=\"sub mono muted-2\">${esc(a.package_name)}</div></td><td class=\"mono\">${esc(a.lib_name)}</td><td>${statusBadge(a.status)}</td></tr>`).join(\"\")}</tbody></table></div>` : `<p class=\"muted tiny\">No apps registered.</p>`}</div>\n          <div class=\"modal-section\"><h4>Keys</h4>${data.keys.length ? `<div class=\"table-wrap\"><table class=\"table\"><thead><tr><th>Prefix</th><th>Status</th><th>Last used</th></tr></thead><tbody>${data.keys.map((k) => `<tr><td class=\"mono\">${esc(k.key_prefix)}••••</td><td>${k.status === \"active\" ? '<span class=\"badge badge-success\">Active</span>' : '<span class=\"badge badge-muted\">Revoked</span>'}</td><td class=\"muted-2\">${k.last_used_at ? esc(relativeTime(k.last_used_at)) : \"never\"}</td></tr>`).join(\"\")}</tbody></table></div>` : `<p class=\"muted tiny\">No keys generated.</p>`}</div>`,\n        footer: isProfessor ? `<button class=\"btn\" data-close>Close</button>` : `\n          <button class=\"btn btn-danger\" data-revoke-user-keys>${icon(\"key\", 14)} Revoke keys</button>\n          ${u.status === \"active\" ? `<button class=\"btn btn-danger\" data-suspend>${icon(\"x\", 14)} Suspend</button>` : `<button class=\"btn\" data-reactivate>${icon(\"check\", 14)} Reactivate</button>`}\n          <button class=\"btn\" data-close>Close</button>`,\n        onMount(modal) {\n          modal.querySelectorAll(\"[data-close]\").forEach((b) => b.addEventListener(\"click\", () => closeModal()));\n          modal.querySelector(\"[data-suspend]\")?.addEventListener(\"click\", async () => {\n            const ok = await confirmDialog({ title: \"Suspend user?\", message: `Suspend <b>${esc(u.username)}</b>? Their sessions and keys stop working immediately.`, confirmText: \"Suspend user\" });\n            if (!ok) return;\n            try { await api(`/api/professor/users/${u.id}/suspend`, { method: \"POST\" }); closeModal(); state.admin.tab = \"users\"; renderAdmin($(\"#view\")); toast(\"User suspended.\"); } catch (err) { toast(err.message, \"error\"); }\n          });\n          modal.querySelector(\"[data-reactivate]\")?.addEventListener(\"click\", async () => {\n            try { await api(`/api/professor/users/${u.id}/reactivate`, { method: \"POST\" }); closeModal(); state.admin.tab = \"users\"; renderAdmin($(\"#view\")); toast(\"User reactivated.\"); } catch (err) { toast(err.message, \"error\"); }\n          });\n          modal.querySelector(\"[data-revoke-user-keys]\")?.addEventListener(\"click\", async () => {\n            const ok = await confirmDialog({ title: \"Revoke all keys?\", message: `Revoke every active key for <b>${esc(u.username)}</b>?`, confirmText: \"Revoke keys\" });\n            if (!ok) return;\n            try { const res = await api(`/api/professor/users/${u.id}/revoke-keys`, { method: \"POST\" }); closeModal(); state.admin.tab = \"users\"; renderAdmin($(\"#view\")); toast(`${res.revoked} key${res.revoked === 1 ? \"\" : \"s\"} revoked.`); } catch (err) { toast(err.message, \"error\"); }\n          });\n        },\n      });\n    } catch (err) {\n      toast(err.message, \"error\");\n    }\n  }\n\n  async function renderAdminReferrals(panel) {\n    const data = await api(\"/api/professor/referrals?limit=100\");\n    const items = data.items || [];\n    const hasDefault = items.some((item) => item.is_default);\n    panel.innerHTML = `\n      <div class=\"toolbar\">\n        <button class=\"btn btn-primary\" data-new-referral>${icon(\"plus\", 15)} Create referral</button>\n        ${hasDefault ? `<button class=\"btn btn-sm\" data-clear-default>${icon(\"x\", 13)} Clear default</button>` : \"\"}\n        <span class=\"muted tiny\">${items.length} code${items.length === 1 ? \"\" : \"s\"}</span>\n      </div>\n      <div class=\"card\">\n        <div class=\"card-head\"><h3>Referral codes</h3><span class=\"muted tiny\">Registration capacity</span></div>\n        <div class=\"table-wrap\">\n          <table class=\"table\">\n            <thead><tr><th>Code</th><th>Usage</th><th>Status</th><th>Expires</th><th>Created</th><th></th></tr></thead>\n            <tbody>${items.map((r) => {\n              const pct = Math.min(100, Math.round((r.registrations_used / Math.max(1, r.account_limit)) * 100));\n              return `<tr>\n                <td><div class=\"mono\" style=\"font-size:12px;color:#dce7f8\">${esc(r.code)}</div>${r.is_default ? '<span class=\"badge badge-accent\" style=\"margin-top:4px\">Default</span>' : \"\"}${r.description ? `<div class=\"sub muted-2\">${esc(r.description)}</div>` : \"\"}</td>\n                <td style=\"min-width:130px\"><div class=\"progress\"><span style=\"width:${pct}%\"></span></div><div class=\"muted-2 tiny\" style=\"margin-top:5px\">${r.registrations_used} / ${r.account_limit} used</div></td>\n                <td>${r.status === \"active\" ? (r.is_expired ? '<span class=\"badge badge-warning\">Expired</span>' : '<span class=\"badge badge-success\">Active</span>') : r.status === \"disabled\" ? '<span class=\"badge badge-warning\">Disabled</span>' : '<span class=\"badge badge-danger\">Revoked</span>'}</td>\n                <td class=\"muted-2\">${r.expires_at ? esc(fmtDate(r.expires_at)) : \"Never\"}</td>\n                <td class=\"muted-2\">${esc(fmtDate(r.created_at))}</td>\n                <td><div class=\"actions\">\n                  <button class=\"icon-btn\" data-edit-referral=\"${r.id}\" title=\"Edit\">${icon(\"edit\", 14)}</button>\n                  ${r.usable && !r.is_default ? `<button class=\"icon-btn\" data-default-referral=\"${r.id}\" title=\"Set default\">${icon(\"check\", 14)}</button>` : \"\"}\n                  ${r.status === \"active\" ? `<button class=\"icon-btn\" data-disable-referral=\"${r.id}\" title=\"Disable\">${icon(\"x\", 14)}</button>` : `<button class=\"icon-btn\" data-enable-referral=\"${r.id}\" title=\"Enable\">${icon(\"check\", 14)}</button>`}\n                  ${r.status !== \"revoked\" ? `<button class=\"icon-btn\" data-revoke-referral=\"${r.id}\" title=\"Revoke\">${icon(\"trash\", 14)}</button>` : \"\"}\n                </div></td>\n              </tr>`;\n            }).join(\"\") || `<tr><td colspan=\"6\" class=\"table-empty\"><strong>No referral codes</strong>Create one to let users register.</td></tr>`}</tbody>\n          </table>\n        </div>\n      </div>`;\n    $(\"[data-new-referral]\", panel)?.addEventListener(\"click\", () => openReferralModal());\n    $(\"[data-clear-default]\", panel)?.addEventListener(\"click\", async () => {\n      const ok = await confirmDialog({ title: \"Clear default?\", message: \"New registrations will need a referral code that is explicitly shared.\", confirmText: \"Clear default\", danger: false });\n      if (!ok) return;\n      try { await api(\"/api/professor/referrals/default\", { method: \"DELETE\" }); refreshAdminReferrals(); toast(\"Default cleared.\"); } catch (err) { toast(err.message, \"error\"); }\n    });\n    $$(\"[data-edit-referral]\", panel).forEach((btn) => btn.addEventListener(\"click\", () => {\n      const item = items.find((r) => r.id === Number(btn.dataset.editReferral));\n      if (item) openReferralModal(item);\n    }));\n    $$(\"[data-default-referral]\", panel).forEach((btn) => btn.addEventListener(\"click\", async () => {\n      try { await api(`/api/professor/referrals/${btn.dataset.defaultReferral}/default`, { method: \"POST\" }); refreshAdminReferrals(); toast(\"Default referral updated.\"); } catch (err) { toast(err.message, \"error\"); }\n    }));\n    $$(\"[data-enable-referral]\", panel).forEach((btn) => btn.addEventListener(\"click\", async () => {\n      try { await api(`/api/professor/referrals/${btn.dataset.enableReferral}/enable`, { method: \"POST\" }); refreshAdminReferrals(); toast(\"Referral enabled.\"); } catch (err) { toast(err.message, \"error\"); }\n    }));\n    $$(\"[data-disable-referral]\", panel).forEach((btn) => btn.addEventListener(\"click\", async () => {\n      try { await api(`/api/professor/referrals/${btn.dataset.disableReferral}/disable`, { method: \"POST\" }); refreshAdminReferrals(); toast(\"Referral disabled.\"); } catch (err) { toast(err.message, \"error\"); }\n    }));\n    $$(\"[data-revoke-referral]\", panel).forEach((btn) => btn.addEventListener(\"click\", async () => {\n      const ok = await confirmDialog({ title: \"Revoke referral?\", message: \"The code can no longer be used, even if it is re-enabled later.\", confirmText: \"Revoke code\" });\n      if (!ok) return;\n      try { await api(`/api/professor/referrals/${btn.dataset.revokeReferral}/revoke`, { method: \"POST\" }); refreshAdminReferrals(); toast(\"Referral revoked.\"); } catch (err) { toast(err.message, \"error\"); }\n    }));\n  }\n\n  function refreshAdminReferrals() {\n    state.admin.tab = \"referrals\";\n    renderAdmin($(\"#view\"));\n  }\n\n  function openReferralModal(referral = null) {\n    const editing = Boolean(referral);\n    openModal({\n      title: editing ? \"Edit referral\" : \"Create referral\",\n      subtitle: editing ? \"Update capacity or expiry. The code itself never changes.\" : \"Generate a code that members can use to register.\",\n      body: `\n        <form id=\"referral-form\" class=\"auth-form\" novalidate>\n          <div class=\"field\"><label for=\"ref-description\">Description <span class=\"muted-2\">(optional)</span></label><input class=\"input\" id=\"ref-description\" name=\"description\" maxlength=\"200\" placeholder=\"Batch 2026 · Android class\" value=\"${esc(referral?.description || \"\")}\"></div>\n          <div class=\"form-grid\">\n            <div class=\"field\"><label for=\"ref-limit\">Account limit</label><input class=\"input\" id=\"ref-limit\" name=\"account_limit\" type=\"number\" min=\"1\" max=\"100000\" value=\"${esc(referral?.account_limit || 25)}\" required></div>\n            <div class=\"field\"><label for=\"ref-expiry\">Expires <span class=\"muted-2\">(optional)</span></label><input class=\"input\" id=\"ref-expiry\" name=\"expires_at\" type=\"datetime-local\" value=\"${esc(toLocalInput(referral?.expires_at))}\"></div>\n          </div>\n          <div class=\"form-error\" id=\"ref-error\"></div>\n          <div class=\"form-actions\"><button type=\"button\" class=\"btn\" data-cancel>Cancel</button><button type=\"submit\" class=\"btn btn-primary\" id=\"ref-save\">${editing ? \"Save changes\" : \"Create code\"} ${icon(\"check\", 14)}</button></div>\n        </form>`,\n      onMount(modal) {\n        const form = $(\"#referral-form\", modal);\n        modal.querySelector(\"[data-cancel]\").onclick = () => closeModal();\n        form.addEventListener(\"submit\", async (event) => {\n          event.preventDefault();\n          const save = $(\"#ref-save\", modal);\n          $(\"#ref-error\", modal).classList.remove(\"show\");\n          let expiresAt = null;\n          const rawExpiry = fieldValue(form, \"expires_at\");\n          if (rawExpiry) {\n            const parsed = new Date(rawExpiry);\n            if (Number.isNaN(parsed.getTime())) {\n              showFormError(form, \"Enter a valid expiry date.\");\n              return;\n            }\n            expiresAt = parsed.toISOString();\n          }\n          const payload = {\n            description: fieldValue(form, \"description\"),\n            account_limit: Number(fieldValue(form, \"account_limit\")),\n            expires_at: expiresAt,\n          };\n          if (!Number.isInteger(payload.account_limit) || payload.account_limit < 1) {\n            showFormError(form, \"Account limit must be at least 1.\");\n            return;\n          }\n          setButtonBusy(save, true);\n          try {\n            await api(editing ? `/api/professor/referrals/${referral.id}` : \"/api/professor/referrals\", {\n              method: editing ? \"PATCH\" : \"POST\",\n              body: JSON.stringify(payload),\n            });\n            closeModal();\n            refreshAdminReferrals();\n            toast(editing ? \"Referral updated.\" : \"Referral created.\");\n          } catch (err) {\n            showFormError(form, err.message);\n          } finally {\n            setButtonBusy(save, false);\n          }\n        });\n        setTimeout(() => $(\"#ref-limit\", modal)?.focus?.(), 40);\n      },\n    });\n  }\n\n// Application bootstrap.\n\n  /* ------------------------------------------------------------------ */\n  /* Boot                                                               */\n  /* ------------------------------------------------------------------ */\n\n  async function boot() {\n    try {\n      state.config = await api(\"/api/public/config\");\n    } catch (err) {\n      $(\"#app\").innerHTML = `<div class=\"boot-screen\"><div class=\"boot-mark\">!</div><p class=\"muted\">Could not load configuration. ${esc(err.message)}</p></div>`;\n      return;\n    }\n    try {\n      const me = await api(\"/api/auth/me\");\n      state.user = me.user;\n      state.csrf = me.csrf_token;\n      location.hash = location.hash || \"#/dashboard\";\n      renderShell();\n      routeFromHash();\n    } catch (err) {\n      if (err.status === 401) renderAuth();\n      else $(\"#app\").innerHTML = `<div class=\"boot-screen\"><div class=\"boot-mark\">!</div><p class=\"muted\">${esc(err.message)}</p></div>`;\n    }\n  }\n\n// Start the application.\n\n  boot();\n})();\n","/favicon.svg":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 64 64\">\n  <defs>\n    <linearGradient id=\"g\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\">\n      <stop offset=\"0\" stop-color=\"#8b5cf6\"/>\n      <stop offset=\"1\" stop-color=\"#22d3ee\"/>\n    </linearGradient>\n  </defs>\n  <rect width=\"64\" height=\"64\" rx=\"16\" fill=\"#070b15\"/>\n  <rect x=\"6\" y=\"6\" width=\"52\" height=\"52\" rx=\"14\" fill=\"url(#g)\" opacity=\".18\"/>\n  <path d=\"M23 22h18v6H29v14h12v6H23z\" fill=\"url(#g)\"/>\n</svg>","/robots.txt":"User-agent: *\nDisallow: /\n"};

// Backend configuration, limits and shared constants.

const SESSION_COOKIE = "arc_session";
const CSRF_COOKIE = "arc_csrf";
const MAX_ACTIVE_KEYS = 2;
const DEFAULT_PROFESSOR_USERNAME = "admin";
const DEFAULT_PROFESSOR_PASSWORD = "admin123";
const DEFAULT_REFERRAL_CODE = "ARC-2026";
const KEY_RE = /^ARC-[A-Za-z0-9_-]{20,64}$/;
const USERNAME_RE = /^[a-zA-Z0-9_]{3,24}$/;
const PACKAGE_RE = /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/;
const LIB_RE = /^[A-Za-z0-9._-]{1,128}\.so$/;
const REFERRAL_RE = /^[A-Z0-9_-]{3,64}$/;
const KEY_VAULT_PREFIX = "enc:v1:";
const BASE64URL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const encoder = new TextEncoder();
const decoder = new TextDecoder();

const COMMON_PASSWORDS = new Set([
  "password", "password1", "password123", "12345678", "123456789",
  "qwerty12", "qwerty123", "admin123", "letmein1", "welcome1",
  "iloveyou", "abc12345", "changeme",
]);

// API error type and helpers.

class ApiError extends Error {
  constructor(status, code, message) {
    super(message || code);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

function fail(status, code, message) {
  throw new ApiError(status, code, message);
}

// JSON responses.

function json(data, status = 200, cookies = []) {
  const headers = new Headers();
  headers.set("content-type", "application/json; charset=utf-8");
  headers.set("cache-control", "no-store");
  headers.set("x-content-type-options", "nosniff");
  for (const cookie of cookies) headers.append("set-cookie", cookie);
  return new Response(JSON.stringify(data), { status, headers });
}

function noContent() {
  return new Response(null, {
    status: 204,
    headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" },
  });
}

// Byte, base64url and random helpers.

function bytesToHex(bytes) {
  let out = "";
  for (const byte of bytes) out += byte.toString(16).padStart(2, "0");
  return out;
}

function base64UrlEncode(bytes) {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlDecode(value) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (value.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; ++i) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function randomBytes(length) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}

function randomToken(byteLength = 32) {
  return base64UrlEncode(randomBytes(byteLength));
}

function randomFromAlphabet(length, alphabet = BASE64URL) {
  let out = "";
  const max = Math.floor(256 / alphabet.length) * alphabet.length;
  const buffer = new Uint8Array(length * 2);
  while (out.length < length) {
    crypto.getRandomValues(buffer);
    for (const byte of buffer) {
      if (byte >= max) continue;
      out += alphabet[byte % alphabet.length];
      if (out.length === length) break;
    }
  }
  return out;
}

// PBKDF2 passwords, API key hashing and the key vault.

async function sha256Hex(input) {
  const data = typeof input === "string" ? encoder.encode(input) : input;
  const digest = await crypto.subtle.digest("SHA-256", data);
  return bytesToHex(new Uint8Array(digest));
}

function constantTimeEqualBytes(a, b) {
  if (!(a instanceof Uint8Array) || !(b instanceof Uint8Array) || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; ++i) diff |= a[i] ^ b[i];
  return diff === 0;
}

function constantTimeEqualString(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  return constantTimeEqualBytes(encoder.encode(a), encoder.encode(b));
}

function pbkdf2Iterations(env) {
  const requested = Number.parseInt(env.PBKDF2_ITERATIONS, 10);
  if (!Number.isFinite(requested)) return 100000;
  return Math.min(100000, Math.max(10000, requested));
}

async function pbkdf2(password, salt, iterations, bits = 256) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const derived = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    key,
    bits,
  );
  return new Uint8Array(derived);
}

async function hashPassword(password, env) {
  const iterations = pbkdf2Iterations(env);
  const salt = randomBytes(16);
  const pepper = env.PASSWORD_PEPPER ? `:${env.PASSWORD_PEPPER}` : "";
  const derived = await pbkdf2(password + pepper, salt, iterations, 256);
  return `pbkdf2_sha256$${iterations}$${base64UrlEncode(salt)}$${base64UrlEncode(derived)}`;
}

async function verifyPassword(password, stored, env) {
  if (typeof stored !== "string") return false;
  const parts = stored.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2_sha256") return false;
  const iterations = Number.parseInt(parts[1], 10);
  if (!Number.isFinite(iterations) || iterations < 1000 || iterations > 100000) return false;
  let salt;
  let expected;
  try {
    salt = base64UrlDecode(parts[2]);
    expected = base64UrlDecode(parts[3]);
  } catch {
    return false;
  }
  const pepper = env.PASSWORD_PEPPER ? `:${env.PASSWORD_PEPPER}` : "";
  const actual = await pbkdf2(password + pepper, salt, iterations, expected.length * 8);
  return constantTimeEqualBytes(actual, expected);
}

async function hashApiKey(env, key) {
  const pepper = env.KEY_PEPPER ? `${env.KEY_PEPPER}:` : "";
  return sha256Hex(pepper + key);
}

async function keyVaultCipher(env) {
  const secret = env.KEY_VAULT_SECRET || env.KEY_PEPPER;
  if (!secret) return null;
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(`arc-key-vault:${secret}`));
  return crypto.subtle.importKey("raw", digest, "AES-GCM", false, ["encrypt", "decrypt"]);
}

async function sealUniqueKey(env, key) {
  const cipher = await keyVaultCipher(env);
  if (!cipher) return key;
  const iv = randomBytes(12);
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, cipher, encoder.encode(key));
  return `${KEY_VAULT_PREFIX}${base64UrlEncode(iv)}:${base64UrlEncode(new Uint8Array(encrypted))}`;
}

async function openUniqueKey(env, stored) {
  if (!stored) return null;
  if (!stored.startsWith(KEY_VAULT_PREFIX)) return stored;
  const cipher = await keyVaultCipher(env);
  if (!cipher) return null;
  const parts = stored.slice(KEY_VAULT_PREFIX.length).split(":");
  if (parts.length !== 2) return null;
  try {
    const decrypted = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: base64UrlDecode(parts[0]) },
      cipher,
      base64UrlDecode(parts[1]),
    );
    return decoder.decode(decrypted);
  } catch {
    return null;
  }
}

function generateUniqueKey() {
  return `ARC-${randomToken(24)}`;
}

function isKeyFormatValid(key) {
  return typeof key === "string" && KEY_RE.test(key);
}

function keyPrefix(key) {
  return key.slice(0, 8);
}

// Cookies, client IP, origin checks and request payloads.

function getCookie(request, name) {
  const header = request.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      const value = part.slice(idx + 1).trim();
      try {
        return decodeURIComponent(value);
      } catch {
        return value;
      }
    }
  }
  return null;
}

function isSecureRequest(request, env) {
  const mode = String(env.COOKIE_SECURE || "auto").toLowerCase();
  if (mode === "true" || mode === "1") return true;
  if (mode === "false" || mode === "0") return false;
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return false;
  }
}

function serializeCookie(request, env, name, value, options = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`, "Path=/"];
  if (options.maxAge !== undefined) parts.push(`Max-Age=${Math.max(0, Math.floor(options.maxAge))}`);
  if (options.httpOnly) parts.push("HttpOnly");
  parts.push(`SameSite=${options.sameSite || "Lax"}`);
  if (options.secure !== false && isSecureRequest(request, env)) parts.push("Secure");
  return parts.join("; ");
}

function clientIp(request) {
  const cf = request.headers.get("cf-connecting-ip");
  if (cf) return cf.trim();
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return "0.0.0.0";
}

function assertSameOrigin(request, env) {
  const origin = request.headers.get("origin");
  if (!origin) return;
  let expected = env.APP_ORIGIN ? String(env.APP_ORIGIN).replace(/\/+$/, "") : "";
  if (!expected) {
    try {
      expected = new URL(request.url).origin;
    } catch {
      fail(403, "FORBIDDEN", "Cross-origin request blocked.");
    }
  }
  if (origin !== expected) fail(403, "FORBIDDEN", "Cross-origin request blocked.");
}

async function readPayload(request, maxBytes = 64 * 1024) {
  const declared = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(declared) && declared > maxBytes) {
    fail(413, "PAYLOAD_TOO_LARGE", "Request body is too large.");
  }
  const text = await request.text();
  if (encoder.encode(text).byteLength > maxBytes) {
    fail(413, "PAYLOAD_TOO_LARGE", "Request body is too large.");
  }
  if (!text) return {};
  const type = (request.headers.get("content-type") || "").toLowerCase();
  try {
    if (type.includes("application/json")) {
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        fail(400, "BAD_REQUEST", "JSON body must be an object.");
      }
      return parsed;
    }
    if (type.includes("application/x-www-form-urlencoded")) {
      return Object.fromEntries(new URLSearchParams(text));
    }
    if (text.trim().startsWith("{")) {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
    }
  } catch (err) {
    if (err instanceof ApiError) throw err;
    fail(400, "BAD_REQUEST", "Malformed request body.");
  }
  return { raw: text };
}

// Input validation for users, apps, keys and referrals.

function bad(message) {
  fail(400, "VALIDATION_ERROR", message);
}

function validateUsername(value) {
  const username = String(value ?? "").trim();
  if (!USERNAME_RE.test(username)) {
    bad("Username must be 3-24 characters using letters, numbers or underscore.");
  }
  return username;
}

function validatePassword(value) {
  const password = String(value ?? "");
  if (password.length < 8 || password.length > 128) bad("Password must be 8-128 characters.");
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    bad("Password must contain at least one letter and one number.");
  }
  if (COMMON_PASSWORDS.has(password.toLowerCase())) bad("This password is too common. Choose a stronger password.");
  return password;
}

function validateReferralInput(value) {
  const code = String(value ?? "").trim().toUpperCase();
  if (!REFERRAL_RE.test(code)) bad("A valid referral code is required.");
  return code;
}

function validatePackageName(value) {
  let pkg = String(value ?? "").trim().replace(/^package\s*[:=]\s*/i, "").trim();
  if (pkg.length >= 2 && ((pkg.startsWith('"') && pkg.endsWith('"')) || (pkg.startsWith("'") && pkg.endsWith("'")))) {
    pkg = pkg.slice(1, -1).trim();
  }
  if (!pkg || pkg.length > 255 || !PACKAGE_RE.test(pkg)) {
    bad("Package name must look like com.example.game.");
  }
  return pkg;
}

function validateLibName(value) {
  let lib = String(value ?? "").trim();
  lib = lib.split(/[\\/]/).pop() || "";
  if (/\.so$/i.test(lib)) lib = `${lib.slice(0, -3)}.so`;
  else lib = `${lib}.so`;
  if (!lib || !LIB_RE.test(lib) || lib.includes("..") || lib.startsWith(".")) {
    bad("Library name must be a file name ending in .so, e.g. libarc.so.");
  }
  return lib;
}

function validateAppName(value, fallback = "") {
  const name = String(value ?? "").trim();
  if (!name) return fallback;
  if (name.length > 64) bad("App name is too long (maximum 64 characters).");
  return name;
}

function isPrivateIpv4(host) {
  const match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!match) return false;
  const parts = match.slice(1).map((part) => Number(part));
  if (parts.some((part) => part > 255)) return true;
  const [a, b] = parts;
  if (a === 10 || a === 0 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

function isPrivateHost(hostname) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost")) return true;
  if (host.includes(":")) {
    return host === "::1" || host === "::" || host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80");
  }
  if (!host.includes(".")) return true;
  if (isPrivateIpv4(host)) return true;
  return false;
}

function validateUrl(value, env) {
  let raw = String(value ?? "").trim();
  if (!raw || raw.length > 2048) bad("URL is required and must be at most 2048 characters.");
  if (raw.startsWith("//")) raw = raw.slice(2);
  if (!/^[a-z][a-z0-9+.-]*:/i.test(raw)) raw = `https://${raw}`;
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    bad("Enter a valid URL, for example https://example.com/libgame.so.");
  }
  const allowHttp = String(env.ALLOW_HTTP_URLS ?? "true").toLowerCase() === "true";
  const allowPrivate = String(env.ALLOW_PRIVATE_URLS ?? "true").toLowerCase() === "true";
  if (parsed.protocol !== "https:" && !(allowHttp && parsed.protocol === "http:")) {
    bad("URL must use https://.");
  }
  if (parsed.username || parsed.password) bad("URL must not contain credentials.");
  if (!parsed.hostname) bad("URL must include a host.");
  if (!allowPrivate && isPrivateHost(parsed.hostname)) {
    bad("URL must not point to a local or private host.");
  }
  return parsed.toString();
}

function parsePagination(url, options = {}) {
  const defaultLimit = options.defaultLimit ?? 20;
  const maxLimit = options.maxLimit ?? 100;
  const page = Math.max(1, Number.parseInt(url.searchParams.get("page") || "1", 10) || 1);
  const limit = Math.min(
    maxLimit,
    Math.max(1, Number.parseInt(url.searchParams.get("limit") || String(defaultLimit), 10) || defaultLimit),
  );
  return { page, limit, offset: (page - 1) * limit };
}

function validateAccountLimit(value) {
  const limit = Number(value);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100000) {
    bad("Account limit must be an integer between 1 and 100000.");
  }
  return limit;
}

function validateExpiry(value, { requireFuture = false } = {}) {
  if (value === undefined || value === null || String(value).trim() === "") return null;
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) bad("Expiry must be a valid date/time.");
  if (requireFuture && date.getTime() <= Date.now()) bad("Expiry must be in the future.");
  return date.toISOString();
}

function escapeLike(value) {
  return String(value ?? "").replace(/[\\%_]/g, (match) => `\\${match}`);
}

function validateDescription(value) {
  const description = String(value ?? "").trim();
  if (description.length > 200) bad("Description is too long (maximum 200 characters).");
  return description;
}

// D1 schema and automatic migrations.

const SCHEMA_SQL = [
  `CREATE TABLE IF NOT EXISTS referral_codes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL COLLATE NOCASE,
    description TEXT,
    account_limit INTEGER NOT NULL CHECK (account_limit >= 1),
    registrations_used INTEGER NOT NULL DEFAULT 0 CHECK (registrations_used >= 0),
    expires_at TEXT,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled', 'revoked')),
    is_default INTEGER NOT NULL DEFAULT 0 CHECK (is_default IN (0, 1)),
    created_by INTEGER,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    CHECK (registrations_used <= account_limit)
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_referrals_code ON referral_codes(code COLLATE NOCASE)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_referrals_one_default ON referral_codes(is_default) WHERE is_default = 1`,
  `CREATE INDEX IF NOT EXISTS idx_referrals_created ON referral_codes(created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'professor')),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
    referral_code_id INTEGER REFERENCES referral_codes(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username ON users(username COLLATE NOCASE)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_users_one_professor ON users(role) WHERE role = 'professor'`,
  `CREATE INDEX IF NOT EXISTS idx_users_created ON users(created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    csrf_token TEXT NOT NULL,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    user_agent TEXT,
    ip_hash TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at)`,
  `CREATE TABLE IF NOT EXISTS user_keys (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    key_hash TEXT NOT NULL UNIQUE,
    key_prefix TEXT NOT NULL,
    key_value TEXT,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
    created_at TEXT NOT NULL,
    revoked_at TEXT,
    last_used_at TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_keys_user_status ON user_keys(user_id, status)`,
  `CREATE INDEX IF NOT EXISTS idx_keys_last_used ON user_keys(last_used_at DESC)`,
  `CREATE TABLE IF NOT EXISTS apps (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    app_name TEXT,
    package_name TEXT NOT NULL COLLATE NOCASE,
    url TEXT NOT NULL,
    lib_name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_apps_user_pkg ON apps(user_id, package_name COLLATE NOCASE)`,
  `CREATE INDEX IF NOT EXISTS idx_apps_user ON apps(user_id)`,
  `CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    actor_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    target_type TEXT,
    target_id TEXT,
    created_at TEXT NOT NULL,
    safe_metadata TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_audit_actor_time ON audit_logs(actor_user_id, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_audit_time ON audit_logs(created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS rate_limits (
    bucket TEXT PRIMARY KEY,
    count INTEGER NOT NULL,
    window_start INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_rate_window ON rate_limits(window_start)`,
];

let schemaReady = false;
let schemaPromise = null;

async function tableExists(env, name) {
  const row = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ? LIMIT 1")
    .bind(name)
    .first();
  return Boolean(row);
}

async function tableColumns(env, name) {
  const result = await env.DB.prepare(`PRAGMA table_info(${name})`).all();
  return new Set((result.results || []).map((column) => column.name));
}

async function migrateLegacyTables(env) {
  const legacy = [
    ["users", ["status", "referral_code_id"]],
    ["sessions", ["csrf_token"]],
    ["apps", ["package_name"]],
    ["audit_logs", ["action"]],
  ];
  let needed = false;
  for (const [table, required] of legacy) {
    if (!(await tableExists(env, table))) continue;
    const columns = await tableColumns(env, table);
    if (!required.every((column) => columns.has(column))) {
      needed = true;
      break;
    }
  }
  if (!needed) return;
  const statements = [];
  for (const [table] of legacy) {
    if (!(await tableExists(env, table))) continue;
    let target = `legacy_${table}`;
    if (await tableExists(env, target)) target = `${target}_${Date.now().toString(36)}`;
    statements.push(`ALTER TABLE ${table} RENAME TO ${target}`);
  }
  statements.push("DROP INDEX IF EXISTS idx_sessions_user");
  statements.push("DROP INDEX IF EXISTS idx_apps_user");
  await env.DB.batch(statements.map((sql) => env.DB.prepare(sql)));
}

async function ensureKeyValueColumn(env) {
  const columns = await tableColumns(env, "user_keys");
  if (columns.has("key_value")) return;
  try {
    await env.DB.prepare("ALTER TABLE user_keys ADD COLUMN key_value TEXT").run();
  } catch (err) {
    if (!/duplicate column|already exists/i.test(String(err && err.message))) throw err;
  }
}

async function ensureDefaultProfessor(env) {
  if (String(env.ALLOW_DEFAULT_PROFESSOR ?? "true").toLowerCase() === "false") return;
  const existing = await env.DB.prepare("SELECT id FROM users WHERE role = 'professor' LIMIT 1").first();
  if (existing) return;
  const now = new Date().toISOString();
  const passwordHash = await hashPassword(DEFAULT_PROFESSOR_PASSWORD, env);
  try {
    const result = await env.DB.prepare(
      `INSERT INTO users (username, password_hash, role, status, referral_code_id, created_at, updated_at)
       VALUES (?, ?, 'professor', 'active', NULL, ?, ?)`,
    )
      .bind(DEFAULT_PROFESSOR_USERNAME, passwordHash, now, now)
      .run();
    await writeAudit(env, Number(result.meta.last_row_id), "professor.bootstrap", "user", result.meta.last_row_id, {});
  } catch (err) {
    if (!/UNIQUE|constraint/i.test(String(err && err.message))) throw err;
  }
}

async function ensureDefaultReferral(env) {
  const existingDefault = await env.DB.prepare("SELECT id, code FROM referral_codes WHERE is_default = 1 LIMIT 1").first();
  if (existingDefault) return;
  const now = new Date().toISOString();
  const existingCode = await env.DB.prepare("SELECT id FROM referral_codes WHERE code = ? COLLATE NOCASE LIMIT 1")
    .bind(DEFAULT_REFERRAL_CODE)
    .first();
  try {
    if (existingCode) {
      await env.DB.prepare("UPDATE referral_codes SET is_default = 1, updated_at = ? WHERE id = ?")
        .bind(now, existingCode.id)
        .run();
    } else {
      await env.DB.prepare(
        `INSERT INTO referral_codes
           (code, description, account_limit, registrations_used, expires_at, status, is_default, created_by, created_at, updated_at)
         VALUES (?, ?, 1000, 0, NULL, 'active', 1, NULL, ?, ?)`,
      )
        .bind(DEFAULT_REFERRAL_CODE, "Auto-created default referral", now, now)
        .run();
    }
  } catch (err) {
    if (!/UNIQUE|constraint/i.test(String(err && err.message))) throw err;
  }
}

async function initialize(env) {
  if (!env || !env.DB) {
    throw new ApiError(500, "DB_NOT_READY", "Database binding is missing. Bind a D1 database as DB.");
  }
  await migrateLegacyTables(env);
  await env.DB.batch(SCHEMA_SQL.map((sql) => env.DB.prepare(sql)));
  await ensureKeyValueColumn(env);
  await ensureDefaultProfessor(env);
  await ensureDefaultReferral(env);
}

async function ensureSchema(env) {
  if (schemaReady) return;
  if (!schemaPromise) {
    schemaPromise = initialize(env)
      .then(() => {
        schemaReady = true;
      })
      .finally(() => {
        schemaPromise = null;
      });
  }
  await schemaPromise;
}

// Audit log writer.

async function writeAudit(env, actorUserId, action, targetType, targetId, metadata) {
  const BLOCKED = new Set(["password", "new_password", "current_password", "key", "unique_key", "api_key", "token", "session", "secret", "authorization", "cookie", "csrf", "hash"]);
  let safeMetadata = null;
  if (metadata && typeof metadata === "object") {
    const safe = {};
    for (const [rawKey, rawValue] of Object.entries(metadata)) {
      if (BLOCKED.has(String(rawKey).toLowerCase())) continue;
      if (rawValue === undefined || rawValue === null) continue;
      safe[rawKey] = typeof rawValue === "string" ? rawValue.slice(0, 200) : rawValue;
    }
    safeMetadata = JSON.stringify(safe).slice(0, 2000);
  }
  try {
    await env.DB.prepare(
      `INSERT INTO audit_logs (actor_user_id, action, target_type, target_id, created_at, safe_metadata)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        actorUserId ?? null,
        String(action).slice(0, 80),
        targetType ? String(targetType).slice(0, 40) : null,
        targetId !== undefined && targetId !== null ? String(targetId).slice(0, 80) : null,
        new Date().toISOString(),
        safeMetadata,
      )
      .run();
  } catch (err) {
    console.error("audit_write_failed", err && err.message);
  }
}

// D1-backed rate limiter.

async function rateLimit(env, bucket, limit, windowSeconds) {
  const now = Math.floor(Date.now() / 1000);
  const threshold = now - windowSeconds;
  const row = await env.DB.prepare(
    `INSERT INTO rate_limits (bucket, count, window_start)
     VALUES (?1, 1, ?2)
     ON CONFLICT(bucket) DO UPDATE SET
       count = CASE WHEN rate_limits.window_start <= ?3 THEN 1 ELSE rate_limits.count + 1 END,
       window_start = CASE WHEN rate_limits.window_start <= ?3 THEN ?2 ELSE rate_limits.window_start END
     RETURNING count, window_start`,
  )
    .bind(bucket, now, threshold)
    .first();
  if (!row) return;
  if (Number(row.count) > limit) {
    const retryAfter = Math.max(1, Number(row.window_start) + windowSeconds - now);
    fail(429, "RATE_LIMITED", `Too many attempts. Try again in ${retryAfter} seconds.`);
  }
}

async function ipBucket(env, prefix, request) {
  const pepper = env.IP_PEPPER || "arc-ip";
  const digest = await sha256Hex(`${pepper}:${clientIp(request)}`);
  return `${prefix}:${digest.slice(0, 32)}`;
}

// Sessions, cookies and auth guards.

async function createSession(env, request, userId) {
  const token = randomToken(32);
  const csrf = randomToken(32);
  const id = await sha256Hex(token);
  const now = new Date();
  const ttl = Math.min(
    2592000,
    Math.max(3600, Number.parseInt(env.SESSION_TTL_SECONDS || "604800", 10) || 604800),
  );
  const expiresAt = new Date(now.getTime() + ttl * 1000).toISOString();
  const userAgent = (request.headers.get("user-agent") || "").slice(0, 200);
  const ipHash = (await sha256Hex(`${env.IP_PEPPER || "arc-ip"}:${clientIp(request)}`)).slice(0, 32);
  await env.DB.prepare(
    `INSERT INTO sessions (id, user_id, csrf_token, created_at, expires_at, user_agent, ip_hash)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(id, userId, csrf, now.toISOString(), expiresAt, userAgent, ipHash)
    .run();
  return { token, csrf, maxAge: ttl };
}

function sessionCookies(request, env, session) {
  return [
    serializeCookie(request, env, SESSION_COOKIE, session.token, { httpOnly: true, maxAge: session.maxAge }),
    serializeCookie(request, env, CSRF_COOKIE, session.csrf, { httpOnly: false, maxAge: session.maxAge }),
  ];
}

function clearedCookies(request, env) {
  return [
    serializeCookie(request, env, SESSION_COOKIE, "", { httpOnly: true, maxAge: 0 }),
    serializeCookie(request, env, CSRF_COOKIE, "", { httpOnly: false, maxAge: 0 }),
  ];
}

async function loadSession(request, env) {
  const token = getCookie(request, SESSION_COOKIE);
  if (!token) return null;
  const id = await sha256Hex(token);
  const row = await env.DB.prepare(
    `SELECT s.id AS session_id, s.csrf_token, s.expires_at,
            u.id AS user_id, u.username, u.role, u.status, u.created_at AS user_created_at
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.id = ? AND s.expires_at > ?`,
  )
    .bind(id, new Date().toISOString())
    .first();
  if (!row) return null;
  return {
    sessionId: row.session_id,
    csrf: row.csrf_token,
    user: {
      id: row.user_id,
      username: row.username,
      role: row.role,
      status: row.status,
      created_at: row.user_created_at,
    },
  };
}

function requireAuth(session) {
  if (!session) fail(401, "AUTH_REQUIRED", "Please sign in.");
  if (session.user.status !== "active") fail(403, "ACCOUNT_SUSPENDED", "This account is suspended.");
  return session;
}

function requireProfessor(session) {
  requireAuth(session);
  if (session.user.role !== "professor") fail(403, "FORBIDDEN", "Professor access required.");
  return session;
}

function requireCsrf(request, session) {
  const header = request.headers.get("x-csrf-token");
  if (!header || !constantTimeEqualString(header, session.csrf)) {
    fail(403, "FORBIDDEN", "Invalid CSRF token.");
  }
}

// Shared API view models and route helpers.

function parseId(value) {
  const id = Number.parseInt(value, 10);
  if (!Number.isInteger(id) || id <= 0) fail(404, "NOT_FOUND", "Record not found.");
  return id;
}

function safeDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function isLegacyResolvePath(pathname) {
  return /^\/[^/]+\|pkg=/.test(safeDecode(pathname));
}

function userView(row) {
  return {
    id: row.id,
    username: row.username,
    role: row.role,
    status: row.status,
    created_at: row.created_at,
    referral_code: row.referral_code || null,
    app_count: Number(row.app_count || 0),
    active_keys: Number(row.active_keys || 0),
    revoked_keys: Number(row.revoked_keys || 0),
  };
}

function referralView(row) {
  const used = Number(row.registrations_used || 0);
  const limit = Number(row.account_limit || 0);
  const expired = row.expires_at ? new Date(row.expires_at).getTime() <= Date.now() : false;
  const usable = row.status === "active" && !expired && used < limit;
  return {
    id: row.id,
    code: row.code,
    description: row.description,
    account_limit: limit,
    registrations_used: used,
    remaining: Math.max(0, limit - used),
    expires_at: row.expires_at,
    status: row.status,
    is_default: Number(row.is_default) === 1,
    is_expired: expired,
    usable,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

const USER_SELECT = `
  SELECT u.id, u.username, u.role, u.status, u.created_at,
         rc.code AS referral_code,
         (SELECT COUNT(*) FROM apps a WHERE a.user_id = u.id) AS app_count,
         (SELECT COUNT(*) FROM user_keys k WHERE k.user_id = u.id AND k.status = 'active') AS active_keys,
         (SELECT COUNT(*) FROM user_keys k WHERE k.user_id = u.id AND k.status = 'revoked') AS revoked_keys
    FROM users u LEFT JOIN referral_codes rc ON rc.id = u.referral_code_id`;

// Public configuration route.

async function publicConfig({ env }) {
  const referral = await env.DB.prepare(
    `SELECT code, status, expires_at, registrations_used, account_limit
       FROM referral_codes WHERE is_default = 1 LIMIT 1`,
  ).first();
  const professor = await env.DB.prepare("SELECT username FROM users WHERE role = 'professor' LIMIT 1").first();
  return json({
    success: true,
    brand: "CrackLib",
    max_active_keys: MAX_ACTIVE_KEYS,
    default_referral_code: referral ? referral.code : null,
    default_referral_valid: referral ? referralView(referral).usable : false,
    default_admin_warning: Boolean(professor && professor.username.toLowerCase() === DEFAULT_PROFESSOR_USERNAME),
  });
}

// Registration, login, logout and current user routes.

async function setupProfessor({ request, env }) {
  assertSameOrigin(request, env);
  const configuredToken = env.PROFESSOR_SETUP_TOKEN;
  if (!configuredToken) fail(503, "SETUP_DISABLED", "Professor setup is disabled.");
  await rateLimit(env, await ipBucket(env, "setup", request), 5, 3600);
  const existing = await env.DB.prepare("SELECT COUNT(*) AS total FROM users WHERE role = 'professor'").first();
  if (existing && Number(existing.total) > 0) fail(403, "SETUP_CLOSED", "A professor account already exists.");
  const token = request.headers.get("x-setup-token") || "";
  if (!constantTimeEqualString(token, configuredToken)) fail(403, "INVALID_SETUP_TOKEN", "Invalid setup token.");
  const body = await readPayload(request, 16 * 1024);
  const username = validateUsername(body.username);
  const password = validatePassword(body.password);
  const now = new Date().toISOString();
  const passwordHash = await hashPassword(password, env);
  const result = await env.DB.prepare(
    `INSERT INTO users (username, password_hash, role, status, referral_code_id, created_at, updated_at)
     VALUES (?, ?, 'professor', 'active', NULL, ?, ?)`,
  )
    .bind(username, passwordHash, now, now)
    .run();
  const userId = Number(result.meta.last_row_id);
  await writeAudit(env, userId, "professor.setup", "user", userId, {});
  return json({ success: true, user: { id: userId, username, role: "professor" } }, 201);
}

async function register({ request, env }) {
  assertSameOrigin(request, env);
  await rateLimit(env, await ipBucket(env, "register", request), 8, 3600);
  const body = await readPayload(request, 16 * 1024);
  const username = validateUsername(body.username);
  const password = validatePassword(body.password);
  const referralCode = validateReferralInput(body.referral_code);
  const existing = await env.DB.prepare("SELECT id FROM users WHERE username = ?").bind(username).first();
  if (existing) fail(409, "USERNAME_TAKEN", "That username is already taken.");
  const now = new Date().toISOString();
  const referral = await env.DB.prepare(
    `UPDATE referral_codes
        SET registrations_used = registrations_used + 1, updated_at = ?1
      WHERE code = ?2 COLLATE NOCASE AND status = 'active'
        AND (expires_at IS NULL OR expires_at > ?1)
        AND registrations_used < account_limit
      RETURNING id, code`,
  )
    .bind(now, referralCode)
    .first();
  if (!referral) fail(400, "INVALID_REFERRAL", "Referral code is invalid, disabled, expired, or fully used.");
  let insert;
  try {
    const passwordHash = await hashPassword(password, env);
    insert = await env.DB.prepare(
      `INSERT INTO users (username, password_hash, role, status, referral_code_id, created_at, updated_at)
       VALUES (?, ?, 'user', 'active', ?, ?, ?)`,
    )
      .bind(username, passwordHash, referral.id, now, now)
      .run();
  } catch (err) {
    await env.DB.prepare(
      `UPDATE referral_codes SET registrations_used = CASE WHEN registrations_used > 0 THEN registrations_used - 1 ELSE 0 END, updated_at = ? WHERE id = ?`,
    )
      .bind(new Date().toISOString(), referral.id)
      .run();
    if (/UNIQUE|constraint/i.test(String(err && err.message))) fail(409, "USERNAME_TAKEN", "That username is already taken.");
    throw err;
  }
  const userId = Number(insert.meta.last_row_id);
  const session = await createSession(env, request, userId);
  await writeAudit(env, userId, "register", "user", userId, { referral_code: referral.code });
  return json(
    { success: true, user: { id: userId, username, role: "user" }, csrf_token: session.csrf, max_active_keys: MAX_ACTIVE_KEYS },
    201,
    sessionCookies(request, env, session),
  );
}

async function login({ request, env }) {
  assertSameOrigin(request, env);
  await rateLimit(env, await ipBucket(env, "login", request), 20, 900);
  const body = await readPayload(request, 16 * 1024);
  const username = String(body.username ?? "").trim();
  const password = String(body.password ?? "");
  if (!username || username.length > 64 || !password || password.length > 256) {
    fail(401, "INVALID_CREDENTIALS", "Invalid username or password.");
  }
  await rateLimit(env, `login:user:${username.toLowerCase()}`, 10, 900);
  const user = await env.DB.prepare(
    `SELECT id, username, password_hash, role, status, created_at FROM users WHERE username = ?`,
  )
    .bind(username)
    .first();
  if (!user) fail(401, "INVALID_CREDENTIALS", "Invalid username or password.");
  const valid = await verifyPassword(password, user.password_hash, env);
  if (!valid) {
    await writeAudit(env, user.id, "login.failed", "user", user.id, {});
    fail(401, "INVALID_CREDENTIALS", "Invalid username or password.");
  }
  if (user.status !== "active") fail(403, "ACCOUNT_SUSPENDED", "This account is suspended.");
  const session = await createSession(env, request, user.id);
  await writeAudit(env, user.id, "login", "user", user.id, {});
  return json(
    { success: true, user: { id: user.id, username: user.username, role: user.role, created_at: user.created_at }, csrf_token: session.csrf, max_active_keys: MAX_ACTIVE_KEYS },
    200,
    sessionCookies(request, env, session),
  );
}

async function logout({ request, env, session }) {
  requireAuth(session);
  requireCsrf(request, session);
  await env.DB.prepare("DELETE FROM sessions WHERE id = ?").bind(session.sessionId).run();
  await writeAudit(env, session.user.id, "logout", "session", session.sessionId, {});
  return json({ success: true }, 200, clearedCookies(request, env));
}

async function me({ env, session }) {
  requireAuth(session);
  return json({
    success: true,
    user: { id: session.user.id, username: session.user.username, role: session.user.role, created_at: session.user.created_at },
    csrf_token: session.csrf,
    max_active_keys: MAX_ACTIVE_KEYS,
  });
}

// Profile overview, activity and password routes.

async function overview({ env, session }) {
  requireAuth(session);
  const uid = session.user.id;
  const [appCount, keyCount, recentApps, activity] = await Promise.all([
    env.DB.prepare("SELECT COUNT(*) AS total FROM apps WHERE user_id = ?").bind(uid).first(),
    env.DB.prepare("SELECT COUNT(*) AS total FROM user_keys WHERE user_id = ? AND status = 'active'").bind(uid).first(),
    env.DB.prepare(
      `SELECT id, app_name, package_name, lib_name, url, status, created_at
         FROM apps WHERE user_id = ? ORDER BY created_at DESC LIMIT 3`,
    )
      .bind(uid)
      .all(),
    env.DB.prepare(
      `SELECT action, target_type, target_id, created_at
         FROM audit_logs WHERE actor_user_id = ? ORDER BY created_at DESC LIMIT 8`,
    )
      .bind(uid)
      .all(),
  ]);
  return json({
    success: true,
    user: session.user,
    stats: {
      apps: Number(appCount?.total || 0),
      active_keys: Number(keyCount?.total || 0),
      max_active_keys: MAX_ACTIVE_KEYS,
      member_since: session.user.created_at,
    },
    recent_apps: recentApps.results || [],
    activity: activity.results || [],
  });
}

async function activity({ env, session, url }) {
  requireAuth(session);
  const { limit } = parsePagination(url, { defaultLimit: 20, maxLimit: 100 });
  const rows = await env.DB.prepare(
    `SELECT action, target_type, target_id, created_at, safe_metadata
       FROM audit_logs WHERE actor_user_id = ? ORDER BY created_at DESC LIMIT ?`,
  )
    .bind(session.user.id, limit)
    .all();
  return json({ success: true, items: rows.results || [] });
}

async function changePassword({ request, env, session }) {
  requireAuth(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);
  const body = await readPayload(request, 16 * 1024);
  const current = String(body.current_password ?? "");
  const next = validatePassword(body.new_password);
  const user = await env.DB.prepare("SELECT password_hash FROM users WHERE id = ?").bind(session.user.id).first();
  if (!user || !(await verifyPassword(current, user.password_hash, env))) {
    fail(400, "INVALID_PASSWORD", "Current password is incorrect.");
  }
  const hash = await hashPassword(next, env);
  await env.DB.batch([
    env.DB.prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?").bind(
      hash,
      new Date().toISOString(),
      session.user.id,
    ),
    env.DB.prepare("DELETE FROM sessions WHERE user_id = ? AND id != ?").bind(session.user.id, session.sessionId),
  ]);
  await writeAudit(env, session.user.id, "password.change", "user", session.user.id, {});
  return json({ success: true });
}

// User app CRUD routes.

async function appsList({ env, session, url }) {
  requireAuth(session);
  const { page, limit, offset } = parsePagination(url, { defaultLimit: 20, maxLimit: 100 });
  const q = String(url.searchParams.get("q") || "").trim();
  let where = "WHERE user_id = ?";
  const binds = [session.user.id];
  if (q) {
    where += " AND (package_name LIKE ? ESCAPE '\\' OR app_name LIKE ? ESCAPE '\\')";
    const needle = `%${escapeLike(q)}%`;
    binds.push(needle, needle);
  }
  const totalRow = await env.DB.prepare(`SELECT COUNT(*) AS total FROM apps ${where}`).bind(...binds).first();
  const rows = await env.DB.prepare(
    `SELECT id, app_name, package_name, url, lib_name, status, created_at, updated_at
       FROM apps ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
  )
    .bind(...binds, limit, offset)
    .all();
  return json({ success: true, page, limit, total: Number(totalRow?.total || 0), items: rows.results || [] });
}

async function appCreate({ request, env, session }) {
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
    if (/UNIQUE|constraint/i.test(String(err && err.message))) fail(409, "DUPLICATE_PACKAGE", "You already have an app with this package name.");
    throw err;
  }
  const appId = Number(result.meta.last_row_id);
  await writeAudit(env, session.user.id, "app.create", "app", appId, { package_name: packageName });
  return json(
    { success: true, app: { id: appId, app_name: appName, package_name: packageName, url, lib_name: libName, status: "active", created_at: now, updated_at: now } },
    201,
  );
}

async function appGet({ env, session, params }) {
  requireAuth(session);
  const id = parseId(params[1]);
  const row = await env.DB.prepare(
    `SELECT id, app_name, package_name, url, lib_name, status, created_at, updated_at
       FROM apps WHERE id = ? AND user_id = ?`,
  )
    .bind(id, session.user.id)
    .first();
  if (!row) fail(404, "NOT_FOUND", "App not found.");
  return json({ success: true, app: row });
}

async function appUpdate({ request, env, session, params }) {
  requireAuth(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);
  const id = parseId(params[1]);
  const existing = await env.DB.prepare("SELECT id, created_at FROM apps WHERE id = ? AND user_id = ?").bind(id, session.user.id).first();
  if (!existing) fail(404, "NOT_FOUND", "App not found.");
  const body = await readPayload(request, 16 * 1024);
  const packageName = validatePackageName(body.package_name);
  const appName = validateAppName(body.app_name, packageName);
  const url = validateUrl(body.url, env);
  const libName = validateLibName(body.lib_name);
  const now = new Date().toISOString();
  try {
    await env.DB.prepare(
      `UPDATE apps SET app_name = ?, package_name = ?, url = ?, lib_name = ?, updated_at = ?
        WHERE id = ? AND user_id = ?`,
    )
      .bind(appName, packageName, url, libName, now, id, session.user.id)
      .run();
  } catch (err) {
    if (/UNIQUE|constraint/i.test(String(err && err.message))) fail(409, "DUPLICATE_PACKAGE", "You already have an app with this package name.");
    throw err;
  }
  await writeAudit(env, session.user.id, "app.update", "app", id, { package_name: packageName });
  return json({ success: true, app: { id, app_name: appName, package_name: packageName, url, lib_name: libName, status: "active", created_at: existing.created_at, updated_at: now } });
}

async function appRemove({ request, env, session, params }) {
  requireAuth(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);
  const id = parseId(params[1]);
  const row = await env.DB.prepare("SELECT package_name FROM apps WHERE id = ? AND user_id = ?").bind(id, session.user.id).first();
  if (!row) fail(404, "NOT_FOUND", "App not found.");
  await env.DB.prepare("DELETE FROM apps WHERE id = ? AND user_id = ?").bind(id, session.user.id).run();
  await writeAudit(env, session.user.id, "app.delete", "app", id, { package_name: row.package_name });
  return json({ success: true });
}

// User key create, list, reveal, revoke and delete routes.

async function keysList({ env, session }) {
  requireAuth(session);
  const rows = await env.DB.prepare(
    `SELECT id, key_prefix, status, created_at, revoked_at, last_used_at, (key_value IS NOT NULL) AS can_copy
       FROM user_keys WHERE user_id = ? ORDER BY created_at DESC`,
  )
    .bind(session.user.id)
    .all();
  const items = (rows.results || []).map((row) => ({
    id: row.id,
    key_prefix: row.key_prefix,
    status: row.status,
    created_at: row.created_at,
    revoked_at: row.revoked_at,
    last_used_at: row.last_used_at,
    can_copy: Boolean(row.can_copy),
  }));
  return json({
    success: true,
    max_active_keys: MAX_ACTIVE_KEYS,
    active_count: items.filter((item) => item.status === "active").length,
    items,
  });
}

async function keyCreate({ request, env, session }) {
  requireAuth(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);
  await rateLimit(env, `keygen:user:${session.user.id}`, 10, 3600);
  const key = generateUniqueKey();
  const hash = await hashApiKey(env, key);
  const sealed = await sealUniqueKey(env, key);
  const now = new Date().toISOString();
  const result = await env.DB.prepare(
    `INSERT INTO user_keys (user_id, key_hash, key_prefix, key_value, status, created_at)
     SELECT ?1, ?2, ?3, ?4, 'active', ?5
      WHERE (SELECT COUNT(*) FROM user_keys WHERE user_id = ?1 AND status = 'active') < ?6`,
  )
    .bind(session.user.id, hash, keyPrefix(key), sealed, now, MAX_ACTIVE_KEYS)
    .run();
  if (!result.meta.changes) fail(409, "KEY_LIMIT_REACHED", `You already have ${MAX_ACTIVE_KEYS} active keys.`);
  const keyId = Number(result.meta.last_row_id);
  await writeAudit(env, session.user.id, "key.create", "key", keyId, { key_prefix: keyPrefix(key) });
  return json(
    { success: true, key: { id: keyId, key, key_prefix: keyPrefix(key), status: "active", created_at: now }, note: "You can copy this key again from the Keys page." },
    201,
  );
}

async function keyReveal({ request, env, session, params }) {
  requireAuth(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);
  const id = parseId(params[1]);
  const row = await env.DB.prepare("SELECT id, key_prefix, key_value, status FROM user_keys WHERE id = ? AND user_id = ?")
    .bind(id, session.user.id)
    .first();
  if (!row) fail(404, "NOT_FOUND", "Key not found.");
  const key = await openUniqueKey(env, row.key_value);
  if (!key) fail(409, "KEY_NOT_STORED", "The copy for this key is not available. Delete it and generate a new key.");
  await writeAudit(env, session.user.id, "key.copy", "key", id, { key_prefix: row.key_prefix });
  return json({ success: true, key: { id, key } });
}

async function keyRevoke({ request, env, session, params }) {
  requireAuth(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);
  const id = parseId(params[1]);
  const now = new Date().toISOString();
  const result = await env.DB.prepare(
    `UPDATE user_keys SET status = 'revoked', revoked_at = ? WHERE id = ? AND user_id = ? AND status = 'active'`,
  )
    .bind(now, id, session.user.id)
    .run();
  if (!result.meta.changes) fail(404, "NOT_FOUND", "Active key not found.");
  await writeAudit(env, session.user.id, "key.revoke", "key", id, {});
  return json({ success: true });
}

async function keyRemove({ request, env, session, params }) {
  requireAuth(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);
  const id = parseId(params[1]);
  const row = await env.DB.prepare("SELECT key_prefix, status FROM user_keys WHERE id = ? AND user_id = ?").bind(id, session.user.id).first();
  if (!row) fail(404, "NOT_FOUND", "Key not found.");
  await env.DB.prepare("DELETE FROM user_keys WHERE id = ? AND user_id = ?").bind(id, session.user.id).run();
  await writeAudit(env, session.user.id, "key.delete", "key", id, { key_prefix: row.key_prefix, was_active: row.status === "active" });
  return json({ success: true });
}

// Professor users and referral management routes.

async function professorOverview({ env, session }) {
  requireProfessor(session);
  const [users, activeUsers, apps, keys, referrals, recent] = await Promise.all([
    env.DB.prepare("SELECT COUNT(*) AS total FROM users").first(),
    env.DB.prepare("SELECT COUNT(*) AS total FROM users WHERE status = 'active'").first(),
    env.DB.prepare("SELECT COUNT(*) AS total FROM apps").first(),
    env.DB.prepare("SELECT COUNT(*) AS total FROM user_keys WHERE status = 'active'").first(),
    env.DB.prepare("SELECT COUNT(*) AS total FROM referral_codes").first(),
    env.DB.prepare(
      `SELECT u.id, u.username, u.role, u.status, u.created_at,
              (SELECT COUNT(*) FROM apps a WHERE a.user_id = u.id) AS app_count
         FROM users u ORDER BY u.created_at DESC LIMIT 6`,
    ).all(),
  ]);
  return json({
    success: true,
    stats: {
      users: Number(users?.total || 0),
      active_users: Number(activeUsers?.total || 0),
      apps: Number(apps?.total || 0),
      active_keys: Number(keys?.total || 0),
      referrals: Number(referrals?.total || 0),
    },
    recent_users: recent.results || [],
  });
}

async function professorUsers({ env, session, url }) {
  requireProfessor(session);
  const { page, limit, offset } = parsePagination(url, { defaultLimit: 20, maxLimit: 100 });
  const q = String(url.searchParams.get("q") || "").trim();
  let where = "";
  const binds = [];
  if (q) {
    where = " WHERE u.username LIKE ? ESCAPE '\\'";
    binds.push(`%${escapeLike(q)}%`);
  }
  const totalRow = await env.DB.prepare(`SELECT COUNT(*) AS total FROM users u${where}`).bind(...binds).first();
  const rows = await env.DB.prepare(`${USER_SELECT}${where} ORDER BY u.created_at DESC LIMIT ? OFFSET ?`)
    .bind(...binds, limit, offset)
    .all();
  return json({ success: true, page, limit, total: Number(totalRow?.total || 0), items: (rows.results || []).map(userView) });
}

async function professorUserDetail({ env, session, params }) {
  requireProfessor(session);
  const id = parseId(params[1]);
  const row = await env.DB.prepare(`${USER_SELECT} WHERE u.id = ?`).bind(id).first();
  if (!row) fail(404, "NOT_FOUND", "User not found.");
  const [apps, keys] = await Promise.all([
    env.DB.prepare(
      `SELECT id, app_name, package_name, lib_name, url, status, created_at FROM apps WHERE user_id = ? ORDER BY created_at DESC`,
    )
      .bind(id)
      .all(),
    env.DB.prepare(
      `SELECT id, key_prefix, status, created_at, revoked_at, last_used_at FROM user_keys WHERE user_id = ? ORDER BY created_at DESC`,
    )
      .bind(id)
      .all(),
  ]);
  return json({ success: true, user: userView(row), apps: apps.results || [], keys: keys.results || [] });
}

async function professorUserAudit({ env, session, params, url }) {
  requireProfessor(session);
  const id = parseId(params[1]);
  const user = await env.DB.prepare("SELECT id FROM users WHERE id = ?").bind(id).first();
  if (!user) fail(404, "NOT_FOUND", "User not found.");
  const { limit } = parsePagination(url, { defaultLimit: 20, maxLimit: 100 });
  const rows = await env.DB.prepare(
    `SELECT action, target_type, target_id, created_at, safe_metadata
       FROM audit_logs WHERE actor_user_id = ? ORDER BY created_at DESC LIMIT ?`,
  )
    .bind(id, limit)
    .all();
  return json({ success: true, items: rows.results || [] });
}

async function loadTargetUser(env, id) {
  const user = await env.DB.prepare("SELECT id, username, role, status FROM users WHERE id = ?").bind(id).first();
  if (!user) fail(404, "NOT_FOUND", "User not found.");
  if (user.role === "professor") fail(400, "FORBIDDEN", "The professor account cannot be modified here.");
  return user;
}

async function suspendUser({ request, env, session, params }) {
  requireProfessor(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);
  const id = parseId(params[1]);
  const user = await loadTargetUser(env, id);
  const now = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare("UPDATE users SET status = 'suspended', updated_at = ? WHERE id = ?").bind(now, id),
    env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(id),
  ]);
  await writeAudit(env, session.user.id, "user.suspend", "user", id, { username: user.username });
  return json({ success: true });
}

async function reactivateUser({ request, env, session, params }) {
  requireProfessor(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);
  const id = parseId(params[1]);
  const user = await loadTargetUser(env, id);
  await env.DB.prepare("UPDATE users SET status = 'active', updated_at = ? WHERE id = ?")
    .bind(new Date().toISOString(), id)
    .run();
  await writeAudit(env, session.user.id, "user.reactivate", "user", id, { username: user.username });
  return json({ success: true });
}

async function revokeUserKeys({ request, env, session, params }) {
  requireProfessor(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);
  const id = parseId(params[1]);
  const user = await loadTargetUser(env, id);
  const now = new Date().toISOString();
  const result = await env.DB.prepare(
    `UPDATE user_keys SET status = 'revoked', revoked_at = ? WHERE user_id = ? AND status = 'active'`,
  )
    .bind(now, id)
    .run();
  await writeAudit(env, session.user.id, "user.revoke_keys", "user", id, { username: user.username, revoked: Number(result.meta.changes || 0) });
  return json({ success: true, revoked: Number(result.meta.changes || 0) });
}

async function referralsList({ env, session, url }) {
  requireProfessor(session);
  const { page, limit, offset } = parsePagination(url, { defaultLimit: 20, maxLimit: 100 });
  const totalRow = await env.DB.prepare("SELECT COUNT(*) AS total FROM referral_codes").first();
  const rows = await env.DB.prepare(
    `SELECT id, code, description, account_limit, registrations_used, expires_at, status, is_default, created_at, updated_at
       FROM referral_codes ORDER BY created_at DESC LIMIT ? OFFSET ?`,
  )
    .bind(limit, offset)
    .all();
  return json({ success: true, page, limit, total: Number(totalRow?.total || 0), items: (rows.results || []).map(referralView) });
}

async function referralCreate({ request, env, session }) {
  requireProfessor(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);
  const body = await readPayload(request, 16 * 1024);
  const description = validateDescription(body.description);
  const accountLimit = validateAccountLimit(body.account_limit);
  const expiresAt = validateExpiry(body.expires_at, { requireFuture: true });
  const now = new Date().toISOString();
  let created = null;
  for (let attempt = 0; attempt < 5 && !created; ++attempt) {
    const code = `ARC-${randomFromAlphabet(8, CODE_ALPHABET)}`;
    try {
      created = await env.DB.prepare(
        `INSERT INTO referral_codes
           (code, description, account_limit, registrations_used, expires_at, status, is_default, created_by, created_at, updated_at)
         VALUES (?, ?, ?, 0, ?, 'active', 0, ?, ?, ?)
         RETURNING id, code, description, account_limit, registrations_used, expires_at, status, is_default, created_at, updated_at`,
      )
        .bind(code, description || null, accountLimit, expiresAt, session.user.id, now, now)
        .first();
    } catch (err) {
      if (!/UNIQUE|constraint/i.test(String(err && err.message))) throw err;
    }
  }
  if (!created) fail(500, "INTERNAL_ERROR", "Could not generate a unique referral code.");
  await writeAudit(env, session.user.id, "referral.create", "referral", created.id, { code: created.code, account_limit: accountLimit });
  return json({ success: true, referral: referralView(created) }, 201);
}

async function referralUpdate({ request, env, session, params }) {
  requireProfessor(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);
  const id = parseId(params[1]);
  const existing = await env.DB.prepare("SELECT * FROM referral_codes WHERE id = ?").bind(id).first();
  if (!existing) fail(404, "NOT_FOUND", "Referral not found.");
  const body = await readPayload(request, 16 * 1024);
  const description = body.description !== undefined ? validateDescription(body.description) : existing.description;
  const accountLimit = body.account_limit !== undefined ? validateAccountLimit(body.account_limit) : Number(existing.account_limit);
  const expiresAt = body.expires_at !== undefined ? validateExpiry(body.expires_at, { requireFuture: false }) : existing.expires_at;
  if (accountLimit < Number(existing.registrations_used)) {
    fail(400, "VALIDATION_ERROR", "Account limit cannot be lower than the number of registrations already used.");
  }
  const now = new Date().toISOString();
  await env.DB.prepare("UPDATE referral_codes SET description = ?, account_limit = ?, expires_at = ?, updated_at = ? WHERE id = ?")
    .bind(description || null, accountLimit, expiresAt, now, id)
    .run();
  await writeAudit(env, session.user.id, "referral.update", "referral", id, { code: existing.code, account_limit: accountLimit });
  const updated = await env.DB.prepare("SELECT * FROM referral_codes WHERE id = ?").bind(id).first();
  return json({ success: true, referral: referralView(updated) });
}

async function referralStatus({ request, env, session, params, status, action }) {
  requireProfessor(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);
  const id = parseId(params[1]);
  const existing = await env.DB.prepare("SELECT * FROM referral_codes WHERE id = ?").bind(id).first();
  if (!existing) fail(404, "NOT_FOUND", "Referral not found.");
  const now = new Date().toISOString();
  const nextDefault = status === "active" ? Number(existing.is_default) : 0;
  await env.DB.prepare("UPDATE referral_codes SET status = ?, is_default = ?, updated_at = ? WHERE id = ?")
    .bind(status, nextDefault, now, id)
    .run();
  await writeAudit(env, session.user.id, action, "referral", id, { code: existing.code, status });
  return json({ success: true });
}

const referralEnable = (ctx) => referralStatus({ ...ctx, status: "active", action: "referral.enable" });
const referralDisable = (ctx) => referralStatus({ ...ctx, status: "disabled", action: "referral.disable" });
const referralRevoke = (ctx) => referralStatus({ ...ctx, status: "revoked", action: "referral.revoke" });

async function referralDefault({ request, env, session, params }) {
  requireProfessor(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);
  const id = parseId(params[1]);
  const referral = await env.DB.prepare("SELECT * FROM referral_codes WHERE id = ?").bind(id).first();
  if (!referral) fail(404, "NOT_FOUND", "Referral not found.");
  if (!referralView(referral).usable) fail(400, "REFERRAL_NOT_USABLE", "Only an active, unexpired, non-exhausted referral can be default.");
  const now = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare("UPDATE referral_codes SET is_default = 0, updated_at = ? WHERE is_default = 1").bind(now),
    env.DB.prepare("UPDATE referral_codes SET is_default = 1, updated_at = ? WHERE id = ?").bind(now, id),
  ]);
  await writeAudit(env, session.user.id, "referral.default", "referral", id, { code: referral.code });
  return json({ success: true, default_referral_code: referral.code });
}

async function referralClearDefault({ request, env, session }) {
  requireProfessor(session);
  requireCsrf(request, session);
  assertSameOrigin(request, env);
  await env.DB.prepare("UPDATE referral_codes SET is_default = 0, updated_at = ? WHERE is_default = 1")
    .bind(new Date().toISOString())
    .run();
  await writeAudit(env, session.user.id, "referral.default_clear", "referral", null, {});
  return json({ success: true });
}

async function referralUsers({ env, session, params, url }) {
  requireProfessor(session);
  const id = parseId(params[1]);
  const referral = await env.DB.prepare("SELECT id, code FROM referral_codes WHERE id = ?").bind(id).first();
  if (!referral) fail(404, "NOT_FOUND", "Referral not found.");
  const { page, limit, offset } = parsePagination(url, { defaultLimit: 20, maxLimit: 100 });
  const totalRow = await env.DB.prepare("SELECT COUNT(*) AS total FROM users WHERE referral_code_id = ?").bind(id).first();
  const rows = await env.DB.prepare(
    `SELECT id, username, status, created_at FROM users WHERE referral_code_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?`,
  )
    .bind(id, limit, offset)
    .all();
  return json({
    success: true,
    referral: { id: referral.id, code: referral.code },
    page,
    limit,
    total: Number(totalRow?.total || 0),
    items: rows.results || [],
  });
}

// Native resolve API routes.

async function resolveCore({ request, env, url, key = "", inlinePkg = "", prefetchedBody }) {
  let body = prefetchedBody;
  if (body === undefined) {
    body = {};
    if (request.method !== "GET" && request.method !== "HEAD") body = await readPayload(request, 8 * 1024);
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
  return json({ success: true, libname: app.lib_name, url: app.url });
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
  ["GET", /^\/api\/professor\/users$/, "professor", professorUsers],
  ["GET", /^\/api\/professor\/users\/(\d+)$/, "professor", professorUserDetail],
  ["GET", /^\/api\/professor\/users\/(\d+)\/audit$/, "professor", professorUserAudit],
  ["POST", /^\/api\/professor\/users\/(\d+)\/suspend$/, "professor", suspendUser],
  ["POST", /^\/api\/professor\/users\/(\d+)\/reactivate$/, "professor", reactivateUser],
  ["POST", /^\/api\/professor\/users\/(\d+)\/revoke-keys$/, "professor", revokeUserKeys],
  ["GET", /^\/api\/professor\/referrals$/, "professor", referralsList],
  ["POST", /^\/api\/professor\/referrals$/, "professor", referralCreate],
  ["DELETE", /^\/api\/professor\/referrals\/default$/, "professor", referralClearDefault],
  ["PATCH", /^\/api\/professor\/referrals\/(\d+)$/, "professor", referralUpdate],
  ["POST", /^\/api\/professor\/referrals\/(\d+)\/enable$/, "professor", referralEnable],
  ["POST", /^\/api\/professor\/referrals\/(\d+)\/disable$/, "professor", referralDisable],
  ["POST", /^\/api\/professor\/referrals\/(\d+)\/revoke$/, "professor", referralRevoke],
  ["POST", /^\/api\/professor\/referrals\/(\d+)\/default$/, "professor", referralDefault],
  ["GET", /^\/api\/professor\/referrals\/(\d+)\/users$/, "professor", referralUsers],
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

// Static asset content types and security headers.

function contentTypeFor(path) {
  if (path.endsWith(".css")) return "text/css; charset=utf-8";
  if (path.endsWith(".js")) return "text/javascript; charset=utf-8";
  if (path.endsWith(".svg")) return "image/svg+xml";
  if (path.endsWith(".txt")) return "text/plain; charset=utf-8";
  if (path.endsWith(".json")) return "application/json; charset=utf-8";
  return "text/html; charset=utf-8";
}

function withSecurityHeaders(response) {
  const headers = new Headers(response.headers);
  headers.set("x-frame-options", "DENY");
  headers.set("x-content-type-options", "nosniff");
  headers.set("referrer-policy", "no-referrer");
  headers.set("x-robots-tag", "noindex, nofollow");
  headers.set("permissions-policy", "geolocation=(), microphone=(), camera=()");
  headers.set("cross-origin-opener-policy", "same-origin");
  headers.set(
    "content-security-policy",
    "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  );
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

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
    ctx.waitUntil(
      env.DB.batch([
        env.DB.prepare("DELETE FROM rate_limits WHERE window_start < ?").bind(rateCutoff),
        env.DB.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(iso),
        env.DB.prepare("DELETE FROM audit_logs WHERE created_at < ?").bind(auditCutoff),
      ]),
    );
  },
};
