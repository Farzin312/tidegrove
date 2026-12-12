import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { customGauges } from "./atlas-gauges.mjs";
import { setupFor } from "./atlas-setups.mjs";

const tickAt = (q, n) => Number((q.min + n * q.step).toFixed(9));
const tidy = n => Number(n.toPrecision(10));

function dataGauge(config, params, evaluate) {
  if (config.archetype === "state-sequence") {
    return {
      title: config.metricLabel, unit: config.metricUnit || "", discrete: true,
      read: x => {
        const s = config.steps[x];
        return [s.metricValue, s.title + " · " + s.summary];
      },
    };
  }
  if (config.archetype === "scale-compare") {
    return {
      title: config.quantityLabel, unit: config.unit,
      read: x => config.control.mode === "direct" ? x : 10 ** x,
    };
  }
  const scope = { ...config.constants };
  for (const [name, value] of Object.entries(params)) if (typeof value === "number") scope[name] = value;
  const secondary = config.secondaryVar;
  if (secondary) scope[secondary.key] ??= secondary.initial;
  return {
    title: config.output.label, unit: config.output.unit,
    read(x) {
      scope[config.primaryVar.key] = x;
      const result = evaluate(config.expression, scope);
      if (!result.ok) return [null, "Outside the model’s range"];
      return result.value;
    },
  };
}

function trace(models, item, stage, i, count) {
  const { simId, simInitialParams, practice: q } = item;
  const params = { ...simInitialParams, ...stage.params };
  const config = models.instruments[simId];
  const car = models.cars[simId];
  let gauge;
  if (config) gauge = dataGauge(config, params, models.evaluate);
  else if (car) {
    const field = car.readouts.find(row => row.key === car.observed);
    gauge = { title: field.label, unit: field.unit, read: x => car.measure(x, car.stages[i].setup)[car.observed] };
  } else gauge = models.custom[simId]?.(params, i);
  if (!gauge || count > 5000) throw new Error("Review the dial for " + item.id);
  const series = [], captions = [];
  for (let n = 0; n <= count; n++) {
    const sample = gauge.read(tickAt(q, n), params);
    const [value, label] = Array.isArray(sample) ? sample : [sample];
    if (value !== null && !Number.isFinite(value)) throw new Error("Invalid reading for " + item.id + " at " + n);
    series.push(value === null ? null : tidy(value));
    captions.push(label ?? "");
  }
  if (new Set(series).size < 2 && new Set(captions).size < 2) throw new Error("Frozen gauge for " + item.id);
  const caption = captions.some(Boolean) ? captions : undefined;
  return { title: gauge.title, unit: gauge.unit, series, caption, discrete: gauge.discrete };
}

// Compress every continuous run of matching judgements. This preserves both
// sides of a symmetric target, multiple correct car settings and exact limits.
function grading(models, q, stage, last, count) {
  const spans = [];
  const judge = last ? models.held : models.guide;
  for (let n = 0; n <= count; n++) {
    const result = judge(stage, tickAt(q, n), q.unit);
    const direction = result.passed ? 0 : result.direction === "low" ? -1 : 1;
    if (spans.at(-1)?.[1] === direction) spans.at(-1)[0] = n;
    else spans.push([n, direction]);
  }
  if (!spans.some(([, dir]) => !dir)) throw new Error("No solution on dial " + q.id);
  const all = stage.successNoteOn === "accepted_band";
  const low = spans.find(([, d]) => d === -1);
  const high = spans.find(([, d]) => d === 1);
  return {
    spans, exact: all || last ? undefined : stage.exactTarget,
    low: low && judge(stage, tickAt(q, low[0]), q.unit).feedback,
    high: high && judge(stage, tickAt(q, high[0]), q.unit).feedback,
    note: last ? undefined : stage.successNote,
  };
}

function instrument(models, item) {
  const q = item.practice;
  if (q.kind !== "visual_target") {
    return q.variants.map((stage, i) => {
      const options = [...stage.options].sort((a, b) => a.id.localeCompare(b.id, "en"));
      const correct = options.findIndex(option => option.id === stage.correctOptionId);
      if (correct < 0) throw new Error("No correct choice for " + item.id);
      return {
        id: q.id + "-" + i, label: "Prediction " + (i + 1), ...setupFor(item.simId, stage, i),
        choices: options.map(option => option.label),
        key: { correct, feedback: options.map(option => option.feedback), note: stage.explanation },
      };
    });
  }
  const count = Math.round((q.max - q.min) / q.step);
  if (count < 1 || count > 200000 || tickAt(q, count) !== q.max) throw new Error("Bad dial steps " + q.id);
  return [...q.stages, q.heldOutCase].map((stage, i) => {
    const last = i === q.stages.length;
    const label = last ? "Final prediction" : stage.label;
    const gauge = last || q.predictOutput ? undefined : trace(models, item, stage, i, count);
    const key = grading(models, q, stage, last, count);
    return {
      id: q.id + "-" + i, label, ...setupFor(item.simId, stage, i),
      control: { name: q.controlLabel, unit: q.unit, min: q.min, step: q.step, count, gauge }, key,
    };
  });
}

export async function writeInstruments({ source, file, sourceCommit, releaseId, bridges, unsafe, checkOnly }) {
  const [catalog, testing, math, custom] = await Promise.all([
    source("lib/atlas/schema/index.ts"), source("lib/atlas/practice/evaluate.ts"),
    source("lib/labs/mathEval.ts"), customGauges(source),
  ]);
  const models = {
    custom, instruments: catalog.PACK_DATA_INSTRUMENTS, cars: catalog.carInstruments,
    evaluate: math.evaluateExpression, guide: testing.evaluateVisualTargetStage, held: testing.evaluateVisualTargetHeldOut,
  };
  const lessons = {}, ids = new Set();
  let readings = 0, settings = 0, options = 0;
  for (const bridge of bridges) {
    const stages = instrument(models, bridge);
    if (unsafe.test(JSON.stringify(stages))) throw new Error("Review the exercise in " + bridge.id);
    for (const stage of stages) {
      if (ids.has(stage.id) || !/^[A-Za-z0-9_-]{1,96}$/.test(stage.id)) throw new Error("Bad instrument id " + stage.id);
      ids.add(stage.id);
      readings += stage.control?.gauge?.series.length ?? 0;
      settings += stage.control ? stage.control.count + 1 : 0;
      options += stage.choices?.length ?? 0;
    }
    lessons[bridge.id] = stages;
  }
  const contentSha256 = createHash("sha256").update(JSON.stringify(lessons)).digest("hex");
  const provenance = { sourceCommit, releaseId, total: ids.size, readings, settings, options, contentSha256 };
  const lines = Object.entries(lessons).map(([id, cards]) => JSON.stringify(id) + ":" + JSON.stringify(cards));
  const data = '{"provenance":' + JSON.stringify(provenance) + ',"lessons":{\n' + lines.join(",\n") + "\n}}\n";
  if (checkOnly) {
    if (!existsSync(file) || readFileSync(file, "utf8") !== data) throw new Error("Run node scripts/export-atlas.mjs to update the instruments.");
  } else writeFileSync(file, data);
  console.log("Instruments", ids.size, "cases,", readings, "readings,", settings, "settings,", options, "options,", contentSha256.slice(0, 12));
}
