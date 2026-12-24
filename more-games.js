(() => {
  const CFG = window.OPS_CONFIG || { ORG: "Lumex-Studio-Games", STORAGE_KEY: "lumex_ops_pat" };
  const REPO = "Lumex-Studio-Games.github.io";
  const FILE_PATH = "more_games.json";

  let fileSha = null;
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

  function setStatus(msg, cls = "") {
    const el = $("status-msg");
    el.textContent = msg;
    el.className = cls || "muted";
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

  function getPat() {
    return localStorage.getItem(CFG.STORAGE_KEY) || "";
  }

  function initPat() {
    $("pat-input").value = getPat();
    $("save-pat-btn").addEventListener("click", () => {
      const v = $("pat-input").value.trim();
      if (v) {
        localStorage.setItem(CFG.STORAGE_KEY, v);
        setStatus("توکن ذخیره شد. می‌توانید تغییرات را روی گیتهاب منتشر کنید.", "status-ok");
      }
    });
  }

  async function loadCurrent() {
    try {
      const res = await fetch(`${FILE_PATH}?t=${Date.now()}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        state = {
          enabled: data.enabled !== false,
          dialog: { enabled: !!data.dialog?.enabled, every_n_sessions: Number(data.dialog?.every_n_sessions) || 3 },
          promo_message: { ...state.promo_message, ...(data.promo_message || {}) },
          games: Array.isArray(data.games) ? data.games : [],
        };
        setStatus("نسخهٔ فعلی more_games.json بارگذاری شد.", "status-ok");
      } else {
        setStatus("فایل اولیه پیدا نشد؛ می‌توانید از صفر بسازید.");
      }
    } catch (e) {
      setStatus("خطا در خواندن JSON فعلی: " + e.message, "status-err");
    }
    syncFormFromState();
    renderGames();
    renderPreview();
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
        ? `<img src="${g.icon_url}" alt="" />`
        : escapeHtml((g.title || "?").slice(0, 1).toUpperCase());

      box.innerHTML = `
        <div class="game-head">
          <div class="game-icon-preview" style="background:${escapeHtml(g.color || "#6C4CE0")}">${iconContent}</div>
          <strong>${escapeHtml(g.title || "بازی جدید")}</strong>
          <div class="row-actions">
            <label class="switch-row" style="font-size:12px;"><input type="checkbox" data-k="enabled" ${g.enabled !== false ? "checked" : ""} /> فعال</label>
            <button class="btn ghost" data-act="up" title="بالا">↑</button>
            <button class="btn ghost" data-act="down" title="پایین">↓</button>
            <button class="btn ghost" data-act="del" title="حذف">✕</button>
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
    const jsonStr = JSON.stringify(state, null, 2);
    $("json-preview").textContent = jsonStr;

    const p = state.promo_message;
    const promoEl = $("preview-promo");
    if (p.enabled && (p.title || p.body)) {
      promoEl.style.display = "block";
      promoEl.innerHTML = `
        ${p.image_url && p.image_url.startsWith("https://") ? `<img class="phone-banner" src="${escapeHtml(p.image_url)}" alt="" />` : ""}
        <div style="font-size:17px;font-weight:900;margin-bottom:4px;">${escapeHtml(p.title)}</div>
        <div style="font-size:12px;color:#b9b2d6;margin-bottom:6px;">${escapeHtml(p.body)}</div>
        <div class="cta-pill">${escapeHtml(p.cta_text)}</div>
        <div style="font-size:10px;color:#b9b2d6;margin-top:6px;">هر ${p.every_n_sessions} اجرا | حداکثر ${p.max_shows === 0 ? "نامحدود" : p.max_shows + " بار"}</div>
      `;
    } else {
      promoEl.style.display = "none";
    }

    const listEl = $("preview-games");
    listEl.innerHTML = state.games.filter((g) => g.enabled !== false).map((g) => `
      <div class="mini-row">
        <div class="game-icon-preview" style="width:40px;height:40px;background:${escapeHtml(g.color || "#6C4CE0")}">
          ${g.icon_url && g.icon_url.startsWith("https://") ? `<img src="${escapeHtml(g.icon_url)}" alt="" />` : escapeHtml((g.title || "?").slice(0, 1).toUpperCase())}
        </div>
        <div style="min-width:0;">
          <div style="font-weight:700;font-size:13px;">${escapeHtml(g.title)}</div>
          <div style="font-size:10px;color:#b9b2d6;">${escapeHtml(g.tagline || "")}</div>
          ${g.badge ? `<div style="font-size:9px;color:#ffd45c;font-weight:900;">${escapeHtml(g.badge)}</div>` : ""}
        </div>
        <div class="mini-get">GET</div>
      </div>
    `).join("");
  }

  async function publishToGitHub() {
    readStateFromForm();
    const pat = getPat();
    if (!pat) {
      setStatus("ابتدا GitHub PAT را در بالای صفحه وارد و روی «اتصال» بزنید.", "status-err");
      return;
    }
    setStatus("در حال ذخیره و انتشار روی GitHub Pages...");
    const headers = {
      Authorization: `token ${pat}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
    };
    const apiUrl = `https://api.github.com/repos/${CFG.ORG}/${REPO}/contents/${FILE_PATH}`;
    try {
      const getRes = await fetch(apiUrl, { headers });
      if (getRes.ok) fileSha = (await getRes.json()).sha;
      const content = btoa(unescape(encodeURIComponent(JSON.stringify(state, null, 2) + "\n")));
      const putRes = await fetch(apiUrl, {
        method: "PUT",
        headers,
        body: JSON.stringify({
          message: "Update more_games.json via Control Center",
          content,
          sha: fileSha || undefined,
        }),
      });
      if (!putRes.ok) throw new Error(`${putRes.status} ${await putRes.text()}`);
      fileSha = (await putRes.json()).content.sha;
      setStatus("با موفقیت روی گیتهاب ذخیره شد! ظرف ~۱ دقیقه در همه بازی‌ها فعال می‌شود.", "status-ok");
    } catch (e) {
      setStatus("خطا در انتشار: " + e.message, "status-err");
    }
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  initPat();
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
  });
  $("btn-publish").addEventListener("click", publishToGitHub);
  loadCurrent();
})();
