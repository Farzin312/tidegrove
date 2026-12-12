import { EXPEDITION_MISSIONS } from "../src/contracts/expedition";
import { inquiries, SHORES } from "../src/contracts/far-shores";
import { VAULTS } from "../src/contracts/passages";
import { REALM_ARCS } from "../src/contracts/realm-arcs";
import { GUESTS } from "../src/contracts/remembering-tree";
import { LETTERS } from "../src/contracts/shore-tales";
import { CHAPTERS } from "../src/contracts/starfall";
import type { StoryMap } from "./story-map-data";
import { css, script } from "./story-map-reader";

type Entry = StoryMap["chapters"][number];
type Realm = StoryMap["realms"][number];
type Lesson = Realm["lessons"][number];
type Art = { src: string; shape: "wide" | "square" };
type Item = { entry: Entry; type: string; teach?: string; art?: string };
type Page = { file: string; title: string; items: Item[] };
type Part = { id: string; title: string; intro: string; pages: Page[] };
type Target = { slug: string; title: string; type: string; file: string };
type SearchEntry = { href: string; title: string; label: string; opening: string; ending: string };

const artRoot = "../../public/art/starfall/";

/** Escapes text for HTML element content and quoted attribute values. */
export function escapeHtml(value: unknown) {
  return String(value).replace(/[&<>"']/g, char =>
    char === "&" ? "&amp;" : char === "<" ? "&lt;" : char === ">" ? "&gt;" : char === '"' ? "&quot;" : "&#39;");
}
const esc = escapeHtml;

const wide = (art: string): Art => ({ src: artRoot + art + ".webp", shape: "wide" });
const square = (art: string): Art => ({ src: artRoot + art + ".webp", shape: "square" });
const byId = <T extends { id: string; art: string }>(list: readonly T[], id: string) => list.find(item => item.id === id)?.art;

// Puzzle prompts, findings and worked examples answer the trials, so the reader never prints them.
const puzzleText = new Set<string>([
  ...CHAPTERS.map(chapter => chapter.lesson),
  ...SHORES.flatMap(shore => "clue" in shore ? [shore.clue.prompt, shore.clue.finding, shore.example] : []),
]);

const friendlyLabels: Record<string, string> = {
  "On a win": "When you win",
  Task: "The task",
  "Finale on the last unlit lesson": "Finale",
  "Vault after completing the realm": "The vault",
  "Realm complete": "When the realm is lit",
};
const friendly = (label: string) => friendlyLabels[label] ?? label.replace(/^Seal scene (\d+)$/, "The seal, part $1");

const typeNames: Record<string, string> = {
  chapter: "Chapter", origin: "Origin", letter: "Letter", shore: "Far shore", finale: "Night school", milestone: "Homecoming",
  works: "Ferry Works", passage: "Passage", tea: "Tea", together: "Together", realm: "Realm", lesson: "Lesson story",
};

function slugify(title: string) {
  return title.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "") || "story";
}

const roman = (n: number) => ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"][n - 1] ?? String(n);
const plural = (n: number, one: string, many = one + "s") => n + " " + (n === 1 ? one : many);
const castLine = (names: string[]) => names.length ? `<p class="cast"><span>Cast</span> ${names.map(esc).join(", ")}</p>` : "";

// Keep a combined view in memory for continuity checks, never publish a second copy.
export function storyHtml(map: StoryMap): string {
  return Object.entries(storyPages(map)).filter(([path]) => path.endsWith(".html")).map(([, html]) => html).join("\n");
}

export function storyPages(map: StoryMap): Record<string, string> {
  const nightArt = `<figure class="art wide triptych">${inquiries.map(item =>
    `<img src="${esc(artRoot + item.art + ".webp")}" alt="" loading="lazy" decoding="async" width="200" height="200">`).join("")}</figure>`;
  const section = (id: string, title: string, intro: string, items: Item[]): Part =>
    ({ id, title, intro, pages: [{ file: id + ".html", title, items }] });
  const items = (entries: Entry[], type: string, teach?: string) => entries.map(entry => ({ entry, type, teach }));
  const parts: Part[] = [
    section("origins", "Why you came", "Every wayfarer arrives at Lantern Pier for a reason. Choose one, and it follows you all the way to Nell’s last letter.",
      items(map.origins, "origin")),
    { id: "campaign", title: "The campaign", intro: "", pages: map.chapters.map(entry => ({
      file: "chapter-" + slugify(entry.id) + ".html", title: entry.title, items: [{ entry, type: "chapter", teach: "Skill" }],
    })) },
    section("letters", "Letters from the shore", "Small letters arrive after a chapter is won, each with a keepsake to carry.",
      items(map.letters, "letter")),
    section("shores", "The far shores", "Journeys beyond the lake. Each one ends in a choice that is yours alone.",
      items(map.shores, "shore")),
    section("night-school", "The night school", "Three pieces of a broken slate, found on three shores, fit together at last.",
      [{ entry: map.nightSchool, type: "finale", art: nightArt }]),
    section("homecoming", "Homecoming", "Nell comes home, a first delivery is chosen, and one last letter waits under the Remembering Tree.",
      items([map.homecoming, map.crossing, map.letter], "milestone")),
    section("works", "Ferry Works and the passages", "Beneath the pier and behind old doors, familiar skills return in new places.",
      [...items([map.works], "works", "Skill"), ...items(map.vaults, "passage")]),
    section("cottage", "Tea at Root Cottage", "Clear a passage, pick its pear and invite a friend to tea.",
      items(map.cottage, "tea", "A question to share")),
    section("together", "Together", "Stories for two wayfarers, played side by side.",
      items(map.multiplayer, "together", "Skill")),
    { id: "atlas", title: "The Atlas realms", intro: "", pages: map.realms.map(entry => ({
      file: "realm-" + slugify(entry.name) + ".html", title: entry.name, items: [{ entry, type: "realm" }],
    })) },
  ];
  const pages = parts.flatMap(part => part.pages);
  if (new Set(pages.map(page => page.file)).size !== pages.length) throw new Error("Duplicate story page filename");
  const search: SearchEntry[] = [];
  const index = new Map<string, Target>();
  const slugs = new Set<string>();
  // Letters and shores reuse their lesson's id, so lessons live under their own key.
  const key = (id: string, type: string) => (type === "lesson" ? "lesson|" : "") + id;
  const add = (entry: { id: string; title: string }, type: string, file: string, title = entry.title) => {
    if (index.has(key(entry.id, type))) throw new Error("Duplicate story entry " + entry.id);
    const base = slugify(title).replace(/^(part-|top$|story$|contents|found$|results$|q$|spoil$|print$|book-title)/, "tale-$1");
    let slug = base;
    for (let n = 2; slugs.has(slug); n++) slug = base + "-" + n;
    slugs.add(slug);
    index.set(key(entry.id, type), { slug, title, type, file });
  };
  const find = (id: string, kind = "") => kind === "side-story" || kind === "story"
    ? index.get(id) ?? index.get(key(id, "lesson"))
    : index.get(key(id, "lesson")) ?? index.get(id);
  for (const page of pages) {
    for (const { entry, type } of page.items) add(entry, type, page.file, type === "realm" ? page.title : entry.title);
  }
  for (const realm of map.realms) {
    for (const lesson of realm.lessons) add(lesson, "lesson", index.get(realm.id)!.file);
  }

  const href = (target: Target) => target.file + "#" + target.slug;
  const addSearch = (target: Target, label: string, opening: string, ending: string) => {
    search.push({ href: href(target), title: target.title, label, opening, ending });
  };
  const anchor = (id: string, kind = "") => {
    const target = find(id, kind);
    return target ? `<a href="${href(target)}">${esc(target.title)}</a>` : "";
  };

  const artFor = (entry: { id: string }, type: string): Art | undefined => {
    const id = entry.id;
    if (type === "chapter") return wide(byId(CHAPTERS, id) ?? "pier");
    if (type === "letter") { const art = byId(LETTERS, id); return art ? wide(art) : undefined; }
    if (type === "shore") { const art = byId(SHORES, id); return art ? wide(art) : undefined; }
    if (type === "passage") { const vault = VAULTS[id as keyof typeof VAULTS]; return vault ? wide(vault.art) : undefined; }
    if (type === "tea") { const guest = GUESTS[id.replace(/^tea:/, "") as keyof typeof GUESTS]; return guest ? square("archive/" + guest.art) : undefined; }
    if (type === "together") {
      const mission = id.replace(/^expedition:/, "");
      return mission in EXPEDITION_MISSIONS ? square("together/" + mission) : wide("tableaux/rival-450");
    }
    if (type === "origin") return square("portraits/" + ({ promise: "barnaby-care", repair: "barnaby-think", wonder: "barnaby-joy" }[id] ?? "barnaby-listen"));
    if (id === map.homecoming.id) return wide("places/homecoming");
    if (id === map.crossing.id) return wide("places/island");
    if (id === map.letter.id) return wide("tree");
    if (id === map.works.id) return wide("underpier");
    return undefined;
  };

  const figure = (art: Art | undefined, alt = "") => art
    ? `<figure class="art ${art.shape}"><img src="${esc(art.src)}" alt="${esc(alt)}" loading="lazy" decoding="async" width="${art.shape === "wide" ? 600 : 300}" height="${art.shape === "wide" ? 400 : 300}"></figure>`
    : "";

  const opensLine = (entry: Entry) => entry.prerequisites.map(req => {
    if (req.kind === "concept") return req.ids.length ? `<p class="opens"><span>Builds on</span> ${req.ids.map(esc).join(", ")}</p>` : "";
    const links = req.ids.length <= 4 ? req.ids.map(id => anchor(id, "story")).filter(Boolean) : [];
    return `<p class="opens"><span>How it opens</span> ${esc(req.detail)}${links.length ? " " + links.join(", ") : ""}</p>`;
  }).join("");

  const beatHtml = (beat: { label: string; text: string }, lede = false) => puzzleText.has(beat.text) ? "" :
    `<p class="beat">${esc(friendly(beat.label))}</p><p${lede ? ' class="lede"' : ""}>${esc(beat.text)}</p>`;

  const choicesHtml = (entry: Entry) => entry.choices.length ? `<p class="beat">Choices</p><ol class="choices">${entry.choices.map(choice =>
    `<li><strong>${esc(choice.label)}</strong>${[choice.response, choice.outcome].filter(Boolean).map(text => `<p>${esc(text)}</p>`).join("")}${
      choice.letter ? `<p class="aside"><span>In Nell’s letter</span> ${esc(choice.letter)}</p>` : ""}${
      choice.targetId && find(choice.targetId, "story") ? `<p class="aside"><span>Leads to</span> ${anchor(choice.targetId, "story")}</p>` : ""}</li>`).join("")}</ol>` : "";

  const relatedHtml = (entry: Entry, self: string) => {
    const seen = new Set([self]);
    const targets = entry.storyLinks.flatMap(link => {
      const target = find(link.id, link.kind);
      if (!target || seen.has(target.slug)) return [];
      seen.add(target.slug);
      return [target];
    }).sort((a, b) => Number(a.type === "lesson") - Number(b.type === "lesson")).slice(0, 8);
    return targets.length ? `<p class="related"><span>Related</span> ${targets.map(target =>
      `<a href="${href(target)}">${esc(target.title)}</a> <small>${esc(typeNames[target.type] ?? "Story")}</small>`).join(" · ")}</p>` : "";
  };

  const entryHtml = (entry: Entry, type: string, kicker: string, opts: { teach?: string; extra?: string; art?: string } = {}) => {
    const target = index.get(key(entry.id, type))!;
    const [first, ...rest] = entry.scenes.filter(beat => !puzzleText.has(beat.text));
    const more = rest.map(beat => beatHtml(beat)).join("") + choicesHtml(entry) + entry.outcomes.map(beat => beatHtml(beat)).join("");
    const art = opts.art ?? figure(artFor(entry, type));
    const heading = type === "chapter" || type === "realm" ? "h1" : "h2";
    const visible = [first?.text, ...entry.characters, ...entry.prerequisites.map(req => req.detail), opts.teach && entry.teaching?.summary];
    const ending = [...rest, ...entry.outcomes].filter(beat => !puzzleText.has(beat.text)).map(beat => beat.text);
    addSearch(target, kicker, visible.filter(Boolean).join(" "), [...ending,
      ...entry.choices.flatMap(choice => [choice.label, choice.response, choice.outcome, choice.letter])].filter(Boolean).join(" "));
    return `<article class="entry ${type}${art ? "" : " bare"}" id="${esc(target.slug)}">
<header><p class="kicker">${esc(kicker)}</p><${heading}>${esc(target.title)}</${heading}>${castLine(entry.characters)}</header>${art}
<div class="body">${opensLine(entry)}${first ? beatHtml(first, true) : ""}${more ? `<details class="spoil"><summary>Continue the story <small>spoilers</small></summary>${more}</details>` : ""}${
      entry.teaching && opts.teach ? `<p class="teach"><span>${esc(opts.teach)}</span> ${esc(entry.teaching.summary)}</p>` : ""}${relatedHtml(entry, target.slug)}${opts.extra ?? ""}</div></article>`;
  };

  const lessonHtml = (lesson: Lesson, n: number, realm: string) => {
    const target = index.get(key(lesson.id, "lesson"))!;
    const task = lesson.scenes.find(beat => !puzzleText.has(beat.text));
    const win = lesson.outcomes.find(beat => !puzzleText.has(beat.text));
    const steps = (kind: string, label: string) => {
      const links = lesson.storyLinks.filter(link => link.kind === kind && link.id !== lesson.id).map(link => anchor(link.id)).filter(Boolean);
      return links.length ? `<span>${label}</span> ${links.join(" · ")}` : "";
    };
    const path = [steps("before", "Read first"), steps("after", "Read next")].filter(Boolean).join(" ");
    const teaches = lesson.teaches.filter(item => item !== lesson.title).join(" · ");
    addSearch(target, "Lesson " + n + " · " + realm, [task?.text, teaches].join(" "), win?.text ?? "");
    return `<details class="lesson" id="${esc(target.slug)}"><summary><b>${n}</b> ${esc(target.title)}</summary><div>${
      task ? `<p>${esc(task.text)}</p>` : ""}${win ? `<details class="spoil"><summary>When the lamp is lit <small>spoilers</small></summary><p class="win">${esc(win.text)}</p></details>` : ""}${
      teaches ? `<p class="aside"><span>Teaches</span> ${esc(teaches)}</p>` : ""}${
      lesson.sideStory && index.has(lesson.sideStory.id) ? `<p class="aside"><span>Side story</span> ${anchor(lesson.sideStory.id, "story")}</p>` : ""}${
      path ? `<p class="aside">${path}</p>` : ""}</div></details>`;
  };

  const realmHtml = (realm: Realm, n: number) => {
    const art = REALM_ARCS[realm.name]?.art;
    const list = `<details class="lessons" open><summary>Lesson stories <small>${realm.lessons.length}</small></summary><div>${
      realm.lessons.map((lesson, i) => lessonHtml(lesson, i + 1, realm.name)).join("\n")}</div></details>`;
    return entryHtml({ ...realm, title: realm.name }, "realm", "Realm " + n + " · " + realm.title,
      { teach: "To ponder", extra: list, art: art ? figure(wide(art)) : "" });
  };

  const chapters = map.chapters.map((chapter, i) =>
    `<li><a href="story/${index.get(chapter.id)!.file}"><b>${i + 1}</b><span>${esc(chapter.title)}</span>${
      chapter.teaching ? `<small>${esc(chapter.teaching.summary)}</small>` : ""}</a></li>`).join("");
  const realms = map.realms.map(realm =>
    `<li><a href="story/${index.get(realm.id)!.file}">${esc(realm.name)} <small>${realm.lessons.length}</small></a></li>`).join("");
  const pier = map.chapters[0];
  const quote = pier?.scenes[0];
  const heroArt = "../public/art/starfall/" + (byId(CHAPTERS, pier?.id ?? "") ?? "pier") + ".webp";
  const contents = `<section class="hero" aria-labelledby="book-title">
<figure class="painting"><img src="${esc(heroArt)}" alt="Painting of Lantern Pier, where the story begins" width="1024" height="683" fetchpriority="high" decoding="async"><figcaption>Lantern Pier, where the story begins</figcaption></figure>
<div class="title-page">
<p class="kicker">An illustrated story in ${plural(parts.length, "part")}</p>
<h1 id="book-title">Starfall</h1>
<p class="sub">The storybook of a ferry, a bell and a seat kept by the window</p>
${quote ? `<blockquote class="quote"><p>${esc(quote.text)}</p><footer>— ${esc(pier.characters[0] ?? "Barnaby")}, at Lantern Pier</footer></blockquote>` : ""}
<nav class="start" aria-label="Start reading"><a href="story/${pages[0].file}">Begin the story →</a><a href="#campaign">Chapters</a><a href="#atlas">Atlas realms</a></nav>
</div>
</section>
<nav class="contents" id="contents" aria-labelledby="contents-title">
<h2 id="contents-title">Contents</h2>
<p class="note">Read in order or choose a part. Endings stay folded until you reveal them.</p>
<ol class="parts">${parts.map((part, i) => {
    const link = part.id === "campaign" || part.id === "atlas" ? "#" + part.id : "story/" + part.pages[0].file;
    const count = part.pages.reduce((n, page) => n + page.items.length, 0);
    return `<li><a href="${link}"><b>${roman(i + 1)}</b><span>${esc(part.title)}</span><small>${count}</small></a></li>`;
  }).join("")}</ol>
</nav>
<nav class="contents" id="campaign" aria-label="Chapters"><h2>Campaign chapters</h2><ol class="chapters">${chapters}</ol></nav>
<nav class="contents" id="atlas" aria-label="Realms"><h2>The Atlas realms</h2>
<p class="note">${plural(map.realms.length, "realm")} and ${plural(map.realms.reduce((n, realm) => n + realm.lessons.length, 0), "lesson story", "lesson stories")}. Each realm has a guardian, a finale and a vault that opens when every lamp is lit.</p>
<ol class="realm-list">${realms}</ol></nav>`;
  const documents: Record<string, string> = {
    "docs/story.html": bookPage(contents),
    // The hosted edition serves the same token source at this local filename.
    "docs/story/tokens.css": '@import "../../src/styles/tokens.css";\n',
    "docs/story/reader.css": css,
    "docs/story/reader.js": script,
  };
  const neighbour = (page: Page | undefined, rel: "prev" | "next") => page
    ? `<a rel="${rel}" href="${page.file}"><small>${rel === "prev" ? "← Previous" : "Next →"}</small>${esc(page.title)}</a>` : "";
  let position = 0;
  parts.forEach((part, partIndex) => {
    part.pages.forEach((page, i) => {
      const directory = part.id === "campaign" || part.id === "atlas";
      const back = directory ? part.id : "contents";
      const byline = `Part ${roman(partIndex + 1)}${directory ? " · " + part.title + " · " + (i + 1) + " of " + part.pages.length : ""}`;
      const jumps = page.items.length > 1 ? `<nav class="jumps" aria-label="On this page">${page.items.map(({ entry }) =>
        `<a href="#${index.get(entry.id)!.slug}">${esc(entry.title)}</a>`).join("")}</nav>` : "";
      const body = page.items.map(({ entry, type, teach, art }) => type === "realm"
        ? realmHtml(map.realms[i], i + 1)
        : entryHtml(entry, type, type === "chapter" ? "Chapter " + (i + 1) : typeNames[type], { teach, art })).join("\n");
      const section = `<header class="part-head"><p class="kicker"><a href="../story.html#${back}">${esc(byline)}</a></p>
${directory ? "" : `<h1>${esc(page.title)}</h1><p>${esc(part.intro)}</p>`}</header>
${jumps}
${body}
<nav class="pager" aria-label="Reading order">${neighbour(pages[position - 1], "prev")}<a href="../story.html#contents">Contents</a>${neighbour(pages[position + 1], "next")}</nav>`;
      documents["docs/story/" + page.file] = bookPage(section, page.title);
      position++;
    });
  });
  // Classic scripts work on file: URLs. Keep this separate so normal reading never loads the full index.
  documents["docs/story/search.js"] = "window.starfallIndex = " + JSON.stringify(search).replaceAll("<", "\\u003c") + ";\n";
  return documents;
}

function bookPage(body: string, title?: string) {
  const folder = title === undefined ? "story/" : "";
  const home = title === undefined ? "" : "../story.html";
  return `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="generator" content="Asterweave storybook">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${title === undefined ? "" : esc(title) + " · "}Starfall · An Asterweave storybook</title>
<link rel="stylesheet" href="${folder}tokens.css">
<link rel="stylesheet" href="${folder}reader.css">
<script defer src="${folder}reader.js" data-folder="${folder}"></script>
</head>
<body id="top">
<a class="skip" href="#story">Skip to the story</a>
<header class="bar">
<a class="brand" href="${home}#top">Starfall</a>
<a href="${home}#contents">Contents</a>
<div class="find js-only"><label for="q" class="vh">Search the story</label><input id="q" type="search" placeholder="Search the whole book" autocomplete="off" spellcheck="false" aria-describedby="found" aria-controls="results"></div>
<button type="button" id="spoil" class="js-only" aria-pressed="false">Reveal endings</button>
<button type="button" id="print" class="js-only" title="Print this page including endings">Print</button>
</header>
<main id="story">
<p id="found" class="found" role="status" aria-live="polite"></p>
<ol id="results" hidden></ol>
<div class="reading">
${body}
</div>
</main>
<footer class="colophon"><p>Starfall · The storybook. Every scene here comes from the playable game.</p></footer>
</body>
</html>
`;
}
