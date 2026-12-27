(() => {
  const C = window.OPS_CONFIG || { WORKER_URL: "" };
  const UI = window.LumexUI;
  const WORKER = (C.WORKER_URL || "").replace(/\/$/, "");
  const PASS_KEY = C.STORAGE_KEY || "lumex_ops_password";

  const TEMPLATES = {
    daily: {
      title: "Your Daily Bonus is Waiting!",
      body: "Come back today to claim your daily coins and keep your winning streak alive.",
    },
    levels: {
      title: "Fresh Levels Just Dropped!",
      body: "New handcrafted puzzles are now unlocked. Jump back in and test your skills!",
    },
    event: {
      title: "Weekend Challenge Is Live",
      body: "Complete special levels this weekend for bonus stars and leaderboard points.",
    },
    update: {
      title: "Performance & Stability Update",
      body: "Update to the latest version for smoother gameplay and bug fixes.",
    },
    security: {
      title: "Privacy Checkup Recommended",
      body: "Review newly installed apps in AppLock to keep your personal data protected.",
    },
  };

  // Words that indicate prohibited ad-spam / deceptive promo notifications
  const BANNED_PROMO_PATTERNS = [
    /\bbuy\s+now\b/i,
    /\bfree\s+money\b/i,
    /\bwin\s+cash\b/i,
    /\bclick\s+here\b/i,
    /\bdownload\s+our\s+other\b/i,
    /\binstall\s+now\b/i,
    /\bvirus\s+detected\b/i,
    /\badvertisement\b/i,
    /تبلیغ/,
    /نصب\s+کن/,
    /کلیک\s+کن/,
    /جایزه\s+نقدی/,
  ];

  let appsList = [];
  let sendBusy = false;
  const $ = (id) => document.getElementById(id);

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

  async function workerApi(path, opts = {}, overridePass = null) {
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
      const err = new Error("اتصال با سرور برقرار نشد.");
      err.code = "NETWORK";
      throw err;
    }
    if (res.status === 401) {
      const err = new Error("رمز عبور معتبر نیست یا نشست منقضی شده است.");
      err.code = "AUTH";
      throw err;
    }
    if (!res.ok) {
      throw new Error(`خطای سرور (${res.status})`);
    }
    return res.json();
  }

  function populateApps(apps) {
    appsList = apps;
    const sel = $("notif-app");
    sel.innerHTML = "";
    apps.forEach((a) => {
      const opt = document.createElement("option");
      opt.value = a.package;
      opt.textContent = `${a.name} (${a.firebase_project_id || "—"})`;
      sel.appendChild(opt);
    });
    updatePreviewAndPolicy();
  }

  function checkPolicyCompliance() {
    const title = ($("notif-title").value || "").trim();
    const body = ($("notif-body").value || "").trim();
    const combined = `${title} ${body}`;
    const hits = BANNED_PROMO_PATTERNS.filter((rx) => rx.test(combined));
    const imgUrl = ($("notif-image").value || "").trim();
    const imgBad = imgUrl && !imgUrl.startsWith("https://");

    const warnEl = $("notif-policy-warning");
    const badgeEl = $("notif-policy-badge");
    const warnings = [];
    if (hits.length) {
      warnings.push("متن شامل عبارات شبه‌تبلیغاتی یا اسپم است که ممکن است خلاف قوانین Google Play باشد.");
    }
    if (imgBad) {
      warnings.push("آدرس تصویر باید با https:// شروع شود.");
    }
    warnEl.textContent = warnings.join(" • ");
    if (hits.length) {
      badgeEl.className = "badge danger";
      badgeEl.textContent = "هشدار قوانین Play";
    } else if (imgBad) {
      badgeEl.className = "badge warn";
      badgeEl.textContent = "نیازمند اصلاح لینک";
    } else {
      badgeEl.className = "badge prod";
      badgeEl.textContent = "مطابق با قوانین";
    }
    return { blocked: hits.length > 0 || imgBad, warnings };
  }

  function updatePreviewAndPolicy() {
    const title = ($("notif-title").value || "").trim() || "Your Daily Bonus is Waiting!";
    const body = ($("notif-body").value || "").trim() || "Come back today to claim your daily reward.";
    const imgUrl = ($("notif-image").value || "").trim();
    const pkg = $("notif-app").value;
    const app = appsList.find((a) => a.package === pkg) || {};
    const iconSrc = app.icon || (C.ICONS && C.ICONS[pkg]) || "assets/icons/fancy-hole.png";

    $("prev-notif-small-icon").src = iconSrc;
    $("prev-notif-app-name").textContent = app.name || "Lumex Studio App";
    $("prev-notif-title").textContent = title;
    $("prev-notif-body").textContent = body;

    const thumb = $("prev-notif-thumb");
    if (imgUrl && imgUrl.startsWith("https://")) {
      thumb.src = imgUrl;
      thumb.classList.remove("hidden");
    } else {
      thumb.classList.add("hidden");
    }

    document.querySelectorAll("[data-ncount]").forEach((el) => {
      const target = $(el.getAttribute("data-ncount"));
      if (target) el.textContent = `${target.value.length} ch`;
    });

    checkPolicyCompliance();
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
      const data = await workerApi("/api/status", {}, pass);
      if (overridePass !== null) localStorage.setItem(PASS_KEY, overridePass);
      showApp();
      populateApps(data.apps || []);
    } catch (e) {
      if (e.code === "AUTH") {
        localStorage.removeItem(PASS_KEY);
        showGate(e.message);
      } else {
        showGate(e.message);
      }
    } finally {
      $("login-btn").disabled = false;
      $("login-btn").textContent = "ورود به بخش نوتیفیکیشن";
    }
  }

  $("toggle-pass").addEventListener("click", () => {
    const show = $("gate-pass").type === "password";
    $("gate-pass").type = show ? "text" : "password";
    $("toggle-pass").setAttribute("aria-pressed", show ? "true" : "false");
    $("toggle-pass").innerHTML = UI.icon(show ? "eye-off" : "eye");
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

  document.querySelectorAll("[data-tpl]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tpl = TEMPLATES[btn.getAttribute("data-tpl")];
      if (!tpl) return;
      $("notif-title").value = tpl.title;
      $("notif-body").value = tpl.body;
      updatePreviewAndPolicy();
      UI.showToast("قالب استاندارد غیرتبلیغاتی اعمال شد.", "success");
    });
  });

  ["notif-app", "notif-mode", "notif-title", "notif-body", "notif-topic", "notif-hour", "notif-image"].forEach((id) => {
    $(id)?.addEventListener("input", updatePreviewAndPolicy);
    $(id)?.addEventListener("change", updatePreviewAndPolicy);
  });

  $("notif-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (sendBusy) return;
    const policy = checkPolicyCompliance();
    if (policy.blocked) {
      UI.showToast("لطفاً ابتدا هشدار قوانین گوگل‌پلی یا لینک را اصلاح کنید.", "error");
      return;
    }
    if (!$("notif-policy-confirm").checked) {
      UI.showToast("تیک تأییدیه قوانین Google Play الزامی است.", "warn");
      return;
    }

    const pkg = $("notif-app").value;
    const app = appsList.find((a) => a.package === pkg);
    if (!app || !app.firebase_project_id) {
      UI.showToast("شناسه پروژه Firebase برای این اپلیکیشن یافت نشد.", "error");
      return;
    }

    sendBusy = true;
    const btn = $("btn-send-notif");
    btn.disabled = true;
    btn.classList.add("is-loading");
    $("notif-status-msg").textContent = "در حال ارسال به GitHub Actions / Firebase...";

    try {
      await workerApi("/api/dispatch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workflow: "send-notification.yml",
          inputs: {
            package_name: app.package,
            firebase_project_id: app.firebase_project_id,
            delivery_mode: $("notif-mode").value,
            topic: $("notif-topic").value.trim() || "all_users",
            title: $("notif-title").value.trim(),
            body: $("notif-body").value.trim(),
            preferred_hour: String($("notif-hour").value || "19"),
            image_url: $("notif-image").value.trim(),
          },
        }),
      });
      $("notif-status-msg").textContent = "نوتیفیکیشن با موفقیت در صف ارسال قرار گرفت!";
      $("notif-status-msg").className = "status-ok";
      UI.showToast("دستور ارسال نوتیفیکیشن با موفقیت ارسال شد.", "success");
    } catch (err) {
      $("notif-status-msg").textContent = "خطا در ارسال: " + err.message;
      $("notif-status-msg").className = "status-err";
      UI.showToast("خطا: " + err.message, "error");
    } finally {
      sendBusy = false;
      btn.disabled = false;
      btn.classList.remove("is-loading");
    }
  });

  unlockAndLoad();
})();
