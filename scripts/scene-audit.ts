import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { CHAPTERS } from "../src/contracts/starfall";
import { WAYFARER_FAMILIARS, WAYFARER_TOOLS } from "../src/contracts/avatar";
import { REALM_ARCS } from "../src/contracts/realm-arcs";
import { SHORES } from "../src/contracts/far-shores";
import { LETTERS } from "../src/contracts/shore-tales";
import { VAULTS } from "../src/contracts/passages";
import { bookGuides, bookPlaces } from "../src/contracts/storybook";
import { CRITTER_SPECIES } from "../src/components/world/companion-brain";
import { FOE_NAMES } from "../src/components/world/battle/battle-types";
import { guidePlaces } from "../src/components/world/starfall/guide-places";
import { portraitSrc } from "../src/components/world/starfall/story-performance";
import { STORY_ATMOSPHERE_CATALOG as catalog } from "../src/components/world/starfall/story-atmosphere-catalog";
import { waterAreas } from "../src/components/world/starfall/story-water";

const root = fileURLToPath(new URL("../public/", import.meta.url));
function image(path: string) {
  const data = readFileSync(join(root, path));
  if (data.toString("ascii", 0, 4) !== "RIFF" || data.toString("ascii", 8, 12) !== "WEBP" || data.readUInt32LE(4) + 8 !== data.length) {
    throw new Error("Invalid or incomplete WebP " + path);
  }
  switch (data.toString("ascii", 12, 16)) {
    case "VP8 ": return [data.readUInt16LE(26) & 16383, data.readUInt16LE(28) & 16383];
    case "VP8X": return [1 + data.readUIntLE(24, 3), 1 + data.readUIntLE(27, 3)];
    case "VP8L": return [1 + (data.readUInt32LE(21) & 16383), 1 + ((data.readUInt32LE(21) >>> 14) & 16383)];
    default: throw new Error("Unsupported image format " + path);
  }
}

export function inspectScenes() {
  const roles = [...CHAPTERS, ...SHORES, ...LETTERS, ...Object.values(VAULTS), ...Object.values(REALM_ARCS)];
  const speakers = new Set(CRITTER_SPECIES);
  const plates = new Set(Object.keys(catalog));
  for (const { title, art, npc } of roles) {
    if (!plates.has(art) || !speakers.has(npc)) throw new Error("Missing art or guide for " + title);
  }
  for (const place of bookPlaces) {
    if (!plates.has("places/" + place)) throw new Error("Missing classroom setting " + place);
  }
  const guides = WAYFARER_FAMILIARS.map(({ id, art }) => {
    if (!speakers.has(id) || !bookGuides.includes(id) || !plates.has(guidePlaces[id])) {
      throw new Error("Missing character, class guide or setting for " + id);
    }
    image(art);
    const portraits = (["listen", "think", "care", "joy"] as const).map(mood => portraitSrc(id, mood));
    for (const path of portraits) {
      const [w, h] = image(path);
      if (w !== h || w < 80) throw new Error("Unusable painted portrait " + path);
    }
    return { id, conversation: guidePlaces[id], portraits };
  });
  for (const key of Object.keys(waterAreas)) if (!plates.has(key)) throw new Error("Orphaned water placement " + key);
  image("art/starfall/arena/pool.webp");
  for (const actor of [...Object.keys(FOE_NAMES), ...WAYFARER_TOOLS.map(tool => tool.id)]) {
    const [width, height] = image("art/starfall/arena/" + actor + ".webp");
    if (width !== 1920 || height !== 1280) throw new Error("Expected 24 square battle poses for " + actor);
  }
  for (const foe of Object.keys(FOE_NAMES)) for (const size of [450, 1350]) image("art/starfall/tableaux/" + foe + "-" + size + ".webp");
  const scenes = Object.entries(catalog).map(([key, spec]) => {
    const file = "art/starfall/" + key + ".webp";
    const [width, height] = image(file);
    const aspect = key === "tree" ? 0.8 : key === "places/island" ? 1 : 1.5;
    if (width < 600 || Math.abs(width / height - aspect) > 0.002) throw new Error("Check crop and layer alignment for " + key);
    const layers = spec.layers.map(layer => layer.kind);
    if (spec.key !== key || layers.length < 2) throw new Error("Incomplete scene " + key);
    const water = waterAreas[key] ?? [];
    if (layers.includes("waterShimmer") !== (water.length > 0)) throw new Error("Check visible water for " + key);
    for (const [left, right, top, bottom] of water) {
      if (!(left >= 0 && right <= 100 && top >= 0 && bottom <= 100 && right - left >= 4 && bottom - top >= 3)) {
        throw new Error("Unsafe water area on " + key);
      }
    }
    return { key, file, width, height, palette: spec.palette, layers, water,
      appearances: roles.filter(role => role.art === key).map(({ title, npc }) => ({ title, npc })) };
  });
  return { scenes, guides };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({ options: { json: { type: "boolean" }, scene: { type: "string" } } });
  const { scenes, guides } = inspectScenes();
  const selected = values.scene === undefined ? scenes : scenes.filter(scene => scene.key === values.scene);
  if (!selected.length) throw new Error("Unknown scene " + values.scene);
  if (values.json || values.scene) console.log(JSON.stringify({ scenes: selected, guides }, null, 2));
  else console.log(scenes.length + " paintings, " + scenes.filter(item => item.water.length).length +
    " water placements, " + guides.length + " guides and " + Object.keys(FOE_NAMES).length + " battle fallbacks checked.");
}
