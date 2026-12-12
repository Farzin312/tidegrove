// Exercise the real PDF worker, consent boundary and private course on a disposable local database.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const origin = process.argv[2];
assert.match(origin ?? "", /^http:\/\/127\.0\.0\.1:\d+$/);
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const output = await mkdtemp(join(tmpdir(), "asterweave-classroom-"));
console.log("Classroom captures", output);
const browser = await chromium.launch({ args: ["--disable-webgl"] });
try {
  const page = await browser.newPage({ baseURL: origin, reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(12000);
  const failures = [];
  page.on("pageerror", error => failures.push(error.name));
  let site = origin;
  const api = async (route, data) => {
    const response = await page.request.fetch(site + "/api/" + route, {
      headers: { "x-idea-branch-ui": "1" }, method: data ? "POST" : "GET", data, maxRedirects: 0,
    });
    assert(response.ok(), route + " returned " + response.status());
    return response.json();
  };
  const auth = await api("auth/me");
  assert(auth.authRequired && !auth.signedIn, "Use an isolated server with sign-in enabled");
  const email = randomUUID() + "@example.test";
  const password = randomUUID();
  await api("auth/register", { email, password, displayName: "Tari" });
  await page.context().clearCookies();
  await page.goto("/world#starfall/books");
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL("**/world#starfall/books");
  await page.locator(".book-landing").waitFor();
  // Next can normalize the loopback host to localhost on a middleware redirect.
  site = new URL(page.url()).origin;
  assert([origin, origin.replace("127.0.0.1", "localhost")].includes(site));
  const marker = "PrivateOrchard";
  const print = await browser.newPage();
  await print.setContent('<p>Chapter 1. PrivateOrchard. There are three rows of four pots.</p><p style="break-before:page">&nbsp;</p><p style="break-before:page">Chapter 2. Pause</p><p style="break-before:page">Chapter 3. RainVault. Put one third in the shade.</p>');
  const buffer = await print.pdf();
  await print.close();
  const file = { buffer, name: "garden.pdf", mimeType: "application/pdf" };
  page.on("request", req => {
    if (req.postData()?.includes(marker) || req.url().includes(marker) ||
      req.url().startsWith("http") && new URL(req.url()).origin !== site) failures.push("Unexpected transmission");
  });
  const button = name => page.getByRole("button", { name, exact: typeof name === "string" });
  const snap = label => page.screenshot({ path: join(output, label + ".png") });
  const open = async () => {
    await page.goto(site + "/world#starfall/books", { waitUntil: "domcontentloaded" });
    await button(/Teacher’s desk/).click();
    await page.getByLabel(/Open a PDF/).setInputFiles(file);
    const selector = page.getByLabel("Current section");
    await selector.waitFor();
    assert.equal(await selector.locator("option").count(), 3);
    await page.getByText(/No selectable text on these pages/).waitFor();
  };
  try {
    await open();
    await page.getByLabel("Learning goal", { exact: true }).fill("Share a garden fairly");
    await page.getByLabel("Opening guide").selectOption("pip");
    await snap("desk");
    await page.getByText("Use my own AI", { exact: true }).click();
    const prompt = await page.getByLabel("Writing brief").inputValue();
    assert(prompt.includes(marker) && !prompt.includes("RainVault"));
    await page.getByLabel(/Excerpt for this draft/).fill("There are three rows of four pots.");
    await button("Back to shelf").click();
    await button(/Continue course/).click();
    await page.getByLabel("Learning goal", { exact: true }).fill("Arrange the garden");
    await page.getByText("Use my own AI", { exact: true }).click();
    assert(!(await page.getByLabel("Writing brief").inputValue()).includes(marker));
    await page.getByText(/Import a story from/).click();
    const story = "Please help me arrange the pots before the moths arrive.";
    const scene = { guide: "pip", place: "greenhouse", story, topic: "", lesson: "Two rows of five make ten pots.", question: "How many in three rows of four?", choices: ["12", "7", "8"], correct: 0, hint: "Count by fours.", explanation: "Four plus four plus four is twelve." };
    const book = { version: 1, title: "The night garden", goal: "Count equal rows", ending: "The moths find a place to rest.", scenes: [scene,
      { ...scene, guide: "barnaby", story: "How many pots should I bring to the shade?", lesson: "One third of nine is three.", question: "What is one third of twelve?", choices: ["3", "4", "9"], correct: 1, hint: "Make three equal groups.", explanation: "Twelve divided by three is four." }] };
    await page.getByLabel("Story JSON").fill(JSON.stringify(book));
    for (const width of [320,390,820,1440]) {
      await page.setViewportSize({ width, height: width === 820 ? 380 : 844 });
      const overflow = await page.locator(".starfall[open]").evaluate(el => el.scrollWidth - el.clientWidth);
      assert(overflow < 2, "Desk overflow at " + width);
      await snap("desk" + width);
    }
    await button("Review in editor").click();
    await button("Review").click();
    assert(await button("Keep in course only").isDisabled());
    await button("Playtest my story").click();
    await button("7").click();
    await button("Check answer").click();
    await button("Try again").click();
    await button("12").click();
    await button("Check answer").click();
    await button("Next scene").click();
    await button("Back to editor").click();
    await page.getByRole("checkbox", { name: /I checked/ }).check();
    await button("Keep in course only").click();
    const exit = page.waitForEvent("dialog");
    const escape = page.keyboard.press("Escape");
    const confirm = await exit;
    assert.equal(confirm.type(), "confirm");
    await confirm.dismiss();
    await escape;
    await button("Skip this section").click();
    await button("Include the last ending").click();
    assert((await page.getByLabel("Direction for your AI").inputValue()).includes(book.ending));
    const done = page.waitForEvent("download");
    await button("Download course and answers").click();
    const saved = await readFile(await (await done).path(), "utf8");
    assert(!saved.includes(marker));
    assert.equal(JSON.parse(saved).reviewed.length, 1);
    await page.goto("about:blank");
    await open();
    await page.getByLabel("Resume from a saved course").setInputFiles({ buffer: Buffer.from(saved), name: "series.json", mimeType: "application/json" });
    await button("Download course and answers").waitFor();
    assert.equal(await page.getByLabel("Current section").inputValue(), "2");
    assert.equal(await page.getByLabel(/Excerpt for this draft/).inputValue(), "");
    assert.deepEqual((await api("starfall/books", { action: "list" })).books, []);
    const savedShelf = await api("starfall/books", { action: "save", book });
    const item = savedShelf.books[0];
    let revision = item.revision;
    for (const scene of book.scenes) {
      const result = await api("starfall/books", { action: "answer", id: item.id, revision, choice: scene.correct });
      revision = result.books[0].revision;
    }
    await page.reload();
    await button("Play again").click();
    await page.getByLabel("Try this story from memory").check();
    assert(!(await page.getByText(scene.lesson, { exact: true }).isVisible()));
    await page.getByText("Remind me how", { exact: true }).click();
    assert(await page.getByText(scene.lesson, { exact: true }).isVisible());
    await page.goto(site + "/world#starfall");
    const walk = page.locator(".sf-walk").first();
    await button("More: Lamps lit").click();
    assert((await walk.innerText()).includes("5 lit + 4 dark = 9 lamps"));
    await button("Why").click();
    await button("Example").click();
    const thought = walk.getByPlaceholder("Optional · stays on this page");
    await thought.fill(marker);
    await thought.press("Enter");
    await button("Your turn").click();
    await button("Show me").click();
    await button("I’m ready").click();
    assert(await button("Accept quest").evaluate(el => document.activeElement === el));
    await page.reload();
    await walk.waitFor();
    assert(!(await walk.evaluate(node => node.open)));
    await walk.locator("summary").first().click();
    await button("Explore").click();
    await snap("reopened");
    const { view } = await api("starfall");
    assert.equal(view.profile.xp, 0);
    assert(!view.battle);
    assert.deepEqual(failures, []);
    console.log("PDF, section privacy, review, playtest, continuity, export, resume, optional recall and pier exploration passed.");
  } catch (error) {
    await snap("failure");
    console.error((await page.locator("[role=alert]").allTextContents()).join(" ").slice(0,250));
    throw error;
  }
} finally { await browser.close(); }
