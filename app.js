(function () {
  const C = window.OPS_CONFIG;
  document.title = C.TITLE;
  document.documentElement.style.setProperty("--accent", C.ACCENT);
  document.getElementById("org-title").textContent = C.TITLE;
  document.getElementById("org-subtitle").textContent = C.SUBTITLE;
  document.getElementById("new-bug-link").href =
    `https://github.com/${C.ORG}/${C.OPS_REPO}/issues/new?template=tester_bug_report.yml`;

  const patInput = document.getElementById("pat-input");
  const saveBtn = document.getElementById("save-pat-btn");
  const logoutBtn = document.getElementById("logout-btn");
  const authNotice = document.getElementById("auth-notice");
  const feedback = document.getElementById("action-feedback");

  const useWorker = Boolean(C.WORKER_URL && C.WORKER_URL.startsWith("https://"));
  const secretStorageKey = useWorker ? "lumex_ops_password" : C.STORAGE_KEY;

  if (useWorker) {
    patInput.placeholder = "پسورد ورود به پنل";
    saveBtn.textContent = "ورود";
    authNotice.innerHTML = "برای مشاهدهٔ اطلاعات و اجرای دستورات، <strong>پسورد ورود</strong> را در بالا وارد کنید.";
  }

  function getSecret() { return localStorage.getItem(secretStorageKey) || ""; }

  async function workerApi(path, opts = {}) {
    const res = await fetch(`${C.WORKER_URL.replace(/\/$/, "")}${path}`, {
      ...opts,
      headers: {
        "X-Dashboard-Password": getSecret(),
        ...(opts.headers || {}),
      },
    });
    if (res.status === 401) throw new Error("پسورد اشتباه است.");
    if (!res.ok) throw new Error(`Worker API ${res.status}`);
    return res.json();
  }

  async function ghApi(path, opts = {}) {
    const token = getSecret();
    const res = await fetch(`https://api.github.com${path}`, {
      ...opts,
      headers: {
        "Authorization": `Bearer ${token}`,
        "Accept": "application/vnd.github+json",
        ...(opts.headers || {}),
      },
    });
    if (!res.ok) throw new Error(`GitHub API ${res.status}`);
    if (res.status === 204) return null;
    return res.json();
  }

  function renderApps(apps) {
    const tbody = document.getElementById("apps-tbody");
    const sel = document.getElementById("action-app");
    tbody.innerHTML = "";
    sel.innerHTML = "";
    apps.forEach((a) => {
      const tr = document.createElement("tr");
      const pushed = a.github && a.github.pushed_at ? new Date(a.github.pushed_at).toLocaleDateString("fa-IR") : "—";
      const repoUrl = (a.github && a.github.url) || `https://github.com/${C.ORG}/${a.repo}`;
      tr.innerHTML = `
        <td><a href="${repoUrl}" target="_blank" style="color:#93c5fd">${a.name}</a></td>
        <td><code>${a.package || "—"}</code></td>
        <td>${a.play_status || "—"}</td>
        <td><code>${a.firebase_project_id || "—"}</code></td>
        <td><code>${a.admob_app_id || "—"}</code></td>
        <td>${pushed}</td>
      `;
      tbody.appendChild(tr);

      const opt = document.createElement("option");
      opt.value = JSON.stringify({ package: a.package, firebase: a.firebase_project_id, name: a.name });
      opt.textContent = a.name;
      sel.appendChild(opt);
    });
  }

  function renderBugs(issues) {
    const box = document.getElementById("bugs-list");
    if (!issues || !issues.length) {
      box.innerHTML = `<p class="muted">هیچ باگ بازی ثبت نشده است.</p>`;
      return;
    }
    box.innerHTML = "";
    issues.forEach((it) => {
      const div = document.createElement("div");
      div.className = "bug-item";
      const imgs = (it.images || []).map((u) => `<a href="${u}" target="_blank"><img src="${u}" alt="screenshot"/></a>`).join(" ");
      div.innerHTML = `
        <div><strong>#${it.number}</strong> <a href="${it.url}" target="_blank" style="color:#93c5fd">${it.title}</a></div>
        <div class="muted">توسط ${it.author} | ${new Date(it.created_at).toLocaleString("fa-IR")}</div>
        <div>${imgs}</div>
      `;
      box.appendChild(div);
    });
  }

  async function loadDashboard() {
    if (!getSecret()) {
      authNotice.classList.remove("hidden");
      logoutBtn.classList.add("hidden");
      renderApps(C.FALLBACK_APPS || []);
      return;
    }
    authNotice.classList.add("hidden");
    logoutBtn.classList.remove("hidden");
    try {
      const decoded = useWorker
        ? await workerApi("/api/status")
        : await ghApi(`/repos/${C.ORG}/${C.OPS_REPO}/contents/data/status.json`)
            .then((file) => JSON.parse(decodeURIComponent(escape(atob(file.content.replace(/\n/g, ""))))));
      document.getElementById("stat-apps").textContent = decoded.apps.length;
      document.getElementById("stat-bugs").textContent = decoded.open_bug_reports.length;
      const ig = decoded.integrations;
      document.getElementById("stat-integrations").textContent =
        `${ig.google_play_configured ? "✓" : "○"} Play | ${ig.firebase_configured ? "✓" : "○"} FB | ${ig.admob_configured ? "✓" : "○"} AdMob`;
      document.getElementById("stat-updated").textContent = new Date(decoded.updated_at).toLocaleString("fa-IR");
      renderApps(decoded.apps);
      renderBugs(decoded.open_bug_reports);
    } catch (e) {
      feedback.textContent = useWorker
        ? `خطا: ${e.message}`
        : "خطا در خواندن status.json از ریپوی خصوصی (ابتدا همگام‌سازی را اجرا کنید یا دسترسی PAT را بررسی کنید).";
      renderApps(C.FALLBACK_APPS || []);
    }
  }

  async function dispatchWorkflow(workflowFile, inputs = {}) {
    if (!getSecret()) { alert(useWorker ? "ابتدا پسورد ورود را وارد کنید." : "ابتدا GitHub PAT را وارد کنید."); return; }
    feedback.textContent = `در حال اجرای ${workflowFile}...`;
    try {
      if (useWorker) {
        await workerApi("/api/dispatch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ workflow: workflowFile, inputs }),
        });
      } else {
        await ghApi(`/repos/${C.ORG}/${C.OPS_REPO}/actions/workflows/${workflowFile}/dispatches`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ref: "main", inputs }),
        });
      }
      feedback.textContent = `دستور ${workflowFile} با موفقیت به GitHub Actions ارسال شد.`;
    } catch (e) {
      feedback.textContent = `خطا در اجرای ${workflowFile}: ${e.message}`;
    }
  }

  saveBtn.onclick = () => {
    const v = patInput.value.trim();
    if (!v) return;
    localStorage.setItem(secretStorageKey, v);
    patInput.value = "";
    loadDashboard();
  };
  logoutBtn.onclick = () => {
    localStorage.removeItem(secretStorageKey);
    loadDashboard();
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

  loadDashboard();
})();