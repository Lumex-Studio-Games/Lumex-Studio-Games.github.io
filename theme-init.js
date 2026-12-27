/* Pre-paint theme initialization to prevent FOUC across both pages */
(function () {
  var VALID = ["aurora-glass", "swiss-minimal", "neon-control", "editorial-modern"];
  var THEME_KEY = "lumex_theme";
  var MOTION_KEY = "lumex_reduced_motion";
  var SIDEBAR_KEY = "lumex_sidebar_collapsed";
  try {
    var saved = localStorage.getItem(THEME_KEY);
    var theme = VALID.indexOf(saved) !== -1 ? saved : "aurora-glass";
    document.documentElement.setAttribute("data-theme", theme);
    if (localStorage.getItem(MOTION_KEY) === "1") {
      document.documentElement.setAttribute("data-reduced-motion", "true");
    }
    if (localStorage.getItem(SIDEBAR_KEY) === "1") {
      document.documentElement.setAttribute("data-sidebar-collapsed", "true");
    }
  } catch (e) {
    document.documentElement.setAttribute("data-theme", "aurora-glass");
  }
})();
