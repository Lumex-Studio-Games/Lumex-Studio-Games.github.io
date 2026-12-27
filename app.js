(function () {
  const C = window.OPS_CONFIG;
  const UI = window.LumexUI;
  const WORKER = (C.WORKER_URL || "").replace(/\/$/, "");
  const PASS_KEY = C.STORAGE_KEY || "lumex_ops_password";

  document.title = C.TITLE;
  document.getElementById("gate-title").textContent = C.TITLE;
  document.getElementById("org-title").textContent = C.TITLE;
  document.getElementById("org-subtitle").textContent = C.SUBTITLE;
  document.getElementById("new-bug-link").href =
    `https://github.com/${C.ORG}/${C.OPS_REPO}/issues/new?template=tester_bug_report.yml`;

  const authGate = document.getElementById("auth-gate");
  const appShell = document.getElementById("app-shell");
  const loginForm = document.getElementById("login-form");
  const gatePass = document.getElementById("gate-pass");
  const gateError = document.getElementById("gate-error");
  const loginBtn = document.getElementById("login-btn");
  const togglePass = document.getElementById("toggle-pass");
  const logoutBtn = document.getElementById("logout-btn");
  const refreshBtn = document.getElementById("btn-refresh");
  const feedback = document.getElementById("action-feedback");
  const opsBadge = document.getElementById("ops-state-badge");
  const connDot = document.getElementById("conn-dot");
  const connText = document.getElementById("conn-text");

  let allApps = [];
  let activeFilter = "all";
  let viewMode = "grid";
  let dispatchBusy = false;
  let runsTimer = null;

  function showToast(msg, type = "info") {
    if (UI && UI.showToast) {
      UI.showToast(msg, type);
      return;
    }
    const toastEl = document.getElementById("toast");
    toastEl.textContent = msg;
    toastEl.classList.remove("hidden");
  }

  function getPassword() { return localStorage.getItem(PASS_KEY) || ""; }

  function setConnState(state, label) {
    if (!connDot || !connText) return;
    connDot.className = "conn-dot" + (state === "offline" ? " offline" : state === "syncing" ? " syncing" : "");
    connText.textContent = label;
  }

  async function workerApi(path, opts = {}, overridePass = null) {
    const pass = overridePass !== null ? overridePass : getPassword();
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
      const err = new Error("امکان برقراری ارتباط با سرور وجود ندارد. اتصال اینترنت یا Cloudflare Worker را بررسی کنید.");
      err.code = "NETWORK";
      throw err;
    }
    if (res.status === 401) {
      const err = new Error(overridePass === null ? "نشست منقضی شده یا رمز عبور معتبر نیست. دوباره وارد شوید." : "رمز عبور واردشده اشتباه است.");
      err.code = "AUTH";
      throw err;
    }
    if (!res.ok) {
      const err = new Error(`خطای سرور (${res.status})`);
      err.code = "SERVER";
      err.status = res.status;
      throw err;
    }
    return res.json();
  }

  function showGate(errMsg = "") {
    appShell.classList.add("hidden");
    authGate.classList.remove("hidden");
    gateError.textContent = errMsg;
    if (errMsg) {
      loginForm.classList.remove("shake");
      void loginForm.offsetWidth;
      loginForm.classList.add("shake");
    }
  }

  function showApp() {
    authGate.classList.add("hidden");
    appShell.classList.remove("hidden");
    gateError.textContent = "";
  }

  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function appIcon(app) {
    return app.icon || (C.ICONS && C.ICONS[app.package]) || "assets/icons/fancy-hole.png";
  }

  function isAppProd(app) {
    const lp = app.live_play || {};
    return (lp.active_track === "production") || /production/i.test(app.play_status || "");
  }

  function isUtilityApp(app) {
    return app.package === "com.lumex.applock" || /applock/i.test(app.name || "");
  }

  function formatPublicInstalls(app) {
    const pp = app.public_play || {};
    if (pp.listed && pp.installs) {
      const ratingPart = pp.rating ? ` • ★ ${pp.rating}` : "";
      return { text: `${pp.installs}${ratingPart}`, listed: true, badgeClass: "prod" };
    }
    if (isAppProd(app)) {
      return { text: "در حال همگام‌سازی", listed: false, badgeClass: "neutral" };
    }
    return { text: "تست بسته (منتشرنشده)", listed: false, badgeClass: "neutral" };
  }

  function renderSkeletons() {
    const cards = document.getElementById("apps-cards");
    const tbody = document.getElementById("apps-tbody");
    cards.innerHTML = Array.from({ length: 3 }).map(() =>
      `<div class="app-card"><div class="skeleton" style="height:52px;"></div><div class="skeleton" style="height:28px;"></div><div class="skeleton" style="height:64px;"></div></div>`
    ).join("");
    tbody.innerHTML = Array.from({ length: 4 }).map(() =>
      `<tr><td colspan="8"><div class="skeleton" style="height:22px;"></div></td></tr>`
    ).join("");
  }

  function updateFilterCounts(apps) {
    const counts = {
      all: apps.length,
      games: apps.filter((a) => !isUtilityApp(a)).length,
      utilities: apps.filter((a) => isUtilityApp(a)).length,
      production: apps.filter((a) => isAppProd(a)).length,
      testing: apps.filter((a) => !isAppProd(a)).length,
    };
    Object.keys(counts).forEach((key) => {
      const el = document.querySelector(`[data-count="${key}"]`);
      if (el) el.textContent = `(${counts[key]})`;
    });
  }

  function filterApps(apps) {
    if (activeFilter === "games") return apps.filter((a) => !isUtilityApp(a));
    if (activeFilter === "utilities") return apps.filter((a) => isUtilityApp(a));
    if (activeFilter === "production") return apps.filter((a) => isAppProd(a));
    if (activeFilter === "testing") return apps.filter((a) => !isAppProd(a));
    return apps;
  }

  function openBuildModal(preselectPkg = "") {
    const modal = document.getElementById("build-modal");
    const sel = document.getElementById("build-app-select");
    if (!modal || !sel) return;
    if (preselectPkg) sel.value = preselectPkg;
    const isUnity = sel.value === "com.zenithpuzzle.glimmer.mosaic";
    const note = document.getElementById("build-unity-note");
    if (note) note.classList.toggle("hidden", !isUnity);
    modal.classList.remove("hidden");
  }

  function closeBuildModal() {
    const modal = document.getElementById("build-modal");
    if (modal) modal.classList.add("hidden");
  }

  function renderPortfolioCards(apps) {
    const cards = document.getElementById("apps-cards");
    cards.classList.toggle("is-list", viewMode === "list");
    cards.innerHTML = "";

    const filtered = filterApps(apps);
    if (!filtered.length) {
      cards.innerHTML = `
        <div class="empty-state">
          ${UI.icon("gamepad-2", "icon-lg")}
          <h3>اپلیکیشنی با این فیلتر یافت نشد</h3>
          <p class="muted">برای مشاهده همه محصولات استودیو فیلتر «همه» را انتخاب کنید.</p>
        </div>
      `;
      return;
    }

    filtered.forEach((a) => {
      const owner = a.owner || C.ORG;
      const repoUrl = (a.github && a.github.url) || `https://github.com/${owner}/${a.repo}`;
      const pushed = a.github && a.github.pushed_at ? new Date(a.github.pushed_at).toLocaleDateString("fa-IR") : "—";
      const lp = a.live_play || {};
      const lf = a.live_firebase || {};
      const snap = a.stats_snapshot || {};
      const pub = formatPublicInstalls(a);

      const isProd = isAppProd(a);
      const statusBadge = isProd
        ? `<span class="badge prod">${UI.icon("check-circle", "icon-sm")}<span>Production</span></span>`
        : `<span class="badge alpha">${UI.icon("sparkles", "icon-sm")}<span>${esc(a.play_status || lp.active_track || "Closed testing")}</span></span>`;

      const categoryBadge = isUtilityApp(a)
        ? `<span class="badge neutral">ابزار امنیتی</span>`
        : `<span class="badge neutral">بازی</span>`;

      const releaseText = lp.latest_release || (lp.tracks && Object.values(lp.tracks)[0]?.name) || "—";
      const users7d = lp.distinct_users_7d ?? snap.mau ?? snap.acquisitions_28d ?? "—";
      const crashVal = typeof lp.crash_rate_7d_pct === "number" ? lp.crash_rate_7d_pct : null;
      const crashText = crashVal !== null ? `${crashVal}%` : "—";

      let rcBadge = "—";
      if (lf.remote_config_params) rcBadge = `v${lf.remote_config_version || "?"} (${lf.remote_config_params})`;
      else if (lf.firebase_rc_status && lf.firebase_rc_status >= 400) rcBadge = `خطا (${lf.firebase_rc_status})`;
      else if (a.firebase_project_id) rcBadge = "متصل";

      const optInUrl = a.package ? `https://play.google.com/apps/testing/${a.package}` : "";
      const storeUrl = a.package ? `https://play.google.com/store/apps/details?id=${a.package}` : "";

      const card = document.createElement("article");
      card.className = "app-card";
      card.innerHTML = `
        <div class="app-top">
          <img class="app-icon" src="${esc(appIcon(a))}" alt="${esc(a.name)}" loading="lazy" />
          <div class="app-title-wrap">
            <h3 class="app-title"><a href="${esc(repoUrl)}" target="_blank" rel="noopener">${esc(a.name)}</a></h3>
            <div class="app-badges">
              ${statusBadge}
              ${categoryBadge}
              <span class="badge neutral ltr-inline">${esc(releaseText)}</span>
            </div>
          </div>
        </div>

        <div class="pkg-row">
          <code title="${esc(a.package || "")}">${esc(a.package || "—")}</code>
          ${a.package ? `<button type="button" class="copy-btn" data-copy="${esc(a.package)}" data-copy-label="Package" title="کپی پکیج‌نام" aria-label="کپی پکیج‌نام">${UI.icon("copy", "icon-sm")}</button>` : ""}
        </div>

        <div class="metrics-row">
          <div class="metric-box">
            <span>نصب عمومی Google Play</span>
            <strong class="ltr-inline" style="color:${pub.listed ? "var(--status-success-text)" : "var(--text-muted)"}">${esc(pub.text)}</strong>
          </div>
          <div class="metric-box">
            <span>کاربران / آمار ۷ روزه</span>
            <strong class="ltr-inline">${esc(users7d)}</strong>
          </div>
          <div class="metric-box">
            <span>نرخ کرش ۷ روزه</span>
            <strong class="ltr-inline" style="color:${crashVal && crashVal > 1 ? "var(--status-danger-text)" : "inherit"}">${esc(crashText)}</strong>
          </div>
          <div class="metric-box">
            <span>Remote Config</span>
            <strong class="ltr-inline">${esc(rcBadge)}</strong>
          </div>
        </div>

        <div class="app-footer">
          <div class="app-footer-links">
            <button type="button" class="btn sm secondary" data-build-pkg="${esc(a.package)}">
              ${UI.icon("upload-cloud", "icon-sm")}
              <span>بیلد و آپدیت</span>
            </button>
            <a class="btn sm outline" href="more-games.html?app=${encodeURIComponent(a.package || "")}">
              ${UI.icon("layers", "icon-sm")}
              <span>Remote Config</span>
            </a>
          </div>
          <div class="app-footer-links">
            ${optInUrl ? `<a class="repo-link" href="${esc(pub.listed ? storeUrl : optInUrl)}" target="_blank" rel="noopener"><span>${pub.listed ? "گوگل‌پلی" : "لینک تست"}</span>${UI.icon("external-link", "icon-sm")}</a>` : ""}
            <a class="repo-link" href="${esc(repoUrl)}" target="_blank" rel="noopener">
              <span>${esc(pushed)}</span>
              ${UI.icon("external-link", "icon-sm")}
            </a>
          </div>
        </div>
      `;

      card.querySelectorAll("[data-copy]").forEach((btn) => {
        btn.addEventListener("click", () => UI.copyText(btn.getAttribute("data-copy"), btn.getAttribute("data-copy-label")));
      });
      card.querySelector("[data-build-pkg]")?.addEventListener("click", (e) => {
        openBuildModal(e.currentTarget.getAttribute("data-build-pkg"));
      });
      cards.appendChild(card);
    });
  }

  function renderApps(apps) {
    allApps = apps;
    updateFilterCounts(apps);
    renderPortfolioCards(apps);

    const tbody = document.getElementById("apps-tbody");
    const sel = document.getElementById("action-app");
    const buildSel = document.getElementById("build-app-select");
    tbody.innerHTML = "";
    sel.innerHTML = "";
    if (buildSel) buildSel.innerHTML = "";

    let totalUsers = 0;
    let hasUsersData = false;
    let gameCount = 0;
    let utilCount = 0;
    const publicHighlights = [];

    apps.forEach((a) => {
      if (isUtilityApp(a)) utilCount++;
      else gameCount++;

      const owner = a.owner || C.ORG;
      const repoUrl = (a.github && a.github.url) || `https://github.com/${owner}/${a.repo}`;
      const pushed = a.github && a.github.pushed_at ? new Date(a.github.pushed_at).toLocaleDateString("fa-IR") : "—";
      const lp = a.live_play || {};
      const snap = a.stats_snapshot || {};
      const pub = formatPublicInstalls(a);
      if (pub.listed && a.public_play?.installs) {
        publicHighlights.push(`${a.repo}: ${a.public_play.installs}`);
      }

      const isProd = isAppProd(a);
      const statusBadge = isProd
        ? `<span class="badge prod">${UI.icon("check-circle", "icon-sm")}<span>Production</span></span>`
        : `<span class="badge alpha">${UI.icon("sparkles", "icon-sm")}<span>${esc(a.play_status || lp.active_track || "Closed testing")}</span></span>`;

      const releaseText = lp.latest_release || (lp.tracks && Object.values(lp.tracks)[0]?.name) || "—";
      if (typeof lp.distinct_users_7d === "number") {
        totalUsers += lp.distinct_users_7d;
        hasUsersData = true;
      } else if (typeof snap.mau === "number") {
        totalUsers += snap.mau;
        hasUsersData = true;
      }

      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td class="app-table-col">
          <div class="app-table-identity">
            <div class="app-table-top">
              <img class="app-table-icon" src="${esc(appIcon(a))}" alt="" />
              <span class="app-table-repo">${esc(owner)}/${esc(a.repo || "")}</span>
            </div>
            <a class="app-table-title" href="${esc(repoUrl)}" target="_blank" rel="noopener">${esc(a.name)}</a>
          </div>
        </td>
        <td class="table-cell-ltr">
          <div class="id-copy-wrap">
            <code>${esc(a.package || "—")}</code>
            ${a.package ? `<button type="button" class="copy-btn" data-copy="${esc(a.package)}" data-copy-label="Package" aria-label="کپی پکیج">${UI.icon("copy", "icon-sm")}</button>` : ""}
          </div>
        </td>
        <td>${statusBadge}</td>
        <td>
          <span class="badge ${pub.badgeClass} ltr-inline">${esc(pub.text)}</span>
        </td>
        <td class="table-cell-ltr"><span class="badge neutral">${esc(releaseText)}</span></td>
        <td class="table-cell-ltr">
          <div class="id-copy-wrap">
            <code>${esc(a.firebase_project_id || "—")}</code>
            ${a.firebase_project_id ? `<button type="button" class="copy-btn" data-copy="${esc(a.firebase_project_id)}" data-copy-label="Firebase ID" aria-label="کپی شناسه فایربیس">${UI.icon("copy", "icon-sm")}</button>` : ""}
          </div>
        </td>
        <td class="table-cell-ltr">
          ${a.admob_app_id
            ? `<div class="id-copy-wrap"><code>${esc(a.admob_app_id)}</code><button type="button" class="copy-btn" data-copy="${esc(a.admob_app_id)}" data-copy-label="AdMob ID" aria-label="کپی شناسه AdMob">${UI.icon("copy", "icon-sm")}</button></div>`
            : `<span class="muted">—</span>`}
        </td>
        <td style="white-space:nowrap;">${esc(pushed)}</td>
      `;
      tr.querySelectorAll("[data-copy]").forEach((btn) => {
        btn.addEventListener("click", () => UI.copyText(btn.getAttribute("data-copy"), btn.getAttribute("data-copy-label")));
      });
      tbody.appendChild(tr);

      const opt = document.createElement("option");
      opt.value = JSON.stringify({ package: a.package, firebase: a.firebase_project_id, name: a.name, repo: a.repo, owner: owner });
      opt.textContent = a.name;
      sel.appendChild(opt);

      if (buildSel) {
        const bOpt = document.createElement("option");
        bOpt.value = a.package;
        bOpt.textContent = `${a.name} (${a.repo})`;
        buildSel.appendChild(bOpt);
      }
    });

    document.getElementById("stat-apps-sub").textContent = `${gameCount} بازی • ${utilCount} ابزار`;
    const usersEl = document.getElementById("stat-users");
    const usersSubEl = document.getElementById("stat-users-sub");
    if (publicHighlights.length) {
      usersEl.textContent = publicHighlights[0].split(": ")[1] || "فعال";
      usersSubEl.textContent = `${publicHighlights.join(" • ")} | ۷ روزه: ${totalUsers.toLocaleString("fa-IR")}`;
    } else {
      usersEl.textContent = totalUsers > 0 ? totalUsers.toLocaleString("fa-IR") : (hasUsersData ? "۰" : "فعال");
      usersSubEl.textContent = "Play Vitals + Snapshot";
    }
  }

  function renderIntegrations(ig) {
    const el = document.getElementById("stat-integrations");
    const items = [
      { label: "Play", ok: !!ig.google_play_configured },
      { label: "Firebase", ok: !!ig.firebase_configured },
      { label: "AdMob", ok: !!ig.admob_configured },
    ];
    el.innerHTML = items.map((item) => `
      <span class="int-chip ${item.ok ? "connected" : "disconnected"}">
        ${UI.icon(item.ok ? "check-circle" : "alert-circle", "icon-sm")}
        <span>${item.label}</span>
      </span>
    `).join("");
  }

  function renderBugs(issues) {
    const box = document.getElementById("bugs-list");
    if (!issues || !issues.length) {
      box.innerHTML = `
        <div class="empty-state">
          <span class="icon-box" style="color:var(--status-success);background:var(--status-success-bg);">
            ${UI.icon("check-circle", "icon-lg")}
          </span>
          <h3>No open issues</h3>
          <p class="muted">هیچ گزارش خطای بازی در حال حاضر ثبت نشده است.</p>
        </div>
      `;
      return;
    }
    box.innerHTML = "";
    issues.forEach((it) => {
      const div = document.createElement("article");
      div.className = "bug-item";
      const imgs = (it.images || []).map((u, idx) =>
        `<button type="button" class="bug-thumb-btn" data-lightbox="${esc(u)}" data-caption="#${esc(it.number)} — اسکرین‌شات ${idx + 1}" aria-label="نمایش بزرگ اسکرین‌شات"><img src="${esc(u)}" alt="اسکرین‌شات خطا" loading="lazy" /></button>`
      ).join("");
      div.innerHTML = `
        <div class="bug-head">
          <span class="badge warn ltr-inline">#${esc(it.number)}</span>
          <a href="${esc(it.url)}" target="_blank" rel="noopener" class="repo-link">
            <span>مشاهده در GitHub</span>
            ${UI.icon("external-link", "icon-sm")}
          </a>
        </div>
        <h3 style="font-size:0.95rem;"><a href="${esc(it.url)}" target="_blank" rel="noopener" style="color:var(--text-primary);text-decoration:none;">${esc(it.title)}</a></h3>
        <div class="muted" style="font-size:0.78rem;">تستر: ${esc(it.author || "ناشناس")} • ${new Date(it.created_at).toLocaleString("fa-IR")}</div>
        ${imgs ? `<div class="bug-thumbs">${imgs}</div>` : ""}
      `;
      div.querySelectorAll("[data-lightbox]").forEach((btn) => {
        btn.addEventListener("click", () => UI.openLightbox(btn.getAttribute("data-lightbox"), btn.getAttribute("data-caption")));
      });
      box.appendChild(div);
    });
  }

  async function loadRuns() {
    const list = document.getElementById("runs-list");
    if (!list) return;
    try {
      const res = await workerApi("/api/runs");
      const runs = res.runs || [];
      if (!runs.length) {
        list.innerHTML = `<div class="empty-state"><h3>هیچ اجرای اخیری ثبت نشده است</h3><p class="muted">پس از اجرای بیلد یا اکشن، وضعیت زنده در اینجا نمایش داده می‌شود.</p></div>`;
        return;
      }
      list.innerHTML = runs.slice(0, 10).map((r) => {
        const isRunning = r.status === "queued" || r.status === "in_progress";
        const ok = r.conclusion === "success";
        const badgeClass = isRunning ? "warn" : ok ? "prod" : r.conclusion ? "danger" : "neutral";
        const stateTxt = isRunning ? "در حال اجرا" : ok ? "موفق" : (r.conclusion || r.status || "نامشخص");
        const when = r.created_at ? new Date(r.created_at).toLocaleString("fa-IR") : "—";
        return `
          <div class="run-row">
            <div class="run-meta">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <span class="badge ${badgeClass}">${esc(stateTxt)}</span>
                <strong>${esc(r.name || "Workflow")}</strong>
                <span class="badge neutral ltr-inline">#${esc(r.run_number || r.id)}</span>
              </div>
              <span class="muted" style="font-size:0.78rem;">${esc(when)} • <span class="ltr-inline">${esc(r.event || "")}</span></span>
            </div>
            <div class="run-actions">
              <a class="btn sm outline" href="${esc(r.html_url)}" target="_blank" rel="noopener">
                <span>گزارش گیتهاب</span>
                ${UI.icon("external-link", "icon-sm")}
              </a>
            </div>
          </div>
        `;
      }).join("");

      const anyActive = runs.some((r) => r.status === "queued" || r.status === "in_progress");
      clearTimeout(runsTimer);
      if (anyActive) {
        runsTimer = setTimeout(loadRuns, 12000);
      }
    } catch (e) {
      if (e.status === 404) {
        list.innerHTML = `<div class="ops-feedback-bar">${UI.icon("info", "icon-sm")}<span class="muted">اندپوینت <code>/api/runs</code> روی Cloudflare Worker هنوز مستقر نشده است؛ پس از آپدیت Worker لیست زنده اجراها اینجا نمایش داده می‌شود.</span></div>`;
      } else {
        list.innerHTML = `<div class="ops-feedback-bar">${UI.icon("alert-circle", "icon-sm")}<span class="muted">خطا در دریافت وضعیت اجراها: ${esc(e.message)}</span></div>`;
      }
    }
  }

  async function unlockAndLoad(overridePass = null) {
    const pass = overridePass !== null ? overridePass : getPassword();
    if (!pass) {
      showGate();
      return;
    }
    try {
      loginBtn.disabled = true;
      loginBtn.innerHTML = '<span class="spinner"></span><span>در حال بررسی...</span>';
      setConnState("syncing", "در حال دریافت...");
      if (!authGate.classList.contains("hidden") === false) {
        renderSkeletons();
      }
      const decoded = await workerApi("/api/status", {}, pass);
      if (overridePass !== null) localStorage.setItem(PASS_KEY, overridePass);
      showApp();
      setConnState("online", "متصل");

      const apps = decoded.apps || [];
      const bugs = decoded.open_bug_reports || [];
      document.getElementById("stat-apps").textContent = apps.length.toLocaleString("fa-IR");
      document.getElementById("stat-bugs").textContent = `${bugs.length.toLocaleString("fa-IR")} باگ باز`;
      renderIntegrations(decoded.integrations || {});
      document.getElementById("stat-updated").textContent =
        "آخرین همگام‌سازی: " + new Date(decoded.updated_at).toLocaleString("fa-IR");

      renderApps(apps);
      renderBugs(bugs);
      loadRuns();
    } catch (e) {
      setConnState("offline", "خطای اتصال");
      if (e.code === "AUTH") {
        localStorage.removeItem(PASS_KEY);
        showGate(e.message);
      } else if (overridePass !== null || authGate.classList.contains("hidden") === false) {
        showGate(e.message || "خطا در ارتباط با سرور");
      } else {
        showToast(e.message || "خطا در دریافت آمار", "error");
      }
    } finally {
      loginBtn.disabled = false;
      loginBtn.textContent = "ورود به پنل";
    }
  }

  function setOpsButtonsDisabled(disabled, activeBtn) {
    const btns = ["btn-sync", "btn-open-build-modal", "btn-play-vitals", "btn-fb-rc", "btn-admob"];
    btns.forEach((id) => {
      const b = document.getElementById(id);
      if (!b) return;
      b.disabled = disabled;
      b.classList.toggle("is-loading", disabled && b === activeBtn);
    });
  }

  async function dispatchWorkflow(workflowFile, inputs = {}, triggerBtn = null) {
    if (dispatchBusy) return;
    dispatchBusy = true;
    setOpsButtonsDisabled(true, triggerBtn);
    if (opsBadge) {
      opsBadge.className = "badge warn";
      opsBadge.textContent = "در حال اجرا...";
    }
    feedback.textContent = `در حال ارسال دستور ${workflowFile} به GitHub Actions...`;
    showToast(`در حال اجرای ${workflowFile}...`, "info");
    try {
      await workerApi("/api/dispatch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workflow: workflowFile, inputs }),
      });
      const okMsg = `دستور ${workflowFile} با موفقیت به GitHub Actions ارسال شد.`;
      feedback.textContent = okMsg;
      if (opsBadge) {
        opsBadge.className = "badge success";
        opsBadge.textContent = "ارسال موفق";
      }
      showToast(okMsg, "success");
      setTimeout(loadRuns, 2500);
    } catch (e) {
      feedback.textContent = `خطا در اجرای ${workflowFile}: ${e.message}`;
      if (opsBadge) {
        opsBadge.className = "badge danger";
        opsBadge.textContent = "خطا در اجرا";
      }
      showToast(`خطا: ${e.message}`, "error");
    } finally {
      dispatchBusy = false;
      setOpsButtonsDisabled(false, null);
    }
  }

  togglePass.onclick = () => {
    const show = gatePass.type === "password";
    gatePass.type = show ? "text" : "password";
    togglePass.setAttribute("aria-pressed", show ? "true" : "false");
    togglePass.innerHTML = UI ? UI.icon(show ? "eye-off" : "eye") : (show ? "🙈" : "👁");
  };

  loginForm.onsubmit = (e) => {
    e.preventDefault();
    const val = gatePass.value.trim();
    if (!val) {
      showGate("لطفاً رمز عبور پنل را وارد کنید.");
      return;
    }
    gatePass.value = "";
    unlockAndLoad(val);
  };

  logoutBtn.onclick = () => {
    localStorage.removeItem(PASS_KEY);
    clearTimeout(runsTimer);
    showGate();
  };

  refreshBtn.onclick = () => {
    showToast("در حال دریافت آخرین آمار...", "info");
    unlockAndLoad();
  };

  document.getElementById("btn-refresh-runs")?.addEventListener("click", loadRuns);

  document.querySelectorAll("#portfolio-filters [data-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeFilter = btn.getAttribute("data-filter");
      document.querySelectorAll("#portfolio-filters [data-filter]").forEach((b) => {
        const on = b === btn;
        b.classList.toggle("active", on);
        b.setAttribute("aria-selected", on ? "true" : "false");
      });
      renderPortfolioCards(allApps);
    });
  });

  const gridBtn = document.getElementById("view-grid-btn");
  const listBtn = document.getElementById("view-list-btn");
  if (gridBtn && listBtn) {
    gridBtn.addEventListener("click", () => {
      viewMode = "grid";
      gridBtn.classList.add("active");
      listBtn.classList.remove("active");
      gridBtn.setAttribute("aria-pressed", "true");
      listBtn.setAttribute("aria-pressed", "false");
      renderPortfolioCards(allApps);
    });
    listBtn.addEventListener("click", () => {
      viewMode = "list";
      listBtn.classList.add("active");
      gridBtn.classList.remove("active");
      listBtn.setAttribute("aria-pressed", "true");
      gridBtn.setAttribute("aria-pressed", "false");
      renderPortfolioCards(allApps);
    });
  }

  document.getElementById("btn-open-build-modal")?.addEventListener("click", () => {
    const app = JSON.parse(document.getElementById("action-app").value || "{}");
    openBuildModal(app.package || "");
  });
  document.getElementById("close-build-modal")?.addEventListener("click", closeBuildModal);
  document.getElementById("cancel-build-modal")?.addEventListener("click", closeBuildModal);
  document.getElementById("build-modal")?.addEventListener("click", (e) => {
    if (e.target.id === "build-modal") closeBuildModal();
  });
  document.getElementById("build-app-select")?.addEventListener("change", (e) => {
    const note = document.getElementById("build-unity-note");
    if (note) note.classList.toggle("hidden", e.target.value !== "com.zenithpuzzle.glimmer.mosaic");
  });

  document.getElementById("build-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const pkg = document.getElementById("build-app-select").value;
    const app = allApps.find((a) => a.package === pkg);
    if (!app) return;
    const buildInputs = {
      app_package: app.package,
      app_repo: `${app.owner || C.ORG}/${app.repo}`,
      track: document.getElementById("build-track").value,
      release_status: document.getElementById("build-release-status").value,
      use_production_ads: document.getElementById("build-ads-mode").value,
      bump_version: String(document.getElementById("build-bump-version").checked),
      upload_to_play: String(document.getElementById("build-upload-play").checked),
      release_notes: document.getElementById("build-release-notes").value.trim() || "Bug fixes and improvements.",
    };
    closeBuildModal();
    await dispatchWorkflow("build-and-release.yml", buildInputs, document.getElementById("btn-open-build-modal"));
  });

  document.getElementById("btn-sync").onclick = (e) =>
    dispatchWorkflow("sync-dashboard-data.yml", {}, e.currentTarget);
  document.getElementById("btn-play-vitals").onclick = (e) => {
    const app = JSON.parse(document.getElementById("action-app").value || "{}");
    dispatchWorkflow("play-operations.yml", { action: "check_vitals_and_installs", package_name: app.package || "", dry_run: "true" }, e.currentTarget);
  };
  document.getElementById("btn-fb-rc").onclick = (e) => {
    const app = JSON.parse(document.getElementById("action-app").value || "{}");
    dispatchWorkflow("firebase-operations.yml", { action: "fetch_remote_config", firebase_project_id: app.firebase || "" }, e.currentTarget);
  };
  document.getElementById("btn-admob").onclick = (e) =>
    dispatchWorkflow("admob-report.yml", { days: "7" }, e.currentTarget);

  unlockAndLoad();
})();
