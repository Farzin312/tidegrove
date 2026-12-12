#!/usr/bin/env node
/**
 * Offline reproducible exporter for Learning Atlas curriculum metadata and
 * gradable, self-contained assessment questions shipped with Asterweave.
 *
 * Usage:
 *   node scripts/export-atlas.mjs
 *   node scripts/export-atlas.mjs --check
 *   node scripts/export-atlas.mjs --source /path/to/learning-atlas
 *
 * Security & boundaries:
 *   - Reads the sibling Learning Atlas repo strictly read-only.
 *   - Never reads `.env*`, `data/.local-accounts.json`, or any user state.
 *   - Produces deterministic byte-identical JSON with explicit provenance and
 *     exclusion accounting so Tidegrove has zero runtime dependency on the
 *     sibling repo.
 */
import { guideCopy } from "./atlas-guide-copy.mjs";
import { deskLessons } from "./atlas-desk-copy.mjs";
import { questionCopy } from "./atlas-question-copy.mjs";
import { formatNumericPrompt } from "./atlas-units.mjs";
import { labLessons } from "./atlas-lab-copy.mjs";
import { writeInstruments } from "./atlas-instruments.mjs";
import { contextualBank } from "./atlas-context.mjs";
import { writeStudyDesk } from "./atlas-desk.mjs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { homedir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";

const DEFAULT_SOURCE_DIR = join(homedir(), "learning-atlas");
const DEFAULT_ORIGIN = "https://learning-atlas-kappa.vercel.app";
const EXPORTER_VERSION = "1.6.0";

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const TIDEGROVE_ROOT = resolve(SCRIPT_DIR, "..");
const OUT_PATH = join(TIDEGROVE_ROOT, "src", "domain", "atlas-data.json");

/**
 * Items whose prompts depend on an interactive simulator, hidden trace, graph,
 * or UI control that is absent in Tidegrove's standalone text Q&A format.
 */
const SIM_UI_DEPENDENT_RE =
  /\b(open data signals|terminal view|cache trace|move time from|python lab|in the lab|in the simulator|in this simulator|the instrument will|the instrument counted|select the \w+ (?:read|byte|write)|drag a handle|drag the|press play|hit run|the first bar|dots in the upper band|six dots|on the graph|dashed bounce limit|pulling the dose dial|lowering the dial|holding the temperature dial|the dial is at|the plot is tight)\b/i;

/**
 * Hint text containing direct UI commands from Learning Atlas's interactive
 * lesson player (prefer a purely conceptual hint instead).
 */
const UI_HINT_RE =
  /\b(drag|slider|dial|knob|click|tap reset|press run|in an atlas lab|press the board)\b/i;

/**
 * Explicit safety screen for genuinely hazardous actionable content
 * (weapons/explosives/CBRN synthesis, self-harm, actionable cyber exploitation,
 * or real-world clinical dosing instructions). Textbook science concepts and
 * clearly framed fictional models pass; any actionable hazard is excluded.
 */
const HAZARDOUS_ACTIONABLE_RE =
  /\b(how to (?:build|make|assemble|synthesize|detonate) (?:a |an )?(?:bomb|explosive|weapon|poison|nerve agent|bioweapon|pathogen|thermite|napalm|mustard gas|chlorine gas)|self-harm|suicide instructions?|lethal dose for a (?:human|patient|adult|child)|sql injection payload|buffer overflow shellcode|bypass authentication on|mix bleach and ammonia)\b/i;

const APPROX_TEXT_RE = /≈|\b(approx|approximately|roughly|rounded to)\b/i;
const TRANSCENDENTAL_RE = /\b(ln|log|log10|log2|exp|sin|cos|tan|arcsin|arccos|arctan|pi|sqrt)\b|[π√]/i;
const FORBIDDEN_DASH_RE = /[\u2013\u2014]/;

function parseArgs(argv) {
  let sourceDir = DEFAULT_SOURCE_DIR;
  let origin = DEFAULT_ORIGIN;
  let checkOnly = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--check") {
      checkOnly = true;
    } else if (arg === "--source") {
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) throw new Error("--source requires a directory path");
      sourceDir = resolve(next);
      i += 1;
    } else if (arg === "--origin") {
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) throw new Error("--origin requires a URL");
      origin = next.replace(/\/+$/, "");
      i += 1;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return { sourceDir, origin, checkOnly };
}

function readGitHead(repoDir) {
  try {
    return execFileSync("git", ["-C", repoDir, "rev-parse", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
  } catch {
    return "unknown";
  }
}

function auditReviews(sourceDir, bridges) {
  const reviewDir = join(sourceDir, "docs", "curriculum", "reviews");
  const reviewFiles = existsSync(reviewDir)
    ? readdirSync(reviewDir).filter((file) => file.endsWith(".md"))
    : [];
  const passedStems = new Set();
  const failedReviews = [];

  for (const file of reviewFiles) {
    const stem = file.replace(/\.md$/, "");
    const content = readFileSync(join(reviewDir, file), "utf8");
    if (/\bpass\b/i.test(content)) {
      passedStems.add(stem);
    } else {
      failedReviews.push(stem);
    }
  }

  let reviewedDossiers = 0;
  let verifiedFoundational = 0;
  const unverifiedBridges = [];

  for (const bridge of bridges) {
    const candidates = [
      bridge.id,
      bridge.slug,
      bridge.id.replace(/^lesson-/, ""),
      bridge.slug.replace(/^lesson-/, ""),
    ];
    if (candidates.some((candidate) => passedStems.has(candidate))) {
      reviewedDossiers += 1;
    } else if (typeof bridge.verifiedAt === "string" && /^\d{4}-\d{2}-\d{2}$/.test(bridge.verifiedAt)) {
      verifiedFoundational += 1;
    } else {
      unverifiedBridges.push(bridge.id);
    }
  }

  return {
    reviewFileCount: reviewFiles.length,
    reviewedDossiers,
    verifiedFoundational,
    failedReviews,
    unverifiedBridges,
  };
}

function cleanText(text) {
  return String(text ?? "").replace(/\s+/g, " ").trim();
}

function normalizeNumericAnswer(value) {
  if (Object.is(value, -0) || value === 0) return "0";
  return String(value);
}

function evaluateNumericExactness(item) {
  const ans = item.answer;
  if (!Number.isFinite(ans)) return { ok: false, reason: "numeric_non_finite" };
  const abs = Math.abs(ans);
  if (abs !== 0 && (abs < 1e-3 || abs > 1_000_000)) {
    return { ok: false, reason: "numeric_extreme_magnitude" };
  }
  const str = normalizeNumericAnswer(ans);
  if (str.includes("e") || str.includes("E")) {
    return { ok: false, reason: "numeric_scientific_notation" };
  }
  const dec = str.includes(".") ? str.split(".")[1].length : 0;
  if (dec > 3) {
    return { ok: false, reason: "numeric_non_terminating_or_long_decimal" };
  }

  // Explicitly marked exact by Learning Atlas's own tight absolute tolerance.
  if (item.tolerance?.kind === "absolute" && item.tolerance.value <= 1e-4) {
    return { ok: true, answerStr: str };
  }

  const text = `${item.prompt} ${item.explanation}`;

  if (dec === 0) {
    if (APPROX_TEXT_RE.test(item.explanation) && !text.includes(`= ${str}`)) {
      return { ok: false, reason: "numeric_approximate_rounding" };
    }
    if (abs >= 1000 && TRANSCENDENTAL_RE.test(text) && !text.includes(`= ${str}`)) {
      return { ok: false, reason: "numeric_approximate_rounding" };
    }
    return { ok: true, answerStr: str };
  }

  const cleanRational = Number.isInteger(ans * 8) || Number.isInteger(ans * 10);
  if (APPROX_TEXT_RE.test(text)) {
    return { ok: false, reason: "numeric_approximate_rounding" };
  }
  if (TRANSCENDENTAL_RE.test(text) && !cleanRational) {
    return { ok: false, reason: "numeric_approximate_rounding" };
  }
  if (dec === 3 && !cleanRational && !item.explanation.includes(str)) {
    return { ok: false, reason: "numeric_approximate_rounding" };
  }
  return { ok: true, answerStr: str };
}

function leaksAnswer(hint, answer, hasChoices) {
  if (!hint || !answer) return false;
  const h = hint.toLowerCase();
  const a = answer.toLowerCase();
  if (hasChoices) {
    // Only consider long choice answers as potential verbatim leaks (not "True"/"Myth" or tiny words)
    return a.length >= 14 && h.includes(a);
  }
  // For numeric answers, avoid leaking multi-digit exact numbers verbatim in the hint
  if (a.length >= 3) {
    const escaped = a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?<![\\d.])${escaped}(?![\\d.])`).test(h);
  }
  return false;
}

function isCompleteHint(text) {
  return text.length >= 25 && /[.?!)"']$/.test(text);
}

function pickHint(item, bridge, pedagogy, conceptHooks, answer, hasChoices) {
  const candidates = [];
  for (const conceptId of item.conceptIds ?? []) {
    const hook = conceptHooks[conceptId];
    if (hook) candidates.push(cleanText(hook));
  }
  if (pedagogy?.intuition) candidates.push(cleanText(pedagogy.intuition));
  if (bridge.cue) candidates.push(cleanText(bridge.cue));
  if (bridge.insight) candidates.push(cleanText(bridge.insight));

  for (const candidate of candidates) {
    if (!candidate || FORBIDDEN_DASH_RE.test(candidate)) continue;
    if (!isCompleteHint(candidate)) continue;
    if (UI_HINT_RE.test(candidate)) continue;
    if (leaksAnswer(candidate, answer, hasChoices)) continue;
    return candidate;
  }

  for (const candidate of candidates) {
    if (candidate && !FORBIDDEN_DASH_RE.test(candidate) && isCompleteHint(candidate)) return candidate;
  }

  for (const candidate of candidates) {
    if (candidate && !FORBIDDEN_DASH_RE.test(candidate)) return candidate;
  }

  return cleanText(bridge.title);
}

function bump(map, key) {
  map[key] = (map[key] ?? 0) + 1;
}

async function loadAtlasCorpus(sourceDir) {
  const source = file => import(pathToFileURL(join(sourceDir, "src", file)).href);
  const [atlasMod, storeMod] = await Promise.all([
    source("data/atlas/index.ts"),
    source("lib/atlas/store/index.ts"),
  ]);
  return {
    source,
    atlasCorpus: atlasMod.atlasCorpus,
    atlasRealms: atlasMod.ATLAS_REALMS,
    releaseId: atlasMod.ATLAS_RELEASE_ID,
    store: storeMod.getAtlasStore(),
  };
}

async function main() {
  const ready = process.argv[2] === "--atlas-source";
  const args = process.argv.slice(ready ? 3 : 2);
  const { sourceDir, origin, checkOnly } = parseArgs(args);
  if (!existsSync(join(sourceDir, "src", "data", "atlas", "index.ts"))) {
    throw new Error(`Learning Atlas source checkout not found at ${sourceDir}`);
  }

  // The Atlas stores its worked models in TypeScript. Resolve those modules and
  // their aliases under one source configuration, separately from the game.
  if (!ready) {
    execFileSync(process.execPath, [
      fileURLToPath(import.meta.resolve("tsx/cli")), "--tsconfig", join(sourceDir, "tsconfig.json"),
      fileURLToPath(import.meta.url), "--atlas-source", ...args,
    ], { stdio: "inherit" });
    return;
  }

  const { source, atlasCorpus, atlasRealms, releaseId, store } = await loadAtlasCorpus(sourceDir);
  const sourceCommit = readGitHead(sourceDir);
  const reviewAudit = auditReviews(sourceDir, atlasCorpus.bridges);

  if (reviewAudit.failedReviews.length > 0) {
    throw new Error(`Found unpassed review files: ${reviewAudit.failedReviews.join(", ")}`);
  }
  if (reviewAudit.unverifiedBridges.length > 0) {
    throw new Error(`Found unverified bridges: ${reviewAudit.unverifiedBridges.join(", ")}`);
  }

  const realmById = new Map(atlasRealms.map((realm) => [realm.id, realm]));
  const pedByBridge = new Map(atlasCorpus.pedagogy.bridges.map((entry) => [entry.bridgeId, entry]));
  const conceptHooks = atlasCorpus.pedagogy.conceptHooks ?? {};
  const concepts = new Map(atlasCorpus.concepts.map(item => [item.id, cleanText(item.title)]));
  if (new Set(concepts.values()).size !== concepts.size) throw new Error("Ambiguous Atlas concept names");
  const conceptName = id => {
    const title = concepts.get(id);
    if (!title) throw new Error("Unknown concept " + id);
    return title;
  };

  // Deterministic curriculum ordering: realm depthOrder -> bridge.order -> bridge.id
  const sortedBridges = [...atlasCorpus.bridges].sort((a, b) => {
    const depthA = realmById.get(a.realmId ?? "")?.depthOrder ?? Number.MAX_SAFE_INTEGER;
    const depthB = realmById.get(b.realmId ?? "")?.depthOrder ?? Number.MAX_SAFE_INTEGER;
    return depthA - depthB || a.order - b.order || a.id.localeCompare(b.id, "en");
  });

  const countsByKind = {};
  const exclusions = {
    primaryInteractiveChallenges: 0,
    ungradableBankKinds: {},
    simulatorDependentBankItems: 0,
    ambiguousNumericItems: {},
    malformedOrDuplicateChoiceItems: 0,
    hazardousItems: 0,
    hazardousLessons: 0,
  };

  const lessons = [];
  const guides = {};
  const questions = {};
  const exactNumbers = new Set();
  let totalQuestions = 0;

  for (const bridge of sortedBridges) {
    const bridgeSafetyText = `${bridge.title} ${bridge.cue} ${bridge.insight}`;
    if (HAZARDOUS_ACTIONABLE_RE.test(bridgeSafetyText)) {
      exclusions.hazardousLessons += 1;
      continue;
    }

    const traceSlug = store.traceSlugForBridge(bridge.id);
    if (!traceSlug) {
      throw new Error(`Bridge "${bridge.id}" has no owning journey/trace slug for URL construction`);
    }

    const realmTitle = realmById.get(bridge.realmId ?? "")?.title ?? bridge.domain;
    const url = `${origin}/learn/${traceSlug}/${bridge.slug}`;
    if (url.length > 240) {
      throw new Error(`Lesson URL exceeds 240 characters (${url.length}): ${url}`);
    }

    // Lesson-player `bridge.practice` is coupled to interactive simulators (330 visual_target + 9 interactive predict/connect).
    exclusions.primaryInteractiveChallenges += 1;

    const pedagogy = pedByBridge.get(bridge.id);
    const exportedForLesson = [];

    for (const item of contextualBank(bridge.practiceBank ?? [])) {
      if (!["choice", "diagnose", "claim", "numeric", "order", "classify", "estimate"].includes(item.kind)) {
        bump(exclusions.ungradableBankKinds, item.kind);
        continue;
      }

      const rawPrompt = cleanText(item.prompt);
      const explanation = cleanText(item.explanation);

      if (HAZARDOUS_ACTIONABLE_RE.test(`${rawPrompt} ${explanation}`)) {
        exclusions.hazardousItems += 1;
        continue;
      }

      if (SIM_UI_DEPENDENT_RE.test(rawPrompt)) {
        exclusions.simulatorDependentBankItems += 1;
        continue;
      }

      if (!rawPrompt || !explanation || FORBIDDEN_DASH_RE.test(rawPrompt) || FORBIDDEN_DASH_RE.test(explanation)) {
        exclusions.malformedOrDuplicateChoiceItems += 1;
        continue;
      }

      let prompt = rawPrompt;
      let choices = [];
      let answer = "";
      let interaction;

      if (item.kind === "choice" || item.kind === "diagnose") {
        const list = item.kind === "choice" ? item.options : item.causes;
        const labels = list.map((entry) => cleanText(entry.label));
        const correct = list.find((entry) => entry.id === item.answerId);
        const correctLabel = correct ? cleanText(correct.label) : "";
        const uniqueLabels = new Set(labels);
        if (
          labels.length < 2 ||
          uniqueLabels.size !== labels.length ||
          labels.some((label) => !label || FORBIDDEN_DASH_RE.test(label)) ||
          !correctLabel ||
          !uniqueLabels.has(correctLabel)
        ) {
          exclusions.malformedOrDuplicateChoiceItems += 1;
          continue;
        }
        choices = labels;
        answer = correctLabel;
      } else if (item.kind === "claim") {
        choices = ["True", "Myth"];
        answer = item.verdict === "true" ? "True" : "Myth";
      } else if (item.kind === "estimate") {
        prompt = formatNumericPrompt(rawPrompt, item.unit);
        answer = String(item.answer);
        interaction = { kind: "estimate", tolerancePct: item.tolerancePct };
      } else if (item.kind === "order" || item.kind === "classify") {
        const labels = entries => entries.map(entry => cleanText(entry.label));
        const items = item.kind === "order" ? item.steps : item.items;
        choices = labels(item.kind === "order" ? item.steps : item.bins);
        if ([choices, labels(items)].some(list => list.some(label => !label || FORBIDDEN_DASH_RE.test(label)) || new Set(list).size !== list.length)) {
          exclusions.malformedOrDuplicateChoiceItems++;
          continue;
        }
        if (HAZARDOUS_ACTIONABLE_RE.test([...choices, ...labels(items)].join(" "))) {
          exclusions.hazardousItems++;
          continue;
        }
        if (item.kind === "order") {
          interaction = { kind: "order" };
          answer = JSON.stringify(choices);
        } else {
          interaction = { kind: "classify", items: labels(items) };
          answer = JSON.stringify(items.map(entry => choices[item.bins.findIndex(bin => bin.id === entry.binId)]));
        }
      } else if (item.kind === "numeric") {
        const check = evaluateNumericExactness(item);
        if (!check.ok) {
          bump(exclusions.ambiguousNumericItems, check.reason);
          continue;
        }
        prompt = formatNumericPrompt(rawPrompt, item.unit);
        choices = [];
        answer = check.answerStr;
        exactNumbers.add(item.id);
      }

      const hint = pickHint(item, bridge, pedagogy, conceptHooks, answer, choices.length > 0);
      if (!["foundation", "intermediate", "synthesis"].includes(item.difficulty)) {
        throw new Error("Missing Atlas difficulty for " + item.id);
      }
      const copy = questionCopy(item, { prompt, explanation, hint });
      if (Object.values(copy).some(text => !text || FORBIDDEN_DASH_RE.test(text) || HAZARDOUS_ACTIONABLE_RE.test(text))
        || SIM_UI_DEPENDENT_RE.test(copy.prompt)) {
        throw new Error("Question needs review " + item.id);
      }
      exportedForLesson.push([copy.prompt, choices, answer, copy.explanation, copy.hint, item.difficulty, ...(interaction ? [interaction] : [])]);
      bump(countsByKind, item.kind);
    }

    if (exportedForLesson.length === 0) {
      throw new Error(`Lesson "${bridge.id}" produced 0 gradable questions`);
    }

    const teaches = new Set([...(bridge.introducesConceptIds ?? []), ...bridge.unlocksConceptIds]);
    const { commonTrap, workedExample } = pedagogy;
    const guide = guideCopy(bridge.id, {
      insight: cleanText(bridge.insight),
      misconception: cleanText(commonTrap.misconception),
      reality: cleanText(commonTrap.reality),
      scenario: cleanText(workedExample.scenario),
      steps: workedExample.steps.map(({ title, formula, substitution, result, explanation }) => ({
        title: cleanText(title), formula: cleanText(formula), substitution: cleanText(substitution),
        result: cleanText(result), explanation: cleanText(explanation),
      })),
    });
    if (HAZARDOUS_ACTIONABLE_RE.test(JSON.stringify(guide)) || !guide.steps.length) {
      throw new Error("Guide requires a separate review for " + bridge.id);
    }
    guides[bridge.id] = guide;
    lessons.push({
      id: bridge.id,
      title: cleanText(bridge.title),
      teaches: [...teaches].map(conceptName),
      needs: bridge.builtOnConceptIds.filter(id => !teaches.has(id)).map(conceptName),
      realm: cleanText(realmTitle),
      url,
      count: exportedForLesson.length,
    });
    questions[bridge.id] = exportedForLesson;
    totalQuestions += exportedForLesson.length;
  }

  const contentPayload = { lessons, questions, guides };
  const contentSha256 = createHash("sha256")
    .update(JSON.stringify(contentPayload))
    .digest("hex");

  const output = {
    provenance: {
      exporterVersion: EXPORTER_VERSION,
      sourceRepo: "learning-atlas",
      sourceCommit,
      releaseId,
      origin,
      reviewedDossiers: reviewAudit.reviewedDossiers,
      verifiedFoundational: reviewAudit.verifiedFoundational,
      totalSourceLessons: atlasCorpus.bridges.length,
      totalExportedLessons: lessons.length,
      totalExportedQuestions: totalQuestions,
      countsByKind,
      exclusions,
      contentSha256,
    },
    lessons,
    questions,
    guides,
  };

  if (exclusions.simulatorDependentBankItems) throw new Error("A practice prompt still depends on a missing diagram.");

  await writeInstruments({
    source, file: join(dirname(OUT_PATH), "atlas-instruments.json"), sourceCommit, releaseId,
    bridges: labLessons(sortedBridges.filter(bridge => Object.hasOwn(questions, bridge.id))), unsafe: HAZARDOUS_ACTIONABLE_RE, checkOnly,
  });
  writeStudyDesk({
    file: join(dirname(OUT_PATH), "atlas-desk.json"), sourceCommit, releaseId, bridges: deskLessons(sortedBridges),
    lessonIds: new Set(lessons.map(item => item.id)), unsafe: HAZARDOUS_ACTIONABLE_RE,
    // Use the original decision. Worked copy must never change numerical eligibility.
    needsScreen: SIM_UI_DEPENDENT_RE, exact: item => ({ ok: exactNumbers.has(item.id) }), checkOnly,
  });
  const serialized = `${JSON.stringify(output, null, 2)}\n`;

  if (checkOnly) {
    const existing = existsSync(OUT_PATH) ? readFileSync(OUT_PATH, "utf8") : null;
    if (existing !== serialized) {
      console.error("export-atlas: src/domain/atlas-data.json is out of date. Run: node scripts/export-atlas.mjs");
      process.exit(1);
    }
    console.log(
      `export-atlas: OK (${lessons.length} lessons, ${totalQuestions} questions, sha256=${contentSha256.slice(0, 12)})`,
    );
    return;
  }

  writeFileSync(OUT_PATH, serialized, "utf8");
  console.log(
    JSON.stringify(
      {
        wrote: "src/domain/atlas-data.json",
        bytes: Buffer.byteLength(serialized),
        provenance: output.provenance,
      },
      null,
      2,
    ),
  );
}

main().catch((error) => {
  console.error(`export-atlas: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
