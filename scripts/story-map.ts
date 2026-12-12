import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { buildStoryMap, type StoryMap } from "./story-map-data";
import { storyPages } from "./story-map-html";
import { atlasMarkdown, campaignMarkdown, chapterMarkdown, realmMarkdown } from "./story-map-markdown";

const repositoryRoot = fileURLToPath(new URL("..", import.meta.url));

const help = `Starfall story reference (contains spoilers)

  npm run story
  npm run --silent story -- --chapter stars [--json]
  npm run --silent story -- --realm "Matter & light" [--json]
  npm run --silent story -- --json
  npm run story:write
  npm run story:check

--chapter selects a campaign ID and its related side stories.
--realm selects the Atlas realm name and includes all its playable lesson IDs.
Realm names are case-insensitive and may also be written as slugs.
--json prints the full reference when no scope is selected.
--write generates the illustrated HTML edition and both Markdown references and --check checks them for drift.
`;

export function storyDocuments(map: StoryMap): Record<string, string> {
  return {
    "docs/08-starfall-story.md": campaignMarkdown(map),
    "docs/09-atlas-stories.md": atlasMarkdown(map),
    ...storyPages(map),
  };
}

export function syncStoryDocuments(root: string, documents: Record<string, string>, mode: "write" | "check") {
  const drift: string[] = [];
  for (const [path, expected] of Object.entries(documents)) {
    const file = join(root, path);
    if (mode === "write") {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, expected);
    } else {
      // A missing generated file is drift as well.
      const actual = readFileSyncIfPresent(file);
      if (actual !== expected) drift.push(path);
    }
  }
  // Only retire obsolete pages bearing our generator mark. Never prune unrelated files.
  const directory = join(root, "docs/story");
  if ("docs/story.html" in documents && existsSync(directory)) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = "docs/story/" + entry.name;
      if (!entry.isFile() || path in documents || !/^[a-z0-9-]+\.html$/.test(entry.name)) continue;
      const file = join(root, path);
      if (!readFileSync(file, "utf8").includes('<meta name="generator" content="Asterweave storybook">')) continue;
      if (mode === "write") unlinkSync(file);
      else drift.push(path);
    }
  }
  return drift;
}

function readFileSyncIfPresent(file: string) {
  try {
    return readFileSync(file, "utf8");
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return undefined;
    throw error;
  }
}

function realmKey(value: string) {
  return value.toLowerCase().trim().replace(/^realm:/, "").replaceAll("&", "and")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function run(args: string[]) {
  const { values } = parseArgs({
    args,
    options: {
      chapter: { type: "string" },
      realm: { type: "string" },
      json: { type: "boolean" },
      write: { type: "boolean" },
      check: { type: "boolean" },
      help: { type: "boolean", short: "h" },
    },
  });
  if (values.help) {
    process.stdout.write(help);
    return 0;
  }
  if (values.chapter !== undefined && values.realm !== undefined) throw new Error("Choose one of --chapter or --realm.");
  if (values.write && values.check) throw new Error("Choose one of --write or --check.");
  if ((values.write || values.check) && (values.chapter !== undefined || values.realm !== undefined || values.json)) {
    throw new Error("--write and --check apply to both Markdown references.");
  }

  const map = buildStoryMap(repositoryRoot);
  if (values.write || values.check) {
    const documents = storyDocuments(map);
    const drift = syncStoryDocuments(repositoryRoot, documents, values.write ? "write" : "check");
    if (drift.length) {
      process.stderr.write("Story reference is out of date in " + drift.join(", ") + ". Run npm run story:write.\n");
      return 1;
    }
    process.stdout.write((values.write ? "Wrote " : "Checked ") + Object.keys(documents).join(", ") + "\n");
    return 0;
  }

  if (values.chapter !== undefined) {
    const key = values.chapter.toLowerCase().trim();
    const chapter = map.chapters.find(item => item.id === key);
    if (!chapter) throw new Error("Unknown chapter " + JSON.stringify(values.chapter) + ". Use " + map.chapters.map(item => item.id).join(", ") + ".");
    const related = [...map.letters, ...map.shores, ...map.vaults, ...map.multiplayer, map.homecoming, map.works, map.nightSchool]
      .filter(item => chapter.storyLinks.some(link => link.id === item.id) || item.storyLinks.some(link => link.id === chapter.id));
    const origins = key === "pier" || key === "keeper" ? map.origins : [];
    process.stdout.write(values.json ? json({ chapter, origins, related }) : chapterMarkdown(chapter, [...origins, ...related]));
    return 0;
  }
  if (values.realm !== undefined) {
    const key = realmKey(values.realm);
    const realm = map.realms.find(item => realmKey(item.name) === key);
    if (!realm) throw new Error("Unknown realm " + JSON.stringify(values.realm) + ". Use " + map.realms.map(item => item.name).join(", ") + ".");
    process.stdout.write(values.json ? json({ realm }) : realmMarkdown(realm));
    return 0;
  }
  process.stdout.write(values.json ? json(map) : campaignMarkdown(map));
  return 0;
}

function json(value: object) {
  return JSON.stringify({ spoilers: true, ...value }, null, 2) + "\n";
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = run(process.argv.slice(2));
  } catch (error) {
    process.stderr.write((error instanceof Error ? error.message : String(error)) + "\n");
    process.exitCode = 2;
  }
}
