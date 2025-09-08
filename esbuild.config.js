const esbuild = require("esbuild");
const fs = require("fs/promises");

const isWatch = process.argv.includes("--watch");

const entryPoints = {
  "content-script": "src/content-script.ts",
  "overlay/sidebar": "src/overlay/sidebar.ts"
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
  define: { "process.env.NODE_ENV": JSON.stringify(isWatch ? "development" : "production") }
};

async function copyStatic() {
  await fs.mkdir("dist/overlay", { recursive: true });
  await fs.copyFile("src/overlay/sidebar.css", "dist/overlay/sidebar.css");
}

(async () => {
  if (isWatch) {
    const ctx = await esbuild.context(buildOptions);
    await ctx.watch();
    await copyStatic();
    console.log("esbuild watching…");
  } else {
    await esbuild.build(buildOptions);
    await copyStatic();
    console.log("build done");
  }
})().catch(err => { console.error(err); process.exit(1); });
