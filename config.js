window.OPS_CONFIG = {
  ORG: "Lumex-Studio-Games",
  OPS_REPO: "ops-control-center",
  STORAGE_KEY: "lumex_ops_pat",
  WORKER_URL: "", // Set your deployed Cloudflare Worker URL to switch to Password-only login (no GitHub PAT needed)
  TITLE: "Lumex Studio Games — Control Center",
  SUBTITLE: "مدیریت بازی‌های استودیو لومکس (Google Play • Firebase • AdMob)",
  ACCENT: "#8b5cf6",
  FALLBACK_APPS: [
    { name: "VoidCraft 3D: Hole Puzzle (Fancy Hole)", repo: "Fancy-Hole", package: "com.voidcraft.hole.puzzle", firebase_project_id: "voidcraft-3d-hole-puzzle", admob_app_id: "ca-app-pub-7214374400375835~5628052880", play_status: "Closed testing" },
    { name: "Cosmic Hole: Swallow 3D (Holeemall)", repo: "Holeemall", package: "com.blackhole.swallow.puzzle", firebase_project_id: "cosmic-hole-3d", admob_app_id: "ca-app-pub-7214374400375835~8028498281", play_status: "Closed testing" },
    { name: "Screw Toybox 3D: Nut & Bolt (Screwdom)", repo: "Screwdom", package: "com.zenithpuzzle.screw.toybox.nuts.bolts", firebase_project_id: "", admob_app_id: "", play_status: "Closed testing" },
    { name: "Gem Sort: Jewel Color Puzzle", repo: "Jewel-Color-Sort", package: "com.zenithpuzzle.glimmer.mosaic", firebase_project_id: "glimmer-mosaic-a4aca", admob_app_id: "ca-app-pub-7214374400375835~7256968940", play_status: "Closed testing" }
  ]
};