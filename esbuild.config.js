// esbuild.config.js
const esbuild = require("esbuild");
const fs = require("fs/promises");
const path = require("path");

const isWatch = process.argv.includes("--watch");

const entryPoints = {
  "content-script": "src/content-script.ts",
  "overlay/panel": "src/overlay/panel.ts",
  "overlay/sidebar": "src/overlay/sidebar.ts", 
};

const buildOptions = {
  entryPoints,
  bundle: true,
  sourcemap: isWatch,
  outdir: "dist",
  target: "chrome110",
  format: "iife",
  loader: { ".ts": "ts" },
  logLevel: "info",
  define: { "process.env.NODE_ENV": JSON.stringify(isWatch ? "development" : "production") },
};

async function copyStatic() {
  // לוודא שיש תיקיות יעד
  await fs.mkdir("dist/overlay", { recursive: true });

  // CSS לפאנל נכנס ל-dist (נטען מתוך ה-html ב-web_accessible_resources)
  await fs.copyFile("src/overlay/panel.css", "dist/overlay/panel.css");

  await fs.copyFile("src/overlay/sidebar.css", "dist/overlay/sidebar.css");

  // ה-HTML של הפאנל צריך להיות נגיש מהשורש כפי שהmanifest מצפה
  // (web_accessible_resources -> "overlay/panel.html")
  await fs.mkdir("overlay", { recursive: true });
  await fs.copyFile("src/overlay/panel.html", "overlay/panel.html");

  // האייקונים: ה-manifest מפנה ל-"public/icon*.png" מהשורש,
  // אז להשאיר/להעתיק לשם (לא ל-dist).
  await fs.mkdir("public", { recursive: true });
  for (const file of ["icon16.png", "icon48.png", "icon128.png"]) {
    await fs.copyFile(path.join("public", file), path.join("public", file)).catch(() => {});
    // אם אין קובץ, אפשר לשים אחד דמה או לדלג; כאן פשוט מתעלמים אם חסר
  }

  // לוודא שה-manifest.json בשורש (Chrome מצפה אליו שם)
  // אין צורך להעתיק אותו ל-dist.
}

async function run() {
  if (isWatch) {
    const ctx = await esbuild.context(buildOptions);
    await ctx.watch();
    await copyStatic();
    console.log("esbuild is watching...");
  } else {
    await esbuild.build(buildOptions);
    await copyStatic();
    console.log("build done");
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
