(() => {
  const CFG = window.OPS_CONFIG || { WORKER_URL: "" };
  const UI = window.LumexUI;
  const PASS_KEY = CFG.STORAGE_KEY || "lumex_ops_password";
  const WORKER = (CFG.WORKER_URL || "").replace(/\/$/, "");

  const DEFAULT_STATE = () => ({
    enabled: true,
    app_package: "",
    use_global: true,
    dialog: {
      enabled: true,
      mode: "multi_list",
      every_n_sessions: 3,
      min_session: 2,
      cooldown_hours: 12,
      trigger_mode: "on_menu_idle",
      active_hours: { enabled: false, start: 9, end: 23 },
      date_window: { start: "", end: "" },
      title: "Try our other games",
      subtitle: "Hand-picked by Lumex Studio",
      cta_text: "See all games →",
      max_games: 3,
    },
    list: {
      title: "More Games",
      subtitle: "Hand-crafted puzzle & arcade games",
      layout: "vertical_cards",
    },
    promo_message: {
      enabled: false,
      id: "promo_campaign_1",
      title: "",
      body: "",
      image_url: "",
      cta_text: "Play Now",
      package: "",
      url: "",
      every_n_sessions: 2,
      max_shows: 3,
      trigger_mode: "on_menu_idle",
      cooldown_hours: 6,
      active_hours: { enabled: false, start: 10, end: 23 },
    },
    games: [],
  });

  let state = DEFAULT_STATE();
  let currentAppPkg = "";
  let collapsedMap = {};
  let previewMode = "all";
  let previewOwnPkg = "";
  let initialSnapshot = "";
  let dragSourceIdx = null;
  let publishBusy = false;

  const $ = (id) => document.getElementById(id);

  function showToast(msg, type = "info") {
    if (UI && UI.showToast) {
      UI.showToast(msg, type);
      return;
    }
    const el = $("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
  }

  function setStatus(msg, cls = "") {
    const el = $("status-msg");
    el.textContent = msg;
    el.className = cls || "muted";
  }

  function getPass() { return localStorage.getItem(PASS_KEY) || ""; }

  function showGate(errMsg = "") {
    $("app-shell").classList.add("hidden");
    $("auth-gate").classList.remove("hidden");
    $("gate-error").textContent = errMsg;
    if (errMsg) {
      $("login-form").classList.remove("shake");
      void $("login-form").offsetWidth;
      $("login-form").classList.add("shake");
    }
  }

  function showApp() {
    $("auth-gate").classList.add("hidden");
    $("app-shell").classList.remove("hidden");
    $("gate-error").textContent = "";
  }

  function escapeHtml(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function parsePackageOrUrl(raw) {
    const val = (raw || "").trim();
    if (!val) return { pkg: "", url: "" };
    if (val.startsWith("https://")) {
      const m = val.match(/[?&]id=([A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+)/);
      return { pkg: m ? m[1] : "", url: val };
    }
    if (/^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$/.test(val)) {
      return { pkg: val, url: `https://play.google.com/store/apps/details?id=${val}` };
    }
    return { pkg: val, url: "" };
  }

  async function workerFetch(path, opts = {}, overridePass = null) {
    const pass = overridePass !== null ? overridePass : getPass();
    let res;
    try {
      res = await fetch(`${WORKER}${path}`, {
        ...opts,
        headers: {
          "X-Dashboard-Password": pass,
          ...(opts.headers || {}),
        },
      });
    } catch (netErr) {
      const err = new Error("اتصال با سرور برقرار نشد. اینترنت یا وضعیت Cloudflare Worker را بررسی کنید.");
      err.code = "NETWORK";
      throw err;
    }
    if (res.status === 401) {
      const err = new Error(overridePass === null ? "نشست منقضی شده یا رمز عبور معتبر نیست." : "رمز عبور واردشده اشتباه است.");
      err.code = "AUTH";
      throw err;
    }
    if (!res.ok) {
      const txt = await res.text();
      const err = new Error(`${res.status}: ${txt}`);
      err.code = "SERVER";
      throw err;
    }
    return res.json();
  }

  function normalizeState(data, appPkg) {
    const base = DEFAULT_STATE();
    const dlg = data.dialog || {};
    const lst = data.list || {};
    const prm = data.promo_message || {};
    return {
      enabled: data.enabled !== false,
      app_package: appPkg || data.app_package || "",
      use_global: appPkg ? data.use_global === true : false,
      dialog: {
        ...base.dialog,
        ...dlg,
        active_hours: { ...base.dialog.active_hours, ...(dlg.active_hours || {}) },
        date_window: { ...base.dialog.date_window, ...(dlg.date_window || {}) },
      },
      list: { ...base.list, ...lst },
      promo_message: {
        ...base.promo_message,
        ...prm,
        active_hours: { ...base.promo_message.active_hours, ...(prm.active_hours || {}) },
      },
      games: Array.isArray(data.games)
        ? data.games.map((g) => ({ show_in_dialog: true, show_in_list: true, enabled: true, ...g }))
        : [],
    };
  }

  function updateProfileUi() {
    const ctrl = $("custom-profile-controls");
    const scopeBadge = $("publish-scope-badge");
    const urlLink = $("public-json-link");
    const isPerApp = !!currentAppPkg;

    if (ctrl) ctrl.classList.toggle("hidden", !isPerApp);
    if (scopeBadge) {
      scopeBadge.textContent = isPerApp
        ? ($("use-custom-profile")?.checked ? `پروفایل اختصاصی: ${currentAppPkg}` : `ارث‌بری از سراسری: ${currentAppPkg}`)
        : "JSON عمومی سراسری";
      scopeBadge.className = isPerApp && $("use-custom-profile")?.checked ? "badge prod" : "badge info";
    }
    if (urlLink) {
      const targetFile = isPerApp && $("use-custom-profile")?.checked
        ? `more_games/${currentAppPkg}.json`
        : "more_games.json";
      const fullUrl = `https://lumex-studio-games.github.io/${targetFile}`;
      urlLink.href = targetFile;
      urlLink.textContent = fullUrl;
    }
  }

  function updateCharCounters() {
    document.querySelectorAll("[data-count-for]").forEach((el) => {
      const target = $(el.getAttribute("data-count-for"));
      if (target) el.textContent = `${target.value.length} ch`;
    });
  }

  function updateDirtyState() {
    const badge = $("dirty-badge");
    if (!badge || !initialSnapshot) return;
    const isDirty = JSON.stringify(state) !== initialSnapshot;
    badge.className = isDirty ? "badge warn" : "badge success";
    badge.textContent = isDirty ? "تغییرات ذخیره نشده" : "هماهنگ با سرور";
  }

  function validateForm() {
    const issues = [];
    const promo = state.promo_message;

    const imgUrl = ($("promo-image").value || "").trim();
    const imgValid = !imgUrl || imgUrl.startsWith("https://");
    $("promo-image").classList.toggle("is-invalid", !imgValid);
    if (!imgValid) issues.push("لینک تصویر بنر کمپین باید با https:// شروع شود.");

    if (promo.enabled) {
      const missingTitleBody = !promo.title && !promo.body;
      $("promo-title").classList.toggle("is-invalid", missingTitleBody);
      $("promo-body").classList.toggle("is-invalid", missingTitleBody);
      if (missingTitleBody) issues.push("برای کمپین فعال، حداقل عنوان یا متن پیام را وارد کنید.");

      const missingTarget = !promo.package && !promo.url;
      $("promo-target").classList.toggle("is-invalid", missingTarget);
      if (missingTarget) issues.push("پکیج‌نام یا لینک مقصد کمپین الزامی است.");

      const idInvalid = !($("promo-id").value || "").trim();
      $("promo-id").classList.toggle("is-invalid", idInvalid);
      if (idInvalid) issues.push("شناسه کمپین نباید خالی باشد.");
    } else {
      $("promo-title").classList.remove("is-invalid");
      $("promo-body").classList.remove("is-invalid");
      $("promo-target").classList.remove("is-invalid");
      $("promo-id").classList.remove("is-invalid");
    }

    const promoBadge = $("promo-status-badge");
    if (promoBadge) {
      if (!promo.enabled) {
        promoBadge.className = "badge neutral";
        promoBadge.textContent = "کمپین غیرفعال";
      } else if (issues.length) {
        promoBadge.className = "badge warn";
        promoBadge.textContent = "نیازمند بررسی";
      } else {
        promoBadge.className = "badge prod";
        promoBadge.textContent = "کمپین فعال";
      }
    }

    const msgEl = $("promo-validation-msg");
    if (msgEl) msgEl.textContent = issues.join(" • ");

    const thumb = $("promo-banner-thumb");
    const fallback = $("promo-banner-fallback");
    if (thumb && fallback) {
      if (imgUrl && imgUrl.startsWith("https://")) {
        thumb.src = imgUrl;
        thumb.classList.remove("hidden");
        fallback.classList.add("hidden");
      } else {
        thumb.classList.add("hidden");
        fallback.classList.remove("hidden");
      }
    }

    state.games.forEach((g, idx) => {
      if (g.icon_url && !g.icon_url.startsWith("https://")) {
        issues.push(`بازی #${idx + 1}: لینک آیکن باید با https:// شروع شود.`);
      }
      if (g.enabled !== false && (!g.package || !g.title)) {
        issues.push(`بازی #${idx + 1}: عنوان و پکیج‌نام برای بازی فعال الزامی است.`);
      }
    });

    return issues;
  }

  async function loadProfile(appPkg, overridePass = null) {
    currentAppPkg = appPkg || "";
    const qs = currentAppPkg ? `?app=${encodeURIComponent(currentAppPkg)}` : "";
    const data = await workerFetch(`/api/more-games${qs}`, {}, overridePass);
    state = normalizeState(data, currentAppPkg);
    collapsedMap = {};
    state.games.forEach((_, idx) => { collapsedMap[idx] = idx > 0; });

    if (currentAppPkg) {
      previewOwnPkg = currentAppPkg;
    } else {
      previewOwnPkg = "";
    }
    syncFormFromState();
    initialSnapshot = JSON.stringify(state);
    renderGames();
    renderPreview();
    updateProfileUi();
    setStatus(
      currentAppPkg
        ? `پروفایل ${currentAppPkg} بارگذاری شد.`
        : "اطلاعات سراسری بارگذاری شد؛ آمادهٔ ویرایش و انتشار است.",
      "status-ok",
    );
  }

  async function unlockAndLoad(overridePass = null) {
    const pass = overridePass !== null ? overridePass : getPass();
    if (!pass) {
      showGate();
      return;
    }
    try {
      $("login-btn").disabled = true;
      $("login-btn").innerHTML = '<span class="spinner"></span><span>در حال بررسی...</span>';
      const initialApp = new URLSearchParams(window.location.search).get("app") || "";
      if ($("app-profile-select") && initialApp) {
        $("app-profile-select").value = initialApp;
      }
      await loadProfile(initialApp, pass);
      if (overridePass !== null) localStorage.setItem(PASS_KEY, overridePass);
      showApp();
    } catch (e) {
      if (e.code === "AUTH") {
        localStorage.removeItem(PASS_KEY);
        showGate(e.message);
      } else {
        showGate(e.message || "خطا در ورود");
      }
    } finally {
      $("login-btn").disabled = false;
      $("login-btn").textContent = "ورود به ویرایشگر";
    }
  }

  function syncFormFromState() {
    if ($("use-custom-profile")) {
      $("use-custom-profile").checked = !state.use_global;
    }
    $("global-enabled").checked = state.enabled !== false;
    $("dialog-enabled").checked = !!state.dialog.enabled;
    $("dialog-mode").value = state.dialog.mode || "multi_list";
    $("dialog-every").value = state.dialog.every_n_sessions || 3;
    $("dialog-min-session").value = state.dialog.min_session || 2;
    $("dialog-cooldown-hours").value = state.dialog.cooldown_hours ?? 12;
    $("dialog-trigger-mode").value = state.dialog.trigger_mode || "on_menu_idle";
    $("dialog-hours-enabled").checked = !!state.dialog.active_hours?.enabled;
    $("dialog-hour-start").value = state.dialog.active_hours?.start ?? 9;
    $("dialog-hour-end").value = state.dialog.active_hours?.end ?? 23;
    $("dialog-date-start").value = state.dialog.date_window?.start || "";
    $("dialog-date-end").value = state.dialog.date_window?.end || "";
    $("dialog-title").value = state.dialog.title || "Try our other games";
    $("dialog-subtitle").value = state.dialog.subtitle || "";
    $("dialog-cta").value = state.dialog.cta_text || "See all games →";
    $("dialog-max").value = state.dialog.max_games || 3;

    $("list-title").value = state.list?.title || "More Games";
    $("list-subtitle").value = state.list?.subtitle || "";
    $("list-layout").value = state.list?.layout || "vertical_cards";

    const p = state.promo_message || {};
    $("promo-enabled").checked = !!p.enabled;
    $("promo-id").value = p.id || "";
    $("promo-title").value = p.title || "";
    $("promo-body").value = p.body || "";
    $("promo-cta").value = p.cta_text || "Play Now";
    $("promo-target").value = p.package || p.url || "";
    $("promo-image").value = p.image_url || "";
    $("promo-every").value = p.every_n_sessions || 2;
    $("promo-max").value = p.max_shows ?? 3;
    $("promo-trigger-mode").value = p.trigger_mode || "on_menu_idle";
    $("promo-cooldown-hours").value = p.cooldown_hours ?? 6;
    $("promo-hours-enabled").checked = !!p.active_hours?.enabled;
    $("promo-hour-start").value = p.active_hours?.start ?? 10;
    $("promo-hour-end").value = p.active_hours?.end ?? 23;
    updateCharCounters();
  }

  function clampHour(val, fallback) {
    const n = parseInt(val, 10);
    if (Number.isNaN(n)) return fallback;
    return Math.min(23, Math.max(0, n));
  }

  function readStateFromForm() {
    state.enabled = $("global-enabled").checked;
    state.app_package = currentAppPkg;
    state.use_global = currentAppPkg ? !$("use-custom-profile").checked : false;
    state.dialog = {
      enabled: $("dialog-enabled").checked,
      mode: $("dialog-mode").value || "multi_list",
      every_n_sessions: Math.max(1, parseInt($("dialog-every").value, 10) || 3),
      min_session: Math.max(1, parseInt($("dialog-min-session").value, 10) || 2),
      cooldown_hours: Math.max(0, parseInt($("dialog-cooldown-hours").value, 10) || 0),
      trigger_mode: $("dialog-trigger-mode").value || "on_menu_idle",
      active_hours: {
        enabled: $("dialog-hours-enabled").checked,
        start: clampHour($("dialog-hour-start").value, 9),
        end: clampHour($("dialog-hour-end").value, 23),
      },
      date_window: {
        start: $("dialog-date-start").value.trim(),
        end: $("dialog-date-end").value.trim(),
      },
      title: $("dialog-title").value.trim() || "Try our other games",
      subtitle: $("dialog-subtitle").value.trim(),
      cta_text: $("dialog-cta").value.trim() || "See all games →",
      max_games: Math.min(6, Math.max(1, parseInt($("dialog-max").value, 10) || 3)),
    };
    state.list = {
      title: $("list-title").value.trim() || "More Games",
      subtitle: $("list-subtitle").value.trim(),
      layout: $("list-layout").value || "vertical_cards",
    };
    const t = parsePackageOrUrl($("promo-target").value);
    state.promo_message = {
      enabled: $("promo-enabled").checked,
      id: $("promo-id").value.trim() || "promo_" + Date.now(),
      title: $("promo-title").value.trim(),
      body: $("promo-body").value.trim(),
      image_url: $("promo-image").value.trim(),
      cta_text: $("promo-cta").value.trim() || "Play Now",
      package: t.pkg,
      url: t.url,
      every_n_sessions: Math.max(1, parseInt($("promo-every").value, 10) || 2),
      max_shows: Math.max(0, parseInt($("promo-max").value, 10) || 0),
      trigger_mode: $("promo-trigger-mode").value || "on_menu_idle",
      cooldown_hours: Math.max(0, parseInt($("promo-cooldown-hours").value, 10) || 0),
      active_hours: {
        enabled: $("promo-hours-enabled").checked,
        start: clampHour($("promo-hour-start").value, 10),
        end: clampHour($("promo-hour-end").value, 23),
      },
    };
  }

  function refreshPreviewOwnPkgOptions() {
    const sel = $("preview-own-pkg");
    if (!sel) return;
    const prev = previewOwnPkg;
    sel.innerHTML = '<option value="">All games (no exclusion)</option>';
    const seen = new Set();
    state.games.forEach((g) => {
      if (!g.package || seen.has(g.package)) return;
      seen.add(g.package);
      const opt = document.createElement("option");
      opt.value = g.package;
      opt.textContent = `${g.title || g.package} (${g.package})`;
      sel.appendChild(opt);
    });
    if (currentAppPkg && !seen.has(currentAppPkg)) {
      const opt = document.createElement("option");
      opt.value = currentAppPkg;
      opt.textContent = `${currentAppPkg} (current profile)`;
      sel.appendChild(opt);
    }
    sel.value = prev;
  }

  function renderGames() {
    const root = $("games-container");
    root.innerHTML = "";
    refreshPreviewOwnPkgOptions();

    if (!state.games.length) {
      root.innerHTML = `
        <div class="empty-state">
          ${UI.icon("gamepad-2", "icon-lg")}
          <h3>هیچ بازی‌ای در لیست وجود ندارد</h3>
          <p class="muted">برای شروع، دکمه «افزودن بازی» را بزنید.</p>
        </div>
      `;
      return;
    }

    state.games.forEach((g, idx) => {
      const box = document.createElement("div");
      const isCollapsed = !!collapsedMap[idx];
      const isDisabled = g.enabled === false;
      box.className = "game-item" + (isCollapsed ? " is-collapsed" : "") + (isDisabled ? " is-disabled" : "");
      box.draggable = true;
      box.dataset.idx = String(idx);

      const iconContent = g.icon_url && g.icon_url.startsWith("https://")
        ? `<img src="${escapeHtml(g.icon_url)}" alt="" />`
        : escapeHtml((g.title || "?").slice(0, 1).toUpperCase());

      const safeColor = /^#[0-9a-fA-F]{6}$/.test(g.color || "") ? g.color : "#6C4CE0";
      const visibilityChips = [
        `<span class="badge ${g.enabled !== false ? "prod" : "neutral"}">${g.enabled !== false ? "فعال" : "غیرفعال"}</span>`,
        g.show_in_dialog !== false ? `<span class="badge info">دیالوگ</span>` : "",
        g.show_in_list !== false ? `<span class="badge neutral">لیست</span>` : "",
      ].filter(Boolean).join("");

      box.innerHTML = `
        <div class="game-head">
          <span class="drag-handle" title="کشیدن برای تغییر ترتیب" aria-label="جابجایی با کشیدن">${UI.icon("grip-vertical", "icon-sm")}</span>
          <span class="game-order-pill">#${idx + 1}</span>
          <div class="game-icon-preview" style="background:${escapeHtml(safeColor)}">${iconContent}</div>
          <div class="game-head-info">
            <div class="game-head-title">
              <span>${escapeHtml(g.title || "بازی جدید")}</span>
              ${g.badge ? `<span class="badge warn ltr-inline">${escapeHtml(g.badge)}</span>` : ""}
            </div>
            <div class="game-head-sub">
              ${visibilityChips}
              ${g.package ? `<span class="ltr-inline" style="font-family:var(--font-mono);">${escapeHtml(g.package)}</span>` : ""}
            </div>
          </div>

          <div class="row-actions">
            <button class="btn sm ghost" type="button" data-act="top" title="انتقال به اول" aria-label="اولین نمایش">${UI.icon("chevrons-up", "icon-sm")}</button>
            <button class="btn sm ghost" type="button" data-act="up" title="انتقال به بالا" aria-label="بالا">${UI.icon("arrow-up", "icon-sm")}</button>
            <button class="btn sm ghost" type="button" data-act="down" title="انتقال به پایین" aria-label="پایین">${UI.icon("arrow-down", "icon-sm")}</button>
            <button class="btn sm ghost" type="button" data-collapse-toggle title="باز یا بسته کردن جزئیات" aria-expanded="${!isCollapsed}">
              ${UI.icon("chevron-down", "icon-sm")}
            </button>
            <button class="btn sm danger" type="button" data-act="del" title="حذف بازی" aria-label="حذف بازی">${UI.icon("trash", "icon-sm")}</button>
          </div>
        </div>

        <div class="game-body">
          <div class="game-visibility-bar">
            <label class="switch-control">
              <input type="checkbox" id="game-enabled-${idx}" name="game-enabled-${idx}" data-k="enabled" ${g.enabled !== false ? "checked" : ""} />
              <span class="switch-track"></span>
              <span>فعال در کل</span>
            </label>
            <label class="switch-control">
              <input type="checkbox" id="game-dlg-${idx}" name="game-dlg-${idx}" data-k="show_in_dialog" ${g.show_in_dialog !== false ? "checked" : ""} />
              <span class="switch-track"></span>
              <span>نمایش در دیالوگ</span>
            </label>
            <label class="switch-control">
              <input type="checkbox" id="game-list-${idx}" name="game-list-${idx}" data-k="show_in_list" ${g.show_in_list !== false ? "checked" : ""} />
              <span class="switch-track"></span>
              <span>نمایش در لیست کامل</span>
            </label>
          </div>

          <div class="form-grid">
            <label class="field">
              <span class="field-label"><span>عنوان بازی</span></span>
              <input type="text" id="game-title-${idx}" name="game-title-${idx}" data-k="title" dir="ltr" value="${escapeHtml(g.title || "")}" />
            </label>
            <label class="field">
              <span class="field-label"><span>پکیج‌نام یا لینک گوگل‌پلی</span></span>
              <input type="text" id="game-pkg-${idx}" name="game-pkg-${idx}" dir="ltr" data-k="package" value="${escapeHtml(g.package || "")}" />
            </label>
            <label class="field">
              <span class="field-label"><span>توضیح کوتاه (Tagline)</span></span>
              <input type="text" id="game-tag-${idx}" name="game-tag-${idx}" data-k="tagline" dir="ltr" value="${escapeHtml(g.tagline || "")}" />
            </label>
            <label class="field">
              <span class="field-label"><span>لینک عکس آیکن (https://)</span></span>
              <input type="url" id="game-icon-${idx}" name="game-icon-${idx}" dir="ltr" data-k="icon_url" value="${escapeHtml(g.icon_url || "")}" />
            </label>
            <label class="field">
              <span class="field-label"><span>برچسب (Badge مثلاً NEW)</span></span>
              <input type="text" id="game-badge-${idx}" name="game-badge-${idx}" data-k="badge" dir="ltr" maxlength="8" value="${escapeHtml(g.badge || "")}" />
            </label>
            <label class="field">
              <span class="field-label"><span>رنگ پس‌زمینه آیکن (در نبود تصویر)</span></span>
              <div class="color-picker-wrap">
                <input type="color" id="game-color-${idx}" name="game-color-${idx}" data-k="color" value="${safeColor}" />
                <code class="ltr-inline" data-color-hex>${escapeHtml(safeColor.toUpperCase())}</code>
              </div>
            </label>
          </div>
        </div>
      `;

      box.querySelector("[data-collapse-toggle]").addEventListener("click", () => {
        collapsedMap[idx] = !collapsedMap[idx];
        box.classList.toggle("is-collapsed", collapsedMap[idx]);
      });

      box.querySelectorAll("input").forEach((inp) => {
        inp.addEventListener("input", () => {
          const k = inp.dataset.k;
          if (k === "enabled" || k === "show_in_dialog" || k === "show_in_list") {
            g[k] = inp.checked;
            renderGames();
          } else if (k === "package") {
            g.package = parsePackageOrUrl(inp.value).pkg || inp.value.trim();
          } else if (k === "color") {
            g[k] = inp.value;
            const hexEl = box.querySelector("[data-color-hex]");
            if (hexEl) hexEl.textContent = inp.value.toUpperCase();
            const iconPrev = box.querySelector(".game-icon-preview");
            if (iconPrev) iconPrev.style.background = inp.value;
          } else {
            g[k] = inp.value;
            if (k === "title") {
              const titleEl = box.querySelector(".game-head-title span");
              if (titleEl) titleEl.textContent = inp.value || "بازی جدید";
            }
          }
          renderPreview();
        });
      });

      box.querySelector('[data-act="top"]').addEventListener("click", () => {
        if (idx > 0) {
          const [item] = state.games.splice(idx, 1);
          state.games.unshift(item);
          collapsedMap[0] = false;
          renderGames();
          renderPreview();
        }
      });
      box.querySelector('[data-act="up"]').addEventListener("click", () => {
        if (idx > 0) {
          [state.games[idx - 1], state.games[idx]] = [state.games[idx], state.games[idx - 1]];
          renderGames();
          renderPreview();
        }
      });
      box.querySelector('[data-act="down"]').addEventListener("click", () => {
        if (idx < state.games.length - 1) {
          [state.games[idx + 1], state.games[idx]] = [state.games[idx], state.games[idx + 1]];
          renderGames();
          renderPreview();
        }
      });
      box.querySelector('[data-act="del"]').addEventListener("click", async () => {
        const ok = await UI.confirmDialog({
          title: "حذف بازی از لیست",
          message: `آیا از حذف «${g.title || "این بازی"}» مطمئن هستید؟ تا پیش از انتشار نهایی می‌توانید صفحه را رفرش کنید.`,
          confirmText: "حذف بازی",
          danger: true,
        });
        if (!ok) return;
        state.games.splice(idx, 1);
        renderGames();
        renderPreview();
      });

      box.addEventListener("dragstart", (e) => {
        dragSourceIdx = idx;
        box.classList.add("is-dragging");
        if (e.dataTransfer) e.dataTransfer.effectAllowed = "move";
      });
      box.addEventListener("dragend", () => {
        dragSourceIdx = null;
        document.querySelectorAll(".game-item").forEach((el) => el.classList.remove("is-dragging", "is-drop-target"));
      });
      box.addEventListener("dragover", (e) => {
        e.preventDefault();
        if (dragSourceIdx !== null && dragSourceIdx !== idx) box.classList.add("is-drop-target");
      });
      box.addEventListener("dragleave", () => box.classList.remove("is-drop-target"));
      box.addEventListener("drop", (e) => {
        e.preventDefault();
        box.classList.remove("is-drop-target");
        if (dragSourceIdx === null || dragSourceIdx === idx) return;
        const [moved] = state.games.splice(dragSourceIdx, 1);
        state.games.splice(idx, 0, moved);
        dragSourceIdx = null;
        renderGames();
        renderPreview();
      });

      root.appendChild(box);
    });
  }

  function miniRowHtml(g) {
    return `
      <div class="mini-row">
        <div class="game-icon-preview" style="width:44px;height:44px;border-radius:12px;background:${escapeHtml(g.color || "#6C4CE0")}">
          ${g.icon_url && g.icon_url.startsWith("https://") ? `<img src="${escapeHtml(g.icon_url)}" alt="" />` : escapeHtml((g.title || "?").slice(0, 1).toUpperCase())}
        </div>
        <div style="min-width:0;flex:1;">
          <div style="font-weight:800;font-size:12px;display:flex;align-items:center;gap:5px;flex-wrap:wrap;color:#fff;">
            <span>${escapeHtml(g.title)}</span>
            ${g.badge ? `<span style="font-size:9px;background:#ffd45c;color:#1f1200;font-weight:900;padding:1px 6px;border-radius:99px;">${escapeHtml(g.badge)}</span>` : ""}
          </div>
          <div style="font-size:10.5px;color:#c0b8df;margin-top:2px;">${escapeHtml(g.tagline || "")}</div>
        </div>
        <div class="mini-get">GET</div>
      </div>
    `;
  }

  function renderPreview() {
    readStateFromForm();
    updateCharCounters();
    validateForm();
    updateDirtyState();
    updateProfileUi();

    const jsonText = JSON.stringify(state, null, 2);
    $("json-preview").textContent = jsonText;
    const metaBadge = $("json-meta-badge");
    if (metaBadge) metaBadge.textContent = `${new Blob([jsonText]).size} bytes • ${state.games.length} games`;

    const schedBadge = $("preview-schedule-badge");
    if (schedBadge) {
      const ah = state.dialog.active_hours;
      schedBadge.textContent = ah?.enabled ? `ساعت ${ah.start}:00–${ah.end}:59` : "همه ساعات";
    }

    const globalOn = state.enabled !== false;
    const p = state.promo_message;
    const promoEl = $("preview-promo");
    const showPromo =
      globalOn &&
      p.enabled &&
      (p.title || p.body) &&
      (!previewOwnPkg || p.package !== previewOwnPkg) &&
      (previewMode === "all" || previewMode === "promo");

    if (showPromo) {
      promoEl.style.display = "block";
      promoEl.innerHTML = `
        <div class="promo-media-wrap">
          ${p.image_url && p.image_url.startsWith("https://")
            ? `<img class="phone-banner" src="${escapeHtml(p.image_url)}" alt="" />`
            : `<div style="height:56px;"></div>`}
          <span class="promo-featured-tag">★ FEATURED</span>
        </div>
        <div class="promo-inner">
          <div class="promo-title-txt">${escapeHtml(p.title)}</div>
          <div class="promo-body-txt">${escapeHtml(p.body)}</div>
          <div class="cta-pill">${escapeHtml(p.cta_text)} →</div>
          <div class="promo-freq-note">Every ${p.every_n_sessions} starts • Max ${p.max_shows === 0 ? "∞" : p.max_shows + "x"} • ${escapeHtml(p.trigger_mode)}</div>
        </div>
      `;
    } else {
      promoEl.style.display = "none";
    }

    const maxDlg = state.dialog.mode === "single_featured" ? 1 : state.dialog.max_games;
    const dGames = state.games
      .filter((g) => g.enabled !== false && g.show_in_dialog !== false && (!previewOwnPkg || g.package !== previewOwnPkg))
      .slice(0, maxDlg);
    const dlgEl = $("preview-dialog");
    const showDialog =
      globalOn &&
      state.dialog.enabled &&
      dGames.length > 0 &&
      (previewMode === "all" || previewMode === "dialog");

    if (showDialog) {
      dlgEl.style.display = "block";
      const hrs = state.dialog.active_hours?.enabled ? ` • ${state.dialog.active_hours.start}h-${state.dialog.active_hours.end}h` : "";
      dlgEl.innerHTML = `
        <div style="font-size:9.5px;color:#ffd45c;font-weight:900;letter-spacing:0.06em;">★ ${escapeHtml(state.dialog.trigger_mode.toUpperCase())} • EVERY ${state.dialog.every_n_sessions} STARTS${hrs}</div>
        <div style="font-size:17px;font-weight:900;margin-top:3px;color:#fff;">${escapeHtml(state.dialog.title)}</div>
        ${state.dialog.subtitle ? `<div style="font-size:11.5px;color:#c0b8df;margin-bottom:10px;">${escapeHtml(state.dialog.subtitle)}</div>` : `<div style="height:8px;"></div>`}
        ${dGames.map(miniRowHtml).join("")}
        <div style="text-align:center;color:#ffd45c;font-weight:800;font-size:12px;margin-top:8px;padding:8px;background:rgba(255,255,255,0.06);border-radius:99px;">${escapeHtml(state.dialog.cta_text)}</div>
      `;
    } else {
      dlgEl.style.display = "none";
    }

    const listWrap = $("preview-list-wrap");
    const showList = globalOn && (previewMode === "all" || previewMode === "list");
    if (listWrap) listWrap.style.display = showList ? "block" : "none";

    const lGames = state.games.filter((g) => g.enabled !== false && g.show_in_list !== false && (!previewOwnPkg || g.package !== previewOwnPkg));
    $("preview-list-head").innerHTML = `
      <div style="font-size:9.5px;color:#ffd45c;font-weight:900;letter-spacing:0.06em;">★ LUMEX STUDIO • ${escapeHtml((state.list.layout || "vertical_cards").toUpperCase())}</div>
      <div style="font-size:15px;font-weight:900;color:#fff;">${escapeHtml(state.list.title)} (${lGames.length})</div>
      ${state.list.subtitle ? `<div style="font-size:11px;color:#c0b8df;">${escapeHtml(state.list.subtitle)}</div>` : ""}
    `;

    const pg = $("preview-games");
    pg.className = state.list.layout === "grid_2col"
      ? "preview-games-grid"
      : state.list.layout === "compact_list"
        ? "preview-games-compact"
        : "";
    pg.innerHTML = lGames.length
      ? lGames.map(miniRowHtml).join("")
      : `<div style="padding:18px;text-align:center;font-size:12px;color:#c0b8df;background:rgba(255,255,255,0.04);border-radius:14px;">${globalOn ? "No eligible games for list view" : "More Games globally disabled"}</div>`;
  }

  async function publishChanges() {
    if (publishBusy) return;
    readStateFromForm();
    const issues = validateForm();
    if (issues.length) {
      const proceed = await UI.confirmDialog({
        title: "هشدار اعتبارسنجی پیش از انتشار",
        message: "موارد زیر شناسایی شد:\n• " + issues.join("\n• ") + "\n\nآیا باز هم مایل به انتشار هستید؟",
        confirmText: "انتشار با وجود هشدار",
        danger: true,
      });
      if (!proceed) return;
    }

    publishBusy = true;
    const btn = $("btn-publish");
    btn.disabled = true;
    btn.classList.add("is-loading");
    setStatus("در حال ذخیره و انتشار در سایت و Firebase Remote Config...");
    showToast("در حال ذخیره و همگام‌سازی...", "info");

    try {
      const qs = currentAppPkg ? `?app=${encodeURIComponent(currentAppPkg)}` : "";
      await workerFetch(`/api/more-games${qs}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(state),
      });
      initialSnapshot = JSON.stringify(state);
      updateDirtyState();
      const okMsg = currentAppPkg
        ? `تنظیمات اختصاصی ${currentAppPkg} منتشر و به Firebase ارسال شد!`
        : "پیکربندی سراسری با موفقیت منتشر و با Firebase Remote Config همگام شد!";
      setStatus(okMsg, "status-ok");
      showToast(okMsg, "success");
    } catch (e) {
      setStatus("خطا در انتشار: " + e.message, "status-err");
      showToast("خطا در انتشار: " + e.message, "error");
    } finally {
      publishBusy = false;
      btn.disabled = false;
      btn.classList.remove("is-loading");
    }
  }

  $("toggle-pass").addEventListener("click", () => {
    const show = $("gate-pass").type === "password";
    $("gate-pass").type = show ? "text" : "password";
    $("toggle-pass").setAttribute("aria-pressed", show ? "true" : "false");
    $("toggle-pass").innerHTML = UI ? UI.icon(show ? "eye-off" : "eye") : (show ? "🙈" : "👁");
  });

  $("login-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const v = $("gate-pass").value.trim();
    if (!v) {
      showGate("لطفاً رمز عبور را وارد کنید.");
      return;
    }
    $("gate-pass").value = "";
    unlockAndLoad(v);
  });

  $("logout-btn").addEventListener("click", () => {
    localStorage.removeItem(PASS_KEY);
    showGate();
  });

  $("app-profile-select")?.addEventListener("change", async (e) => {
    const nextApp = e.target.value;
    try {
      await loadProfile(nextApp);
    } catch (err) {
      showToast("خطا در بارگذاری پروفایل: " + err.message, "error");
    }
  });

  $("use-custom-profile")?.addEventListener("change", () => {
    renderPreview();
  });

  $("btn-copy-from-global")?.addEventListener("click", async () => {
    try {
      const globalData = await workerFetch("/api/more-games");
      state = normalizeState({ ...globalData, use_global: false, app_package: currentAppPkg }, currentAppPkg);
      state.use_global = false;
      syncFormFromState();
      renderGames();
      renderPreview();
      showToast("تنظیمات از پروفایل سراسری کپی شد.", "success");
    } catch (err) {
      showToast("خطا در دریافت تنظیمات سراسری: " + err.message, "error");
    }
  });

  document.querySelectorAll("#section-dialog input, #section-dialog select, #section-promo input, #section-promo select, #section-promo textarea").forEach((el) => {
    el.addEventListener("input", renderPreview);
    el.addEventListener("change", renderPreview);
  });

  $("btn-add-game").addEventListener("click", () => {
    state.games.push({
      package: "", title: "New Game", tagline: "", icon_url: "", color: "#6C4CE0", badge: "NEW",
      enabled: true, show_in_dialog: true, show_in_list: true,
    });
    collapsedMap[state.games.length - 1] = false;
    renderGames();
    renderPreview();
  });

  $("btn-toggle-all-games").addEventListener("click", () => {
    const anyExpanded = state.games.some((_, idx) => !collapsedMap[idx]);
    state.games.forEach((_, idx) => { collapsedMap[idx] = anyExpanded; });
    renderGames();
  });

  $("btn-new-campaign").addEventListener("click", () => {
    $("promo-id").value = "promo_" + new Date().toISOString().slice(0, 10).replace(/-/g, "") + "_" + Math.floor(Math.random() * 900 + 100);
    renderPreview();
    showToast("شناسه کمپین جدید ساخته شد.", "success");
  });

  $("btn-copy-json").addEventListener("click", async () => {
    readStateFromForm();
    await UI.copyText(JSON.stringify(state), "JSON فشرده");
    setStatus("JSON فشرده برای Firebase Remote Config کپی شد.", "status-ok");
  });

  $("btn-copy-public-url").addEventListener("click", () => {
    UI.copyText($("public-json-link").textContent, "آدرس JSON");
  });

  $("btn-publish").addEventListener("click", publishChanges);
  if ($("mobile-publish-proxy")) $("mobile-publish-proxy").addEventListener("click", publishChanges);

  document.querySelectorAll("[data-preview-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      previewMode = btn.getAttribute("data-preview-mode");
      document.querySelectorAll("[data-preview-mode]").forEach((b) => {
        const on = b === btn;
        b.classList.toggle("active", on);
        b.setAttribute("aria-selected", on ? "true" : "false");
      });
      renderPreview();
    });
  });

  $("preview-own-pkg").addEventListener("change", (e) => {
    previewOwnPkg = e.target.value;
    renderPreview();
  });

  document.querySelectorAll("[data-mobile-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.getAttribute("data-mobile-view");
      $("editor-workspace").setAttribute("data-mobile-tab", mode);
      document.querySelectorAll("[data-mobile-view]").forEach((b) => {
        const on = b === btn;
        b.classList.toggle("active", on);
        b.setAttribute("aria-selected", on ? "true" : "false");
      });
    });
  });

  window.addEventListener("beforeunload", (e) => {
    if (initialSnapshot && JSON.stringify(state) !== initialSnapshot) {
      e.preventDefault();
      e.returnValue = "";
    }
  });

  unlockAndLoad();
})();
