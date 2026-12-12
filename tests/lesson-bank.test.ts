import { describe, expect, it } from "vitest";
import { dialTick } from "@/contracts/atlas-lab";
import { atlasGuide, atlasLessons, atlasQuestion } from "@/domain/atlas-library";
import { gradeReading, labCases } from "@/domain/atlas-lab";
import { deskShelf } from "@/domain/desk-library";
import { assess } from "@/domain/starfall";

// Inspect the pages a learner actually receives. These checks also run on a
// fresh checkout without Learning Atlas, a database or an export step.
const questions = atlasLessons.flatMap(({ id, count }) =>
  Array.from({ length: count }, (_, i) => ({ id: id + "#" + i, ...atlasQuestion(id, i) })));
const cards = atlasLessons.flatMap(({ id }) => deskShelf("atlas:" + id));
const stages = atlasLessons.flatMap(({ id }) => labCases("atlas:" + id));
const genericStep = /^(?:Read the (?:first quantity|given case|result)|Carry (?:it into the result|the reading forward)|Set up the quantities)$/;
const sentence = /[.!?]["'”’)]*$|[)]$/;
const unfinished = /(?:…|\.\.\.|\busing the\.|- or\.|, and\.)$|\uFFFD|\\(?:frac|mathrm|begin|end)\b|\b(?:TODO|FIXME)\b/;
const placeholderUnit = /\b(?:answer|enter(?: the (?:answer|result))?) in (?:in decimal|1|integer value|times|x|×|fold|dimensionless|ratio|\(no unit\)|(?:model |value )?units|counts?)\./i;
const sourceLabel = /\b(?:bitsErased|deviceZj|kspE10|waitDecade|held-out sample)\b/i;
const missingPanel = /\b(?:open the package cutaway|step to tick|turn forwarding off and count|inspect the write signal|move the marker|select main memory|move the second handle|slide the right atom|five-lamp strip|in the lab|as shown (?:above|below))\b/i;

describe("Self-contained Atlas lessons", () => {
  it("keeps authoring debris, invisible panels and dummy units out of the player’s text", () => {
    const issues: string[] = [];
    function check(id: string, ...fields: (string | undefined)[]) {
      for (const field of fields) if (field !== undefined && (
        unfinished.test(field) || sourceLabel.test(field) || missingPanel.test(field) || placeholderUnit.test(field)
      )) issues.push(id + " " + field);
    }
    for (const q of questions) check(q.id, q.prompt, q.hint, q.explanation, ...q.choices,
      ...(q.interaction?.kind === "classify" ? q.interaction.items : []));
    for (const card of cards) {
      check(card.id, card.prompt, card.note);
      for (const part of card.parts) {
        check(card.id, part.prompt, part.note);
        if (part.kind === "expression") check(card.id, ...part.variables.map(v => v.label));
        if (part.kind === "choice") check(card.id, ...part.choices);
      }
      if (card.kind === "written") check(card.id, card.example, ...card.criteria);
    }
    for (const s of stages) {
      check(s.id, s.label, s.prompt, s.context, s.key.note);
      if (s.control) check(s.id, s.control.name, s.control.gauge?.title, ...(s.control.gauge?.caption ?? []));
      else check(s.id, ...s.choices);
      if ("feedback" in s.key) check(s.id, ...s.key.feedback);
      else check(s.id, s.key.low, s.key.high);
    }
    for (const { id } of atlasLessons) {
      const g = atlasGuide(id)!;
      check(id, g.insight, g.misconception, g.reality, g.scenario);
      for (const step of g.steps) check(id, ...Object.values(step));
    }
    expect(issues).toEqual([]);
  });

  it("gives a complete explanation beyond the choices, including ordering puzzles", () => {
    const issues: string[] = [];
    const prompts = new Set<string>();
    for (const q of questions) {
      if (!sentence.test(q.prompt) || !sentence.test(q.explanation) || q.explanation === q.prompt ||
        q.choices.includes(q.explanation) || q.explanation === "Each new operation uses an output from the earlier one.") {
        issues.push(q.id + " " + q.explanation);
      }
      if (q.interaction?.kind === "order") {
        if (prompts.has(q.prompt)) issues.push(q.id + " repeated ordering task");
        prompts.add(q.prompt);
      }
    }
    expect(issues).toEqual([]);
  });

  it("keeps each linked step readable on its own and gives separate feedback after a solution", () => {
    const issues: string[] = [];
    for (const card of cards) {
      if (!sentence.test(card.prompt) || !sentence.test(card.note)) issues.push(card.id + " incomplete");
      if (card.kind === "written" && (card.note === card.example || card.criteria.includes(card.note))) {
        issues.push(card.id + " repeats the model or a criterion");
      }
      if (card.kind !== "multi_step") continue;
      for (const part of card.parts) {
        if (!sentence.test(part.prompt) || !part.note || !sentence.test(part.note)) issues.push(card.id + " " + part.id);
        if (part.note === card.note) issues.push(card.id + " repeats a step");
        if (part.note?.startsWith("The result is ")) issues.push(card.id + " lacks working");
      }
    }
    expect(issues).toEqual([]);
  });

  it("distinguishes the rule, substituted values, result and interpretation in every worked step", () => {
    const issues: string[] = [];
    for (const { id } of atlasLessons) {
      const g = atlasGuide(id)!;
      if (!sentence.test(g.misconception) || !sentence.test(g.scenario)) issues.push(id + " fragment");
      const substitutions = new Set<string>();
      for (const step of g.steps) {
        if (substitutions.has(step.substitution) || [step.substitution, step.explanation].includes(g.scenario)) {
          issues.push(id + " reuses working text");
        }
        substitutions.add(step.substitution);
        const fields = [step.formula, step.substitution, step.result, step.explanation];
        if (genericStep.test(step.title) || /^[+−-]?[\d,.]+$/.test(step.formula) ||
          step.explanation === step.substitution + " gives " + step.result + "." ||
          new Set(fields).size !== fields.length || fields.some(s => !s.trim()) ||
          step.explanation === "Follow the same signed energy or force ledger to read the result.") {
          issues.push(id + " " + step.title);
        }
      }
    }
    expect(issues).toEqual([]);
  });

  it("states the required precision when an exact key rounds a calculation", () => {
    const checks: [string, number, number][] = [
      ["lesson-horizon-scale", 2 * 6.67e-11 * 2e30 / (3e8) ** 2, 2],
      ["lesson-parallax-baseline", 1000 / (1 - 0.4), 2],
      ["lesson-nernst-equilibrium-potential", 26.714 / 2 * Math.log(1.5 / 0.0001), 1],
      ["myelin-and-conduction-speed", 6 * 15 * Math.sqrt(2 * Math.E) * 0.9 * Math.sqrt(-Math.log(0.9)), 1],
      ["cell-membrane-hydrophobic-barrier", 8.854e-12 * 2.5 / 0.009 * 1e9, 2],
      ["cell-membrane-hydrophobic-barrier", 8.854e-12 * 3.9 / 2e-9 * 100, 3],
      ["organoid-intelligence-and-closed-loop-learning", 20 / 9 / (20 / 86), 2],
    ];
    for (const [lesson, raw, places] of checks) {
      const expected = raw.toFixed(places);
      const match = questions.find(a => a.id.startsWith(lesson + "#") &&
        !a.interaction && !a.choices.length && a.answer === expected);
      expect(match, lesson).toBeDefined();
      expect(match!.prompt, lesson).toContain(places + " decimal place");
      expect(match!.explanation, lesson).toContain(expected);
      expect(assess(match!, expected)).toBe(true);
      expect(assess(match!, String(raw))).toBe(false);
    }
  });

  it("distinguishes units of results from units in the givens", () => {
    const checks: [string, RegExp, string, number][] = [
      ["gpio-pin-drive-and-read", /blue LED/, "mA", (5 - 3) / 1000 * 1000],
      ["lesson-traveling-wave-basics", /pulse covers/, "s", 12 / 40],
      ["lesson-traveling-wave-basics", /crest spacing/, "m", 60 / 150],
      ["lesson-seismic-waves-inside-earth", /120 km/, "s", 120 / 3 - 120 / 6],
      ["lesson-seismic-waves-inside-earth", /60 s/, "km", 3.5 * 60],
    ];
    for (const [lesson, clue, unit, result] of checks) {
      const match = questions.find(a => a.id.startsWith(lesson + "#") && clue.test(a.prompt) &&
        a.answer === String(result) && a.choices.length === 0);
      expect(match, lesson).toBeDefined();
      expect(match!.prompt, lesson).toContain("in " + unit);
      expect(assess(match!, String(result)), lesson).toBe(true);
    }
  });

  it("teaches the same toy digest rule in practice and all three predictions", () => {
    const id = "lesson-one-way-hash-commitment";
    const digest = (x: number) => (x * x + 3 * x + 1) % 32;
    const question = questions.find(a => a.id.startsWith(id + "#") && !a.choices.length && /input x = 7/.test(a.prompt));
    expect(question!.prompt).toMatch(/x² \+ 3x \+ 1.*32/);
    expect(assess(question!, String(digest(7)))).toBe(true);
    for (const stage of labCases("atlas:" + id)) {
      expect(stage.context).toMatch(/x² \+ 3x \+ 1.*32/);
      const input = Number(stage.prompt.match(/input x = (\d+)/)?.[1]);
      const tick = dialTick(stage.control!, digest(input));
      expect(tick, stage.id).not.toBeNull();
      expect(gradeReading(stage, tick!).correct, stage.id).toBe(true);
    }
  });

  it("supplies the sequence for covered steps and the missing physics for final vehicle predictions", () => {
    const issues: string[] = [];
    for (const { id } of atlasLessons) {
      const stages = labCases("atlas:" + id);
      const guided = stages[0].control?.gauge;
      const last = stages.at(-1)!;
      if (!last.control) continue;
      if (guided?.discrete && guided.caption && guided.caption.length <= 12 && !last.context) {
        issues.push(id + " hidden sequence");
      }
      if (last.id.includes("-readings-") && !last.context) issues.push(id + " hidden setup");
    }
    expect(issues).toEqual([]);
  });

  it("lets a learner derive covered predictions without a live readout", () => {
    const predictions: [string, number, RegExp][] = [
      ["genetic-code-lookup-table", Math.ceil(Math.log(90) / Math.log(4)), /four letters/i],
      ["lesson-central-limit-bell", 2.1 ** 2 / (0.1 * 0.9), /independent/i],
      ["lesson-last-scattering", 1 / (4 * 2.5), /reciprocal/i],
      ["lesson-clock-arithmetic", 68 % 9, /start at 0/i],
      ["lesson-area-under-a-rate", Math.sqrt(1 / (2 * (1.02 - 1))), /trapezoids/],
      ["lesson-brain-vs-silicon-energy-budget", (454.1 - 4.6 - 5) / (640 - 5), /4.6 pJ/],
      ["lesson-xray-attenuation", Math.round(-Math.log(0.25523) / 0.1707), /0\.1707/],
      ["tire-grip-budget", Math.round(Math.sqrt((4000 * 0.6) ** 2 - 1587 ** 2) / 100) * 100, /4,?000 N/],
      ["lesson-shared-electron-bond", 0.15 * 1.2, /20%/],
      ["lesson-slope-at-a-point", (30.2 - 10 * 3) / 5, /5t²/],
      ["lesson-linear-approximation", (3.1 - 3) * 2 * 3, /√/],
      ["lesson-commons-and-public-goods", 10000 * (1 + Math.sqrt(1 - 4 * 640 / 4000)) / 2, /10,?000/],
    ];
    for (const [lesson, predicted, clue] of predictions) {
      const final = labCases("atlas:" + lesson).at(-1)!;
      expect([final.prompt, final.context].join(" "), lesson).toMatch(clue);
      expect(final.control!.gauge).toBeUndefined();
      const tick = dialTick(final.control!, Number(predicted.toFixed(9)));
      expect(tick, lesson).not.toBeNull();
      expect(gradeReading(final, tick!).correct, lesson).toBe(true);
    }
  });
});
