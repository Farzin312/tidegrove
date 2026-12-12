// Run only with a disposable, sign-in-required local test database. No real credentials.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const origin = process.argv[2];
assert.match(origin ?? "", /^http:\/\/127\.0\.0\.1:\d+$/, "Provide the isolated loopback test server URL");
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const inspect = await readFile(new URL("./inspect-scene.js", import.meta.url), "utf8");
const output = await mkdtemp(join(tmpdir(), "asterweave-encounter-"));
console.log("Synthetic sequence", output);
const sizes = [[320,568],[390,844],[820,380],[1440,900],[521,640]];

async function run(renderer) {
  const browser = await chromium.launch({ args: [renderer === "webgl" ? "--enable-unsafe-swiftshader" : "--disable-webgl"] });
  try {
    const page = await browser.newPage({ baseURL: origin, reducedMotion: "no-preference" });
    page.setDefaultTimeout(20000);
    const failures = [];
    page.on("pageerror", error => failures.push(error.name));
    const api = async (route, data) => {
      const response = await page.request.fetch("/api/" + route, {
        headers: { "x-idea-branch-ui": "1" }, method: data ? "POST" : "GET", data, maxRedirects: 0,
      });
      assert(response.ok(), route + " returned " + response.status());
      return response.json();
    };
    const auth = await api("auth/me");
    assert(auth.authRequired && !auth.signedIn, "Use an isolated server with sign-in enabled");
    await api("auth/register", { email: randomUUID() + "@example.test", password: randomUUID(), displayName: "Tari" });
    const { view } = await api("starfall");
    const { battle } = await api("starfall", { action: "start", topic: "pier", pace: "adaptive", timed: false, revision: view.revision });
    const { total, occupied, kind } = battle.question.interaction;
    assert.equal(kind, "ferry");
    const shot = name => page.screenshot({ path: join(output, renderer + "-" + name + ".png") });
    const stage = page.locator('.sf-duel .battle-stage[data-renderer="' + renderer + '"]');
    const sweep = async name => {
      for (const [width,height] of sizes) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(renderer === "webgl" ? 500 : 150);
        await shot(name + width);
        const { issues } = await page.evaluate(inspect);
        if (issues.length) failures.push({ name, width, issues });
      }
    };
    await page.goto("/world#starfall", { waitUntil: "domcontentloaded" });
    await stage.waitFor();
    await sweep("hand");
    await page.locator('.sf-card[data-spell="ward"]').click();
    await sweep("question");
    await page.locator(".sf-turn input").first().fill(String(total - occupied));
    // Observe the DOM independently of screenshot latency on a software GPU.
    await page.evaluate(() => {
      const duel = document.querySelector(".sf-duel");
      window.exchange = [];
      const sample = () => {
        const effect = duel.querySelector(".battle-stage")?.dataset.effect;
        const hp = Array.from(duel.querySelectorAll(".sf-combatant > span:first-of-type"), el => parseInt(el.textContent, 10));
        const change = duel.querySelector(".sf-impact")?.textContent ?? "";
        const row = [effect, ...hp, change];
        if (String(window.exchange.at(-1)) !== String(row)) window.exchange.push(row);
      };
      new MutationObserver(sample).observe(duel, { attributes: true, childList: true, subtree: true, characterData: true });
      sample();
    });
    await page.locator(".sf-cast-row .sf-primary").click();
    await page.locator(".sf-flourish").waitFor();
    let frame = 0;
    while (await page.locator(".sf-flourish").count() && frame < 40) {
      await shot("exchange-" + String(++frame).padStart(2, "0"));
      await page.waitForTimeout(100);
    }
    await page.locator(".sf-outcome").waitFor();
    await stage.waitFor();
    const log = await page.evaluate(() => window.exchange);
    console.log(renderer, log);
    const before = log.findIndex(([fx,,enemy]) => fx === "ward" && enemy === battle.enemyHp);
    const hit = log.findIndex(([fx,,enemy,change]) => fx === "ward" && enemy < battle.enemyHp && change === "−" + (battle.enemyHp - enemy));
    const block = log.findIndex(([fx,,,change]) => fx === "hurt" && change === "Blocked");
    assert(before >= 0 && hit > before && block > hit && log.every(([,hp]) => hp === battle.hp), "Ward contact or guard sequence lost");
    await sweep("review");
    assert.deepEqual(failures, []);
  } finally { await browser.close(); }
}

for (const renderer of ["illustrated", "webgl"]) await run(renderer);
