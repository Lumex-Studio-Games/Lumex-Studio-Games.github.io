(() => {
  const CFG = window.OPS_CONFIG || { WORKER_URL: "" };
  const PASS_KEY = CFG.STORAGE_KEY || "lumex_ops_password";
  const WORKER = (CFG.WORKER_URL || "").replace(/\/$/, "");

  let state = {
    enabled: true,
    dialog: { enabled: true, every_n_sessions: 3 },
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
    },
    games: [],
  };

  const $ = (id) => document.getElementById(id);
  let toastTimer = null;

  function showToast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), 4000);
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
    const res = await fetch(`${WORKER}${path}`, {
      ...opts,
      headers: {
        "X-Dashboard-Password": pass,
        ...(opts.headers || {}),
      },
    });
    if (res.status === 401) throw new Error("رمز عبور اشتباه است.");
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`${res.status}: ${txt}`);
    }
    return res.json();
  }

  async function unlockAndLoad(overridePass = null) {
    const pass = overridePass !== null ? overridePass : getPass();
    if (!pass) {
      showGate();
      return;
    }
    try {
      $("login-btn").disabled = true;
      $("login-btn").textContent = "در حال بررسی...";
      const data = await workerFetch("/api/more-games", {}, pass);
      if (overridePass !== null) localStorage.setItem(PASS_KEY, overridePass);
      state = {
        enabled: data.enabled !== false,
        dialog: { enabled: !!data.dialog?.enabled, every_n_sessions: Number(data.dialog?.every_n_sessions) || 3 },
        promo_message: { ...state.promo_message, ...(data.promo_message || {}) },
        games: Array.isArray(data.games) ? data.games : [],
      };
      showApp();
      syncFormFromState();
      renderGames();
      renderPreview();
      setStatus("اطلاعات بارگذاری شد؛ آمادهٔ ویرایش و انتشار است.", "status-ok");
    } catch (e) {
      localStorage.removeItem(PASS_KEY);
      showGate(e.message || "خطا در ورود");
    } finally {
      $("login-btn").disabled = false;
      $("login-btn").textContent = "ورود به ویرایشگر";
    }
  }

  function syncFormFromState() {
    $("global-enabled").checked = state.enabled !== false;
    $("dialog-enabled").checked = !!state.dialog.enabled;
    $("dialog-every").value = state.dialog.every_n_sessions || 3;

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
  }

  function readStateFromForm() {
    state.enabled = $("global-enabled").checked;
    state.dialog = {
      enabled: $("dialog-enabled").checked,
      every_n_sessions: Math.max(1, parseInt($("dialog-every").value, 10) || 3),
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
    };
  }

  function renderGames() {
    const root = $("games-container");
    root.innerHTML = "";
    state.games.forEach((g, idx) => {
      const box = document.createElement("div");
      box.className = "game-item";
      const iconContent = g.icon_url && g.icon_url.startsWith("https://")
        ? `<img src="${escapeHtml(g.icon_url)}" alt="" />`
        : escapeHtml((g.title || "?").slice(0, 1).toUpperCase());

      box.innerHTML = `
        <div class="game-head">
          <div class="game-icon-preview" style="background:${escapeHtml(g.color || "#6C4CE0")}">${iconContent}</div>
          <strong>${escapeHtml(g.title || "بازی جدید")}</strong>
          <div class="row-actions">
            <label class="switch-row" style="font-size:12px;"><input type="checkbox" data-k="enabled" ${g.enabled !== false ? "checked" : ""} /> فعال</label>
            <button class="btn ghost" type="button" data-act="up" title="بالا">↑</button>
            <button class="btn ghost" type="button" data-act="down" title="پایین">↓</button>
            <button class="btn ghost danger" type="button" data-act="del" title="حذف">✕</button>
          </div>
        </div>
        <div class="form-grid">
          <label class="field">عنوان بازی<input type="text" data-k="title" value="${escapeHtml(g.title || "")}" /></label>
          <label class="field">پکیج‌نام یا لینک گوگل‌پلی<input type="text" dir="ltr" data-k="package" value="${escapeHtml(g.package || "")}" /></label>
          <label class="field">توضیح کوتاه (Tagline)<input type="text" data-k="tagline" value="${escapeHtml(g.tagline || "")}" /></label>
          <label class="field">لینک عکس آیکن (https://)<input type="url" dir="ltr" data-k="icon_url" value="${escapeHtml(g.icon_url || "")}" /></label>
          <label class="field">برچسب (Badge مثلاً NEW)<input type="text" data-k="badge" maxlength="8" value="${escapeHtml(g.badge || "")}" /></label>
          <label class="field">رنگ پس‌زمینه<input type="color" data-k="color" value="${/^#[0-9a-fA-F]{6}$/.test(g.color || "") ? g.color : "#6C4CE0"}" style="height:40px;padding:3px;" /></label>
        </div>
      `;

      box.querySelectorAll("input").forEach((inp) => {
        inp.addEventListener("input", () => {
          const k = inp.dataset.k;
          if (k === "enabled") g.enabled = inp.checked;
          else if (k === "package") g.package = parsePackageOrUrl(inp.value).pkg || inp.value.trim();
          else g[k] = inp.value;
          renderPreview();
        });
      });
      box.querySelector('[data-act="up"]').addEventListener("click", () => {
        if (idx > 0) { [state.games[idx - 1], state.games[idx]] = [state.games[idx], state.games[idx - 1]]; renderGames(); renderPreview(); }
      });
      box.querySelector('[data-act="down"]').addEventListener("click", () => {
        if (idx < state.games.length - 1) { [state.games[idx + 1], state.games[idx]] = [state.games[idx], state.games[idx + 1]]; renderGames(); renderPreview(); }
      });
      box.querySelector('[data-act="del"]').addEventListener("click", () => {
        state.games.splice(idx, 1); renderGames(); renderPreview();
      });
      root.appendChild(box);
    });
  }

  function renderPreview() {
    readStateFromForm();
    $("json-preview").textContent = JSON.stringify(state, null, 2);

    const p = state.promo_message;
    const promoEl = $("preview-promo");
    if (p.enabled && (p.title || p.body)) {
      promoEl.style.display = "block";
      promoEl.innerHTML = `
        <div style="position:relative;">
          ${p.image_url && p.image_url.startsWith("https://") ? `<img class="phone-banner" src="${escapeHtml(p.image_url)}" alt="" />` : `<div style="height:30px;"></div>`}
          <span style="position:absolute;top:8px;left:8px;background:#ffd45c;color:#1f1200;font-size:9px;font-weight:900;padding:3px 8px;border-radius:99px;">★ FEATURED</span>
        </div>
        <div style="font-size:17px;font-weight:900;margin-bottom:4px;">${escapeHtml(p.title)}</div>
        <div style="font-size:12px;color:#c0b8df;margin-bottom:6px;">${escapeHtml(p.body)}</div>
        <div class="cta-pill">${escapeHtml(p.cta_text)} →</div>
        <div style="font-size:10px;color:#c0b8df;margin-top:6px;">هر ${p.every_n_sessions} اجرا | حداکثر ${p.max_shows === 0 ? "نامحدود" : p.max_shows + " بار"}</div>
      `;
    } else {
      promoEl.style.display = "none";
    }

    $("preview-games").innerHTML = state.games.filter((g) => g.enabled !== false).map((g) => `
      <div class="mini-row">
        <div class="game-icon-preview" style="width:42px;height:42px;background:${escapeHtml(g.color || "#6C4CE0")}">
          ${g.icon_url && g.icon_url.startsWith("https://") ? `<img src="${escapeHtml(g.icon_url)}" alt="" />` : escapeHtml((g.title || "?").slice(0, 1).toUpperCase())}
        </div>
        <div style="min-width:0;">
          <div style="font-weight:700;font-size:12.5px;display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
            <span>${escapeHtml(g.title)}</span>
            ${g.badge ? `<span style="font-size:9px;background:#ffd45c;color:#1f1200;font-weight:900;padding:1px 6px;border-radius:99px;">${escapeHtml(g.badge)}</span>` : ""}
          </div>
          <div style="font-size:10px;color:#c0b8df;">${escapeHtml(g.tagline || "")}</div>
        </div>
        <div class="mini-get">GET</div>
      </div>
    `).join("");
  }

  async function publishChanges() {
    readStateFromForm();
    setStatus("در حال ذخیره و انتشار در بازی‌ها...");
    showToast("در حال انتشار تغییرات...");
    try {
      await workerFetch("/api/more-games", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(state),
      });
      const okMsg = "با موفقیت ذخیره و منتشر شد! ظرف ~۱ دقیقه در همه بازی‌ها فعال می‌شود.";
      setStatus(okMsg, "status-ok");
      showToast(okMsg);
    } catch (e) {
      setStatus("خطا در انتشار: " + e.message, "status-err");
      showToast("خطا در انتشار: " + e.message);
    }
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  $("toggle-pass").addEventListener("click", () => {
    $("gate-pass").type = $("gate-pass").type === "password" ? "text" : "password";
  });
  $("login-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const v = $("gate-pass").value.trim();
    if (!v) return;
    $("gate-pass").value = "";
    unlockAndLoad(v);
  });
  $("logout-btn").addEventListener("click", () => {
    localStorage.removeItem(PASS_KEY);
    showGate();
  });
  document.querySelectorAll("input, textarea, select").forEach((el) => el.addEventListener("input", renderPreview));
  $("btn-add-game").addEventListener("click", () => {
    state.games.push({ package: "", title: "New Game", tagline: "", icon_url: "", color: "#6C4CE0", badge: "NEW", enabled: true });
    renderGames();
    renderPreview();
  });
  $("btn-new-campaign").addEventListener("click", () => {
    $("promo-id").value = "promo_" + new Date().toISOString().slice(0, 10).replace(/-/g, "") + "_" + Math.floor(Math.random() * 900 + 100);
    renderPreview();
  });
  $("btn-copy-json").addEventListener("click", async () => {
    readStateFromForm();
    await navigator.clipboard.writeText(JSON.stringify(state));
    setStatus("JSON فشرده برای Firebase Remote Config کپی شد.", "status-ok");
    showToast("JSON کپی شد.");
  });
  $("btn-publish").addEventListener("click", publishChanges);
  unlockAndLoad();
})();
