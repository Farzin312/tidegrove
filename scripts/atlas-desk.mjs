import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const types = ["expression", "multi_step", "written", "numeric"];
const clean = text => text?.replace(/\s+/g, " ").trim();
const digest = input => createHash("sha256").update(input).digest("hex");

// These references describe a real workshop and a graph in memory. Neither
// exercise needs controls from the original player.
const independent = new Set(["i2c-open-drain-bus-written-2", "garbage-collection-written-2"]);

function part(item, nested = false) {
  const base = nested ? { id: item.id, prompt: clean(item.prompt), note: clean(item.explanation) } : { id: "single", prompt: "" };
  if (item.kind === "expression") return {
    ...base, kind: item.kind, formula: item.expression, variables: item.variables, tolerance: item.relativeTolerance,
  };
  if (item.kind === "numeric") return {
    ...base, kind: item.kind, unit: item.unit, units: item.acceptUnits, tolerance: item.tolerance,
    answer: item.answer, carry: item.carry,
  };
  if (item.kind === "choice") {
    const index = item.options.findIndex(row => row.id === item.answerId);
    const choices = item.options.map(row => clean(row.label));
    if (index < 0 || new Set(choices).size !== choices.length) throw new Error("Invalid desk choice " + item.id);
    return { ...base, kind: item.kind, choices, answer: choices[index] };
  }
  throw new Error("Unexpected study desk part " + item.kind);
}

function exercise(item) {
  // The second sentence refers to a separate lab and adds no constraint.
  const prompt = item.id === "memory-mapped-register-expression-2" ? item.prompt.split(". This continuous-domain")[0] + "." : item.prompt;
  const common = {
    id: item.id, kind: item.kind, level: item.difficulty,
    prompt: clean(prompt), note: clean(item.explanation),
  };
  if (item.kind === "written") return {
    ...common, parts: [], example: clean(item.modelAnswer), criteria: item.rubric.map(row => clean(row.label)),
  };
  return { ...common, parts: item.kind === "multi_step" ? item.parts.map(p => part(p, true)) : [part(item)] };
}

export function writeStudyDesk({ file, sourceCommit, releaseId, bridges, lessonIds, unsafe, needsScreen, exact, checkOnly }) {
  const ids = new Set();
  const lessons = {};
  const counts = Object.fromEntries(types.map(kind => [kind, 0]));
  for (const lesson of bridges) {
    if (!lessonIds.has(lesson.id)) continue;
    const cards = [];
    for (const item of lesson.practiceBank ?? []) {
      if (!types.includes(item.kind)) continue;
      // Exact numbers belong to combat. Here the original precision and alternative units matter.
      if (item.kind === "numeric" && exact(item).ok) continue;
      const card = exercise(item);
      const source = JSON.stringify(card);
      if (unsafe.test(source) || (needsScreen.test(source) && !independent.has(item.id))) {
        throw new Error("Study desk item needs manual review " + item.id);
      }
      if (ids.has(item.id) || !card.prompt || !card.note || !/^[A-Za-z0-9_-]{1,96}$/.test(item.id)) {
        throw new Error("Invalid study desk item " + item.id);
      }
      ids.add(item.id);
      counts[item.kind]++;
      cards.push(card);
    }
    for (const kind of types.slice(0, 3)) {
      if (!cards.some(card => card.kind === kind)) throw new Error("Missing " + kind + " for " + lesson.id);
    }
    lessons[lesson.id] = cards;
  }
  if (Object.keys(lessons).length !== lessonIds.size) throw new Error("Study desk coverage changed.");
  const contentSha256 = digest(JSON.stringify(lessons));
  const provenance = { sourceCommit, releaseId, counts, total: ids.size, contentSha256 };
  const lines = Object.entries(lessons).map(([id, cards]) => JSON.stringify(id) + ":" + JSON.stringify(cards));
  const data = '{"provenance":' + JSON.stringify(provenance) + ',"lessons":{\n' + lines.join(",\n") + "\n}}\n";
  if (checkOnly) {
    if (!existsSync(file) || readFileSync(file, "utf8") !== data) throw new Error("Run node scripts/export-atlas.mjs to update the study desk.");
  } else writeFileSync(file, data);
  console.log("Study desk", ids.size, counts, contentSha256.slice(0, 12));
}
