import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { buildStoryMap, type StoryMap } from "../scripts/story-map-data";
import { storyDocuments, syncStoryDocuments } from "../scripts/story-map";
import { atlasQuest } from "../src/contracts/atlas-quests";
import { SHORES } from "../src/contracts/far-shores";
import { crossings } from "../src/contracts/ferry-ledger";
import { REALM_ARCS } from "../src/contracts/realm-arcs";
import { CHAPTERS } from "../src/contracts/starfall";
import { atlasLessons } from "../src/domain/atlas-library";

const root = fileURLToPath(new URL("..", import.meta.url));

function cli(...args: string[]) {
  return spawnSync(process.execPath, ["--import", "tsx", "scripts/story-map.ts", ...args], {
    cwd: root,
    encoding: "utf8",
  });
}

describe("story reference", () => {
  let map: StoryMap;

  beforeAll(() => {
    map = buildStoryMap(root);
  });

  it("covers the live campaign and every playable Atlas lesson with its authored quest", () => {
    expect(map.chapters.map(chapter => chapter.id)).toEqual(CHAPTERS.map(chapter => chapter.id));
    expect(map.realms).toHaveLength(31);
    expect(map.realms.map(realm => realm.name).sort()).toEqual(Object.keys(REALM_ARCS).sort());

    const lessons = map.realms.flatMap(realm => realm.lessons);
    expect(lessons.map(lesson => lesson.id).sort()).toEqual(
      atlasLessons.filter(lesson => lesson.count > 0).map(lesson => "atlas:" + lesson.id).sort(),
    );
    for (const lesson of lessons) {
      const quest = atlasQuest(lesson.id);
      expect(lesson.scenes[0].text).toBe(quest?.task);
      expect(lesson.outcomes[0].text).toBe(quest?.outcome);
      expect(lesson.sources).toContain("src/domain/atlas-data.json#lessons");
    }
    expect(map.crossing.choices.map(choice => choice.outcome)).toEqual(crossings.map(parcel => parcel.delivered));
    expect(map.crossing.scenes.map(scene => scene.label)).toEqual([
      "No Atlas realms complete", "At 1 completed Atlas realm", "At 3 completed Atlas realms",
      "At 8 completed Atlas realms", "At 16 completed Atlas realms", "Every Atlas realm complete",
    ]);
  });

  const privateFields = /"(?:answer|correct|questions|profile|userId|firstWinAt)":/;

  it("prints stable scoped chapter JSON with linked stories", () => {
    const chapter = cli("--chapter", "stars", "--json");
    expect(chapter.stderr).toBe("");
    expect(chapter.status).toBe(0);
    expect(chapter.stdout).toBe(cli("--chapter=stars", "--json").stdout);
    const parsed = JSON.parse(chapter.stdout);
    expect(parsed).toMatchObject({
      spoilers: true,
      chapter: {
        id: "stars", characters: ["Bramble", "Astral Stag"],
        prerequisites: [{ kind: "story", ids: ["pier", "keeper", "bells", "wings", "crown", "tides"] }],
        teaching: { summary: "Binary and loops", guide: "Learn first" },
      },
    });
    expect(parsed).not.toHaveProperty("realms");
    expect(parsed.related).toContainEqual(expect.objectContaining({ id: SHORES[1].id, choices: expect.arrayContaining([
      expect.objectContaining(SHORES[1].choices[0]),
    ]) }));
    expect(parsed.related).toContainEqual(expect.objectContaining({ id: "expedition:ferry" }));

    expect(chapter.stdout).not.toMatch(privateFields);
  });

  it("prints stable scoped realm JSON with linked lessons", () => {
    const realm = cli("--realm", "matter-and-light", "--json");
    expect(realm.stderr).toBe("");
    expect(realm.status).toBe(0);
    expect(realm.stdout).toBe(cli("--realm", "Matter & light", "--json").stdout);
    const atlas = JSON.parse(realm.stdout);
    expect(atlas).not.toHaveProperty("chapters");
    expect(atlas.realm).toMatchObject({ id: "realm:Matter & light", name: "Matter & light" });
    expect(atlas.realm.lessons.find((lesson: { id: string }) => lesson.id === "atlas:why-electrons-dont-collapse")).toMatchObject({
      id: "atlas:why-electrons-dont-collapse",
      teaches: expect.any(Array),
      teaching: expect.objectContaining({ guide: "Learn first · Worked example" }),
      storyLinks: expect.arrayContaining([expect.objectContaining({ id: "realm:Matter & light" })]),
    });
    expect(realm.stdout).not.toMatch(privateFields);
  });

  it("reports invalid scopes or conflicting output options", () => {
    expect(cli("--realm", "missing")).toMatchObject({ status: 2, stderr: expect.stringContaining("Unknown realm") });
    expect(cli("--chapter", "stars", "--check")).toMatchObject({ status: 2, stderr: expect.stringContaining("both Markdown references") });
  });

  it("checks the committed reader and both Markdown references against runtime canon", () => {
    const result = cli("--check");
    expect(result).toMatchObject({ status: 0, stderr: "", stdout: expect.stringContaining("Checked docs/08-starfall-story.md, docs/09-atlas-stories.md") });
  });

  it("detects missing and edited files and leaves them alone in check mode", () => {
    const temporaryRoot = mkdtempSync(join(tmpdir(), "story-map-"));
    const campaign = "docs/08-starfall-story.md";
    const page = "docs/story/chapter-stars.html";
    const stale = "docs/story/retired.html";
    const unrelated = "docs/story/notes.html";
    const docs = storyDocuments(map);
    try {
      expect(syncStoryDocuments(temporaryRoot, docs, "check")).toEqual(Object.keys(docs));
      syncStoryDocuments(temporaryRoot, docs, "write");
      expect(syncStoryDocuments(temporaryRoot, docs, "check")).toEqual([]);
      writeFileSync(join(temporaryRoot, campaign), "Edited by hand\n");
      writeFileSync(join(temporaryRoot, stale), docs[page]);
      writeFileSync(join(temporaryRoot, unrelated), "Personal notes");
      rmSync(join(temporaryRoot, page));
      writeFileSync(join(temporaryRoot, "docs/story/search.js"), "");
      expect(syncStoryDocuments(temporaryRoot, docs, "check")).toEqual([campaign, page, "docs/story/search.js", stale]);
      expect(existsSync(join(temporaryRoot, page))).toBe(false);
      expect(readFileSync(join(temporaryRoot, stale), "utf8")).toBe(docs[page]);
      expect(readFileSync(join(temporaryRoot, campaign), "utf8")).toBe("Edited by hand\n");
      syncStoryDocuments(temporaryRoot, docs, "write");
      expect(syncStoryDocuments(temporaryRoot, docs, "check")).toEqual([]);
      expect(existsSync(join(temporaryRoot, stale))).toBe(false);
      expect(readFileSync(join(temporaryRoot, unrelated), "utf8")).toBe("Personal notes");
    } finally {
      rmSync(temporaryRoot, { recursive: true, force: true });
    }
  });
});
