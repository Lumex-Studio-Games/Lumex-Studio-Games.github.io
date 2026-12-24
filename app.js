(function () {
  const C = window.OPS_CONFIG;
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
  const toastEl = document.getElementById("toast");

  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add("hidden"), 4000);
  }

  function getPassword() { return localStorage.getItem(PASS_KEY) || ""; }

  async function workerApi(path, opts = {}, overridePass = null) {
    const pass = overridePass !== null ? overridePass : getPassword();
    const res = await fetch(`${WORKER}${path}`, {
      ...opts,
      headers: {
        "X-Dashboard-Password": pass,
        ...(opts.headers || {}),
      },
    });
    if (res.status === 401) throw new Error("رمز عبور اشتباه است.");
    if (!res.ok) throw new Error(`خطای سرور (${res.status})`);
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

  function renderApps(apps) {
    const cards = document.getElementById("apps-cards");
    const tbody = document.getElementById("apps-tbody");
    const sel = document.getElementById("action-app");
    cards.innerHTML = "";
    tbody.innerHTML = "";
    sel.innerHTML = "";

    let totalUsers = 0;

    apps.forEach((a) => {
      const owner = a.owner || C.ORG;
      const repoUrl = (a.github && a.github.url) || `https://github.com/${owner}/${a.repo}`;
      const pushed = a.github && a.github.pushed_at ? new Date(a.github.pushed_at).toLocaleDateString("fa-IR") : "—";
      const lp = a.live_play || {};
      const lf = a.live_firebase || {};
      const la = a.live_admob || {};
      const snap = a.stats_snapshot || {};

      const isProd = (lp.active_track === "production") || /production/i.test(a.play_status || "");
      const statusBadge = isProd
        ? `<span class="badge prod">● Production</span>`
        : `<span class="badge alpha">● ${esc(a.play_status || lp.active_track || "Closed testing")}</span>`;

      const releaseText = lp.latest_release || (lp.tracks && Object.values(lp.tracks)[0]?.name) || "—";
      const users7d = lp.distinct_users_7d ?? snap.mau ?? snap.acquisitions_28d ?? "—";
      if (typeof lp.distinct_users_7d === "number") totalUsers += lp.distinct_users_7d;
      else if (typeof snap.mau === "number") totalUsers += snap.mau;

      const crashText = typeof lp.crash_rate_7d_pct === "number" ? `${lp.crash_rate_7d_pct}%` : "—";
      const rcText = lf.remote_config_params ? `v${lf.remote_config_version || "?"} (${lf.remote_config_params})` : (a.firebase_project_id ? "متصل" : "—");
      const admobMetric = la.impressions_7d ? `${la.impressions_7d} imp` : (a.admob_app_id ? "متصل" : "ندارد");

      const card = document.createElement("div");
      card.className = "app-card";
      card.innerHTML = `
        <div class="app-top">
          <img class="app-icon" src="${esc(appIcon(a))}" alt="${esc(a.name)}" />
          <div style="min-width:0;flex:1;">
            <h3 class="app-title"><a href="${esc(repoUrl)}" target="_blank" rel="noopener">${esc(a.name)}</a></h3>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;align-items:center;">
              ${statusBadge}
              <span class="badge neutral" dir="ltr">${esc(releaseText)}</span>
            </div>
          </div>
        </div>
        <div><code>${esc(a.package || "—")}</code></div>
        <div class="metrics-row">
          <div class="metric-box"><span>کاربران / آمار</span><strong>${esc(users7d)}</strong></div>
          <div class="metric-box"><span>نرخ کرش ۷ روزه</span><strong>${esc(crashText)}</strong></div>
          <div class="metric-box"><span>Remote Config</span><strong>${esc(rcText)}</strong></div>
        </div>
        <div class="app-footer">
          <span>AdMob: ${esc(admobMetric)}</span>
          <span>آخرین پوش: ${esc(pushed)}</span>
        </div>
      `;
      cards.appendChild(card);

      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><a href="${esc(repoUrl)}" target="_blank" style="color:#c4b5fd;text-decoration:none;font-weight:600;">${esc(a.name)}</a></td>
        <td><code>${esc(a.package || "—")}</code></td>
        <td>${statusBadge}</td>
        <td dir="ltr">${esc(releaseText)}</td>
        <td><code>${esc(a.firebase_project_id || "—")}</code></td>
        <td><code>${esc(a.admob_app_id || "—")}</code></td>
        <td>${esc(pushed)}</td>
      `;
      tbody.appendChild(tr);

      const opt = document.createElement("option");
      opt.value = JSON.stringify({ package: a.package, firebase: a.firebase_project_id, name: a.name });
      opt.textContent = a.name;
      sel.appendChild(opt);
    });

    document.getElementById("stat-users").textContent = totalUsers > 0 ? totalUsers.toLocaleString("fa-IR") : "فعال";
  }

  function renderBugs(issues) {
    const box = document.getElementById("bugs-list");
    if (!issues || !issues.length) {
      box.innerHTML = `<p class="muted">هیچ خطای بازی ثبت نشده است.</p>`;
      return;
    }
    box.innerHTML = "";
    issues.forEach((it) => {
      const div = document.createElement("div");
      div.className = "bug-item";
      const imgs = (it.images || []).map((u) => `<a href="${esc(u)}" target="_blank"><img src="${esc(u)}" alt="screenshot"/></a>`).join(" ");
      div.innerHTML = `
        <div><strong>#${esc(it.number)}</strong> <a href="${esc(it.url)}" target="_blank" style="color:#c4b5fd">${esc(it.title)}</a></div>
        <div class="muted">توسط ${esc(it.author)} | ${new Date(it.created_at).toLocaleString("fa-IR")}</div>
        <div>${imgs}</div>
      `;
      box.appendChild(div);
    });
  }

  async function unlockAndLoad(overridePass = null) {
    const pass = overridePass !== null ? overridePass : getPassword();
    if (!pass) {
      showGate();
      return;
    }
    try {
      loginBtn.disabled = true;
      loginBtn.textContent = "در حال بررسی...";
      const decoded = await workerApi("/api/status", {}, pass);
      if (overridePass !== null) localStorage.setItem(PASS_KEY, overridePass);
      showApp();

      const apps = decoded.apps || [];
      const bugs = decoded.open_bug_reports || [];
      document.getElementById("stat-apps").textContent = apps.length;
      document.getElementById("stat-bugs").textContent = `${bugs.length} باگ باز`;
      const ig = decoded.integrations || {};
      document.getElementById("stat-integrations").textContent =
        `${ig.google_play_configured ? "✓" : "○"} Play  •  ${ig.firebase_configured ? "✓" : "○"} FB  •  ${ig.admob_configured ? "✓" : "○"} AdMob`;
      document.getElementById("stat-updated").textContent =
        "بروزرسانی: " + new Date(decoded.updated_at).toLocaleString("fa-IR");

      renderApps(apps);
      renderBugs(bugs);
    } catch (e) {
      localStorage.removeItem(PASS_KEY);
      showGate(e.message || "خطا در ورود");
    } finally {
      loginBtn.disabled = false;
      loginBtn.textContent = "ورود به پنل";
    }
  }

  async function dispatchWorkflow(workflowFile, inputs = {}) {
    feedback.textContent = `در حال ارسال دستور ${workflowFile}...`;
    showToast(`در حال اجرای ${workflowFile}...`);
    try {
      await workerApi("/api/dispatch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workflow: workflowFile, inputs }),
      });
      const okMsg = `دستور ${workflowFile} با موفقیت به GitHub Actions ارسال شد.`;
      feedback.textContent = okMsg;
      showToast(okMsg);
    } catch (e) {
      feedback.textContent = `خطا در اجرای ${workflowFile}: ${e.message}`;
      showToast(`خطا: ${e.message}`);
    }
  }

  togglePass.onclick = () => {
    gatePass.type = gatePass.type === "password" ? "text" : "password";
  };

  loginForm.onsubmit = (e) => {
    e.preventDefault();
    const val = gatePass.value.trim();
    if (!val) return;
    gatePass.value = "";
    unlockAndLoad(val);
  };

  logoutBtn.onclick = () => {
    localStorage.removeItem(PASS_KEY);
    showGate();
  };

  refreshBtn.onclick = () => {
    showToast("در حال دریافت آخرین آمار...");
    unlockAndLoad();
  };

  document.getElementById("btn-sync").onclick = () => dispatchWorkflow("sync-dashboard-data.yml");
  document.getElementById("btn-play-vitals").onclick = () => {
    const app = JSON.parse(document.getElementById("action-app").value || "{}");
    dispatchWorkflow("play-operations.yml", { action: "check_vitals_and_installs", package_name: app.package || "", dry_run: "true" });
  };
  document.getElementById("btn-fb-rc").onclick = () => {
    const app = JSON.parse(document.getElementById("action-app").value || "{}");
    dispatchWorkflow("firebase-operations.yml", { action: "fetch_remote_config", firebase_project_id: app.firebase || "" });
  };
  document.getElementById("btn-admob").onclick = () => dispatchWorkflow("admob-report.yml", { days: "7" });

  unlockAndLoad();
})();
