/* ==========================================================================
   Lumex Studio Control Center — Shared UI Core (Icons, Theme Manager, Modals)
   ========================================================================== */
(function () {
  var THEMES = [
    {
      id: "aurora-glass",
      name: "Aurora Glass",
      faName: "شفق شیشه‌ای (پیش‌فرض)",
      desc: "سرمه‌ای عمیق، شیشه‌های لایه‌لایه، درخشش ملایم فیروزه‌ای و بنفش",
      previewClass: "tp-aurora",
      dots: ["#38bdf8", "#6366f1", "#10b981"],
      cardBg: "rgba(30,41,74,0.8)",
    },
    {
      id: "swiss-minimal",
      name: "Swiss Minimal",
      faName: "سوئیسی مینیمال",
      desc: "روشن سازمانی، سطوح سفید مات، خطوط دقیق و کنتراست بالا",
      previewClass: "tp-swiss",
      dots: ["#2563eb", "#0f172a", "#059669"],
      cardBg: "#ffffff",
    },
    {
      id: "neon-control",
      name: "Neon Control",
      faName: "کنترل فنی نئون",
      desc: "ذغالی صنعتی، گرید فنی، گوشه‌های تیز و شاخص‌های دقیق عملیاتی",
      previewClass: "tp-neon",
      dots: ["#06b6d4", "#10b981", "#8b5cf6"],
      cardBg: "#121720",
    },
    {
      id: "editorial-modern",
      name: "Editorial Modern",
      faName: "ادیتوریال مدرن",
      desc: "کاغذ گرم، تایپوگرافی قدرتمند، دکمه‌های کپسولی و ساختار نامتقارن",
      previewClass: "tp-editorial",
      dots: ["#d94e28", "#18181b", "#15803d"],
      cardBg: "#ffffff",
    },
  ];

  var THEME_KEY = "lumex_theme";
  var MOTION_KEY = "lumex_reduced_motion";
  var SIDEBAR_KEY = "lumex_sidebar_collapsed";

  /* Lucide-compatible inline SVG path definitions with optional duotone layer */
  var ICONS = {
    "shield-check": '<path class="icon-duotone" d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
    "lock": '<rect class="icon-duotone" x="3" y="11" width="18" height="11" rx="2"/><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    "eye": '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
    "eye-off": '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/>',
    "layout-dashboard": '<rect class="icon-duotone" x="3" y="3" width="7" height="9" rx="1"/><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
    "gamepad-2": '<rect class="icon-duotone" x="2" y="6" width="20" height="12" rx="4"/><line x1="6" x2="10" y1="12" y2="12"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="15" x2="15.01" y1="13" y2="13"/><line x1="18" x2="18.01" y1="11" y2="11"/><rect x="2" y="6" width="20" height="12" rx="4"/>',
    "megaphone": '<path class="icon-duotone" d="m3 11 18-5v12L3 14v-3z"/><path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
    "layers": '<polygon class="icon-duotone" points="12 2 2 7 12 12 22 7 12 2"/><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
    "terminal": '<polyline points="4 17 10 11 4 5"/><line x1="12" x2="20" y1="19" y2="19"/>',
    "bug": '<rect class="icon-duotone" x="8" y="6" width="8" height="14" rx="4"/><path d="m8 2 1.88 1.88"/><path d="M14.12 3.88 16 2"/><path d="M9 7.13v-1a3.003 3.003 0 1 1 6 0v1"/><path d="M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6"/><path d="M12 20v-9"/><path d="M6.53 9C4.6 8.8 3 7.1 3 5"/><path d="M6 13H2"/><path d="M3 21c0-2.1 1.7-3.9 3.8-4"/><path d="M20.97 5c0 2.1-1.6 3.8-3.5 4"/><path d="M22 13h-4"/><path d="M17.2 17c2.1.1 3.8 1.9 3.8 4"/>',
    "plug": '<path d="M12 22v-5"/><path d="M9 8V2"/><path d="M15 8V2"/><path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z"/>',
    "palette": '<circle class="icon-duotone" cx="12" cy="12" r="10"/><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>',
    "log-out": '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
    "refresh-cw": '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    "users": '<path class="icon-duotone" d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    "activity": '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
    "check-circle": '<circle class="icon-duotone" cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    "alert-circle": '<circle class="icon-duotone" cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>',
    "info": '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    "copy": '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    "check": '<polyline points="20 6 9 17 4 12"/>',
    "external-link": '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" x2="21" y1="14" y2="3"/>',
    "grid": '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
    "list": '<line x1="8" x2="21" y1="6" y2="6"/><line x1="8" x2="21" y1="12" y2="12"/><line x1="8" x2="21" y1="18" y2="18"/><line x1="3" x2="3.01" y1="6" y2="6"/><line x1="3" x2="3.01" y1="12" y2="12"/><line x1="3" x2="3.01" y1="18" y2="18"/>',
    "menu": '<line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/>',
    "x": '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    "panel-left": '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>',
    "plus": '<path d="M5 12h14"/><path d="M12 5v14"/>',
    "trash": '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
    "arrow-up": '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
    "arrow-down": '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
    "chevrons-up": '<path d="m17 11-5-5-5 5"/><path d="m17 18-5-5-5 5"/>',
    "chevron-down": '<path d="m6 9 6 6 6-6"/>',
    "chevron-left": '<path d="m15 18-6-6 6-6"/>',
    "grip-vertical": '<circle cx="9" cy="12" r="1"/><circle cx="9" cy="5" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="19" r="1"/>',
    "smartphone": '<rect class="icon-duotone" width="14" height="20" x="5" y="2" rx="2" ry="2"/><rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/>',
    "upload-cloud": '<path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="M12 12v9"/><path d="m16 16-4-4-4 4"/>',
    "sparkles": '<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>',
    "code": '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
    "bar-chart": '<line x1="12" x2="12" y1="20" y2="10"/><line x1="18" x2="18" y1="20" y2="4"/><line x1="6" x2="6" y1="20" y2="16"/>',
    "flame": '<path class="icon-duotone" d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    "bell": '<path class="icon-duotone" d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    "clock": '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    "send": '<line x1="22" x2="11" y1="2" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>',
    "shield-alert": '<path class="icon-duotone" d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
  };

  function icon(name, cls) {
    var body = ICONS[name] || ICONS["info"];
    return '<svg class="icon ' + (cls || "") + '" viewBox="0 0 24 24" aria-hidden="true">' + body + "</svg>";
  }

  function hydrateIcons(root) {
    var scope = root || document;
    scope.querySelectorAll("[data-icon]").forEach(function (el) {
      var name = el.getAttribute("data-icon");
      var cls = el.getAttribute("data-icon-cls") || "";
      el.innerHTML = icon(name, cls);
    });
  }

  function getTheme() {
    return document.documentElement.getAttribute("data-theme") || "aurora-glass";
  }

  function setTheme(themeId) {
    var exists = THEMES.some(function (t) { return t.id === themeId; });
    var chosen = exists ? themeId : "aurora-glass";
    document.documentElement.setAttribute("data-theme", chosen);
    try { localStorage.setItem(THEME_KEY, chosen); } catch (e) {}
    document.querySelectorAll("[data-theme-choice]").forEach(function (btn) {
      var active = btn.getAttribute("data-theme-choice") === chosen;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
    var currentMeta = THEMES.filter(function (t) { return t.id === chosen; })[0];
    document.querySelectorAll("[data-current-theme-label]").forEach(function (el) {
      el.textContent = currentMeta ? currentMeta.name : chosen;
    });
  }

  var toastTimer = null;
  function showToast(msg, type) {
    var el = document.getElementById("toast");
    if (!el) return;
    var kind = type || "info";
    var iconName = kind === "success" ? "check-circle" : kind === "error" ? "alert-circle" : kind === "warn" ? "alert-circle" : "info";
    el.className = "toast toast-" + kind;
    el.innerHTML =
      icon(iconName) +
      '<span style="flex:1;">' + escapeHtml(msg) + "</span>" +
      '<button type="button" class="toast-close" aria-label="بستن اعلان">' + icon("x", "icon-sm") + "</button>";
    el.querySelector(".toast-close").addEventListener("click", function () {
      el.classList.add("hidden");
    });
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.add("hidden");
    }, 4500);
  }

  function escapeHtml(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  async function copyText(text, label) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      showToast((label ? label + " " : "") + "در کلیپ‌بورد کپی شد.", "success");
    } catch (e) {
      showToast("امکان کپی خودکار وجود ندارد.", "warn");
    }
  }

  function buildAppearanceModal() {
    if (document.getElementById("appearance-modal")) return;
    var modal = document.createElement("div");
    modal.id = "appearance-modal";
    modal.className = "modal-backdrop hidden";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "appearance-title");

    var cardsHtml = THEMES.map(function (t) {
      return (
        '<button type="button" class="theme-card" data-theme-choice="' + t.id + '" aria-pressed="false">' +
          '<div class="theme-preview-box ' + t.previewClass + '">' +
            '<div class="tp-bars">' +
              '<span class="tp-dot" style="background:' + t.dots[0] + '"></span>' +
              '<span class="tp-dot" style="background:' + t.dots[1] + '"></span>' +
              '<span class="tp-pill" style="background:' + t.dots[0] + ';opacity:0.6;margin-inline-start:auto;"></span>' +
            "</div>" +
            '<div class="tp-cards">' +
              '<div class="tp-mini" style="background:' + t.cardBg + ';border:1px solid ' + t.dots[0] + '44"></div>' +
              '<div class="tp-mini" style="background:' + t.cardBg + ';border:1px solid ' + t.dots[1] + '44"></div>' +
            "</div>" +
          "</div>" +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">' +
            '<strong>' + t.faName + "</strong>" +
            '<span class="badge neutral ltr-inline">' + t.name + "</span>" +
          "</div>" +
          '<span class="muted" style="font-size:0.78rem;">' + t.desc + "</span>" +
        "</button>"
      );
    }).join("");

    var reducedChecked = document.documentElement.getAttribute("data-reduced-motion") === "true" ? "checked" : "";
    modal.innerHTML =
      '<div class="modal-dialog">' +
        '<div class="modal-head">' +
          '<div style="display:flex;align-items:center;gap:10px;">' +
            '<span class="icon-box">' + icon("palette") + "</span>" +
            '<div><h2 id="appearance-title">تنظیمات ظاهر و سیستم طراحی</h2><p class="muted">انتخاب سیستم طراحی فعال (ذخیره برای هر دو صفحه بدون نیاز به رفرش)</p></div>' +
          "</div>" +
          '<button type="button" class="btn ghost icon-only" id="close-appearance-modal" aria-label="بستن">' + icon("x") + "</button>" +
        "</div>" +
        '<div class="theme-grid">' + cardsHtml + "</div>" +
        '<div class="switch-card">' +
          '<div><div style="font-weight:700;font-size:0.88rem;">کاهش انیمیشن‌ها (Reduced Motion)</div><div class="field-hint">برای تجربه سریع‌تر و بدون حرکت اضافی در انتقال‌ها</div></div>' +
          '<label class="switch-control"><input type="checkbox" id="toggle-reduced-motion" ' + reducedChecked + ' /><span class="switch-track"></span></label>' +
        "</div>" +
      "</div>";

    document.body.appendChild(modal);

    modal.querySelectorAll("[data-theme-choice]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setTheme(btn.getAttribute("data-theme-choice"));
        showToast("پوسته به " + btn.querySelector(".badge").textContent + " تغییر یافت.", "success");
      });
    });

    modal.querySelector("#toggle-reduced-motion").addEventListener("change", function (e) {
      var on = e.target.checked;
      if (on) document.documentElement.setAttribute("data-reduced-motion", "true");
      else document.documentElement.removeAttribute("data-reduced-motion");
      try { localStorage.setItem(MOTION_KEY, on ? "1" : "0"); } catch (err) {}
    });

    modal.querySelector("#close-appearance-modal").addEventListener("click", closeAppearanceModal);
    modal.addEventListener("click", function (e) {
      if (e.target === modal) closeAppearanceModal();
    });
  }

  function openAppearanceModal() {
    buildAppearanceModal();
    setTheme(getTheme());
    var modal = document.getElementById("appearance-modal");
    modal.classList.remove("hidden");
  }

  function closeAppearanceModal() {
    var modal = document.getElementById("appearance-modal");
    if (modal) modal.classList.add("hidden");
  }

  function openLightbox(src, caption) {
    var modal = document.getElementById("img-lightbox");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "img-lightbox";
      modal.className = "modal-backdrop hidden";
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      modal.innerHTML =
        '<div class="modal-dialog lg">' +
          '<div class="modal-head">' +
            '<h3 id="lightbox-title">پیش‌نمایش اسکرین‌شات</h3>' +
            '<div style="display:flex;gap:8px;align-items:center;">' +
              '<a id="lightbox-open-raw" class="btn sm outline" target="_blank" rel="noopener">باز کردن اصلی ' + icon("external-link", "icon-sm") + "</a>" +
              '<button type="button" class="btn ghost icon-only" id="close-lightbox" aria-label="بستن">' + icon("x") + "</button>" +
            "</div>" +
          "</div>" +
          '<img id="lightbox-img" class="lightbox-img" src="" alt="Screenshot preview" />' +
        "</div>";
      document.body.appendChild(modal);
      modal.querySelector("#close-lightbox").addEventListener("click", function () {
        modal.classList.add("hidden");
      });
      modal.addEventListener("click", function (e) {
        if (e.target === modal) modal.classList.add("hidden");
      });
    }
    modal.querySelector("#lightbox-title").textContent = caption || "پیش‌نمایش اسکرین‌شات";
    modal.querySelector("#lightbox-img").src = src;
    modal.querySelector("#lightbox-open-raw").href = src;
    modal.classList.remove("hidden");
  }

  function confirmDialog(opts) {
    return new Promise(function (resolve) {
      var modal = document.createElement("div");
      modal.className = "modal-backdrop";
      modal.setAttribute("role", "alertdialog");
      modal.setAttribute("aria-modal", "true");
      modal.innerHTML =
        '<div class="modal-dialog sm">' +
          '<div class="modal-head">' +
            '<h3 style="display:flex;align-items:center;gap:8px;">' +
              icon(opts.danger ? "alert-circle" : "info") +
              escapeHtml(opts.title || "تأیید عملیات") +
            "</h3>" +
            '<button type="button" class="btn ghost icon-only" data-c="cancel" aria-label="بستن">' + icon("x") + "</button>" +
          "</div>" +
          '<p class="muted" style="line-height:1.7;">' + escapeHtml(opts.message || "") + "</p>" +
          '<div style="display:flex;justify-content:flex-end;gap:8px;">' +
            '<button type="button" class="btn outline" data-c="cancel">انصراف</button>' +
            '<button type="button" class="btn ' + (opts.danger ? "danger" : "primary") + '" data-c="ok">' + escapeHtml(opts.confirmText || "تأیید") + "</button>" +
          "</div>" +
        "</div>";
      function cleanup(val) {
        modal.remove();
        resolve(val);
      }
      modal.querySelectorAll('[data-c="cancel"]').forEach(function (b) {
        b.addEventListener("click", function () { cleanup(false); });
      });
      modal.querySelector('[data-c="ok"]').addEventListener("click", function () { cleanup(true); });
      modal.addEventListener("click", function (e) { if (e.target === modal) cleanup(false); });
      document.body.appendChild(modal);
    });
  }

  function initShellControls() {
    hydrateIcons();
    setTheme(getTheme());

    document.querySelectorAll("[data-open-appearance]").forEach(function (btn) {
      btn.addEventListener("click", openAppearanceModal);
    });

    var collapseBtn = document.getElementById("sidebar-collapse-btn");
    if (collapseBtn) {
      collapseBtn.addEventListener("click", function () {
        var collapsed = document.documentElement.getAttribute("data-sidebar-collapsed") === "true";
        if (collapsed) document.documentElement.removeAttribute("data-sidebar-collapsed");
        else document.documentElement.setAttribute("data-sidebar-collapsed", "true");
        try { localStorage.setItem(SIDEBAR_KEY, collapsed ? "0" : "1"); } catch (e) {}
      });
    }

    var drawerBackdrop = document.getElementById("mobile-drawer-backdrop");
    var drawer = document.getElementById("mobile-drawer");
    var menuToggle = document.getElementById("mobile-nav-toggle");
    var closeDrawerBtn = document.getElementById("mobile-drawer-close");

    function setDrawer(open) {
      if (!drawer || !drawerBackdrop) return;
      drawer.classList.toggle("hidden", !open);
      drawerBackdrop.classList.toggle("hidden", !open);
      if (menuToggle) menuToggle.setAttribute("aria-expanded", open ? "true" : "false");
    }

    if (menuToggle) menuToggle.addEventListener("click", function () { setDrawer(true); });
    if (closeDrawerBtn) closeDrawerBtn.addEventListener("click", function () { setDrawer(false); });
    if (drawerBackdrop) drawerBackdrop.addEventListener("click", function () { setDrawer(false); });
    if (drawer) {
      drawer.querySelectorAll("a, [data-close-drawer]").forEach(function (el) {
        el.addEventListener("click", function () { setDrawer(false); });
      });
    }

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        setDrawer(false);
        closeAppearanceModal();
        var lb = document.getElementById("img-lightbox");
        if (lb) lb.classList.add("hidden");
      }
    });
  }

  window.LumexUI = {
    THEMES: THEMES,
    icon: icon,
    hydrateIcons: hydrateIcons,
    getTheme: getTheme,
    setTheme: setTheme,
    showToast: showToast,
    copyText: copyText,
    openAppearanceModal: openAppearanceModal,
    openLightbox: openLightbox,
    confirmDialog: confirmDialog,
    initShellControls: initShellControls,
    escapeHtml: escapeHtml,
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initShellControls);
  } else {
    initShellControls();
  }
})();
