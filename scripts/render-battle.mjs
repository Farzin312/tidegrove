// Offline art export. Run from project root with Playwright Chromium available to Node.
// PLAYWRIGHT_MODULE may point to a separate local Playwright installation.
import { build } from "esbuild";
import { mkdir, writeFile } from "node:fs/promises";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const out = "public/art/starfall/arena";
const actors = ["wisp", "keeper", "rival", "stag", "moth", "lantern_crook", "copper_wand",
  "oak_staff", "astrolabe_staff", "signal_orb", "tide_orb"];
const bundle = await build({ entryPoints: ["src/components/world/battle/render-battle-rigs.mjs"], bundle: true, write: false });
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const tips = {};
try {
  await mkdir(out, { recursive: true });
  for (const actor of ["pool", ...actors]) {
    const page = await browser.newPage();
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    const rendered = await page.evaluate(name => window.paint(name), actor);
    const url = rendered.url ?? rendered;
    if (rendered.tips) tips[actor] = rendered.tips;
    if (!url.startsWith("data:image/webp;")) throw new Error("No WebP encoder");
    const bytes = Buffer.from(url.split(",")[1], "base64");
    await writeFile(out + "/" + actor + ".webp", bytes);
    console.log(actor, bytes.length);
    await page.close();
  }
  await writeFile("src/components/world/battle/arena-tips.json", JSON.stringify(tips, null, 2) + "\n");
} finally { await browser.close(); }
