import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { buildStoryMap, type StoryMap } from "../scripts/story-map-data";
import { escapeHtml, storyHtml, storyPages } from "../scripts/story-map-html";
import { SHORES } from "../src/contracts/far-shores";
import { CHAPTERS } from "../src/contracts/starfall";

const root = fileURLToPath(new URL("..", import.meta.url));
const contents = "docs/story.html";

function allEntries(map: StoryMap) {
  return [
    ...map.chapters, ...map.origins, ...map.letters, ...map.shores, ...(map.nightSchool ? [map.nightSchool] : []),
    map.homecoming, map.crossing, map.letter, map.works, ...map.vaults, ...map.cottage, ...map.multiplayer,
  ];
}

function visibleText(html: string) {
  return html.replace(/<style>[\s\S]*?<\/style>/g, "").replace(/<script>[\s\S]*?<\/script>/g, "")
    .replace(/<[^>]+>/g, " ");
}

describe("illustrated story reader", () => {
  let map: StoryMap;
  let html: string;
  let files: Record<string, string>;
  let pages: [string, string][];

  beforeAll(() => {
    map = buildStoryMap(root);
    files = storyPages(map);
    pages = Object.entries(files).filter(([path]) => path.endsWith(".html"));
    html = storyHtml(map);
  });

  it("keeps the contents and every reading page small, offline and printable", () => {
    expect(files[contents]).not.toContain("<article");
    expect(files[contents]).toContain('href="story/reader.css"');
    expect(files[contents]).toContain('src="story/reader.js"');
    expect(files[contents]).toContain('href="story/tokens.css"');
    expect(files["docs/story/tokens.css"].trim()).toBe('@import "../../src/styles/tokens.css";');
    expect(existsSync(join(root, "src/styles/tokens.css"))).toBe(true);
    expect(files["docs/story/reader.css"]).toContain("@media print");
    expect(files["docs/story/reader.css"]).not.toMatch(/gradient|@import|url\(/i);
    expect(files["docs/story/reader.js"]).toContain("beforeprint");
    expect(files["docs/story/reader.js"]).not.toMatch(/fetch\(|innerHTML/);
    for (const [path, page] of pages) {
      if (path !== contents) expect(path).toMatch(/^docs\/story\/[a-z0-9-]+\.html$/);
      expect(page.startsWith("<!doctype html>")).toBe(true);
      expect(page).toContain('<meta name="viewport" content="width=device-width, initial-scale=1">');
      expect(page).not.toMatch(/https?:|<style>|<script>/);
      expect(page.match(/<h1\b/g)).toHaveLength(1);
      expect(page.length, path).toBeLessThan(75_000);
    }
  });

  it("opens like a storybook with the pier painting, Barnaby's words and numbered chapters", () => {
    const hero = html.slice(html.indexOf('<section class="hero"'), html.indexOf('<nav class="contents"'));
    expect(hero).toContain('src="../public/art/starfall/pier.webp"');
    expect(hero).toContain(escapeHtml(map.chapters[0].scenes[0].text));
    expect(hero).toContain("Barnaby, at Lantern Pier");
    const list = files[contents].split('<ol class="chapters">')[1].split("</ol>")[0];
    expect(list.match(/<li>/g)).toHaveLength(map.chapters.length);
    map.chapters.forEach((chapter, index) => expect(list).toContain(`<b>${index + 1}</b><span>${escapeHtml(chapter.title)}</span>`));
  });

  it("includes every story section, realm and lesson story", () => {
    for (const entry of allEntries(map)) expect(html.includes(escapeHtml(entry.title)), entry.title).toBe(true);
    expect(map.nightSchool).toBeTruthy();
    for (const realm of map.realms) {
      expect(html.includes(escapeHtml(realm.name)), realm.name).toBe(true);
      expect(html.includes(escapeHtml(realm.title)), realm.title).toBe(true);
    }
    const lessons = map.realms.flatMap(realm => realm.lessons);
    expect(lessons.length).toBeGreaterThan(300);
    expect(html.match(/<details class="lesson"/g)).toHaveLength(lessons.length);
    for (const lesson of lessons) expect(html.includes("</b> " + escapeHtml(lesson.title) + "</summary>"), lesson.title).toBe(true);
  });

  it("links every page directly from contents and in both directions in reading order", () => {
    const reading = pages.slice(1);
    const chapters = reading.filter(([path]) => path.includes("/chapter-"));
    expect(chapters.map(([path]) => path)).toEqual(map.chapters.map(entry => "docs/story/chapter-" + entry.id + ".html"));
    chapters.forEach(([, page], i) => {
      expect(page.match(/<article /g)).toHaveLength(1);
      expect(page).toContain("<h1>" + escapeHtml(map.chapters[i].title) + "</h1>");
    });
    const realms = reading.filter(([path]) => path.includes("/realm-"));
    expect(realms).toHaveLength(map.realms.length);
    realms.forEach(([, page], i) => {
      expect(page).toContain("<h1>" + escapeHtml(map.realms[i].name) + "</h1>");
      expect(page.match(/<details class="lesson"/g)).toHaveLength(map.realms[i].lessons.length);
    });
    reading.forEach(([path, page], i) => {
      expect(files[contents]).toContain('href="' + path.slice("docs/".length) + '"');
      expect(page).toContain('href="../story.html#contents"');
      for (const [rel, next] of [["prev", reading[i - 1]], ["next", reading[i + 1]]] as const) {
        expect(page.match(new RegExp('rel="' + rel + '" href="([^"]+)"'))?.[1]).toBe(next?.[0].split("/").pop());
      }
    });
  });

  it("resolves every anchor, shared resource and illustration relative to its page", () => {
    let paintings = 0;
    for (const [path, page] of pages) {
      const ids = [...page.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]);
      expect(new Set(ids).size, path).toBe(ids.length);
      for (const [, link] of page.matchAll(/(?:href|src)="([^"]+)"/g)) {
        const [file, id] = link.split("#");
        const target = file ? join(dirname(path), file) : path;
        if (target.startsWith("public/art/starfall/")) {
          expect(existsSync(join(root, target)), target).toBe(true);
          paintings++;
          continue;
        }
        expect(target in files, path + " → " + link).toBe(true);
        if (id) expect(files[target].includes('id="' + id + '"'), path + " → " + link).toBe(true);
      }
    }
    expect(paintings).toBeGreaterThan(40);
  });

  it("indexes every entry once, keeps endings separate and links to the correct page", () => {
    const rows = JSON.parse(files["docs/story/search.js"].replace(/^window\.starfallIndex = /, "").trim().slice(0, -1)) as
      { href: string; opening: string; ending: string; title: string }[];
    const lessons = map.realms.flatMap(realm => realm.lessons);
    expect(new Set(rows.map(row => row.href)).size).toBe(rows.length);
    expect(rows).toHaveLength(allEntries(map).length + map.realms.length + lessons.length);
    for (const row of rows) {
      const [file, id] = row.href.split("#");
      expect(files["docs/story/" + file].includes('id="' + id + '"'), row.href).toBe(true);
    }
    for (const item of [map.chapters[1], map.nightSchool, lessons[0]]) {
      const row = rows.find(row => row.title === item.title)!;
      expect(row.opening).toContain(item.scenes[0].text);
      expect(row.opening).not.toContain(item.outcomes[0].text);
      expect(row.ending).toContain(item.outcomes[0].text);
    }
    for (const shore of SHORES) {
      if ("clue" in shore) expect(files["docs/story/search.js"]).not.toContain(shore.clue.prompt);
    }
  });

  it("never prints source paths, raw ids, lesson links, puzzle answers or developer jargon", () => {
    const text = visibleText(html);
    expect(html.match(/src\/|\.tsx?\b|\.json\b|atlas:|realm:|tea:|expedition:|lesson-[a-z]/)?.[0]).toBeUndefined();
    expect(text.match(/\bnpm\b|\bJSON\b|\bID\b|\bsources?\b:|story-map|vitest/i)?.[0]).toBeUndefined();
    const leaks = (texts: string[]) => texts.filter(item => html.includes(escapeHtml(item)));
    expect(leaks(allEntries(map).flatMap(entry => entry.sources))).toEqual([]);
    expect(leaks(CHAPTERS.map(chapter => chapter.lesson))).toEqual([]);
    expect(leaks(SHORES.flatMap(shore => "clue" in shore ? [shore.clue.prompt, shore.clue.finding, shore.example] : []))).toEqual([]);
  });

  it("folds endings behind spoiler toggles and offers accessible search", () => {
    expect(html).toContain('<details class="spoil"><summary>Continue the story');
    const keeper = map.chapters.find(chapter => chapter.id === "keeper")!;
    const start = html.indexOf('<article class="entry chapter" id="the-seat-by-the-window"');
    expect(start).toBeGreaterThan(-1);
    const article = html.slice(start, html.indexOf("</article>", start));
    expect(article.indexOf('<details class="spoil">')).toBeGreaterThan(-1);
    expect(article.indexOf('<details class="spoil">')).toBeLessThan(article.indexOf(escapeHtml(keeper.outcomes[0].text)));
    expect(html).toContain('<label for="q" class="vh">Search the story</label>');
    expect(html).toContain('role="status" aria-live="polite"');
    expect(html).toContain('id="spoil" class="js-only" aria-pressed="false"');
  });

  it("escapes every story string", () => {
    const hostile = '<img src=x onerror="alert(1)"> & \'quote\'';
    const tampered = structuredClone(map);
    tampered.chapters[0].title = hostile;
    tampered.chapters[0].scenes[0].text = hostile;
    tampered.realms[0].lessons[0].title = hostile;
    tampered.cottage[0].characters = [hostile];
    const changed = storyPages(tampered);
    expect(Object.keys(changed)).toEqual(Object.keys(files));
    const out = Object.values(changed).join("\n");
    expect(out).not.toContain(hostile);
    expect(out).not.toContain("<img src=x");
    expect(out).toContain(escapeHtml(hostile));
  });
});
