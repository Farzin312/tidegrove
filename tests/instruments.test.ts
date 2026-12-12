import { describe, expect, it } from "vitest";
import { INSTRUMENT_TOPICS, panWeight, pouchWeight, pulse, type InstrumentTopic } from "@/contracts/instruments";
import { LEVELS, type Difficulty } from "@/contracts/starfall";
import { slipNote, type InstrumentQuestion } from "@/domain/instrument-kit";
import { instrumentQuestion } from "@/domain/instrument-question";
import { learningTurn } from "@/domain/learning-turn";
import { assess, starfall } from "@/domain/starfall";
import { openSqliteDb } from "@/storage/db";

const numbers = (text: string) => (text.match(/\d+/g) ?? []).map(Number);
const seeds = Array.from({ length: 160 }, (_, index) => 1 + index * 6_700_417 % 2 ** 30);

function every(visit: (question: InstrumentQuestion, at: { topic: InstrumentTopic; stage: number; level: Difficulty; seed: number }) => void) {
  for (const topic of INSTRUMENT_TOPICS) for (const level of LEVELS) for (let stage = 0; stage < 3; stage++) {
    for (const seed of seeds) visit(instrumentQuestion(topic, stage, seed, level), { topic, stage, level, seed });
  }
}

/** Solve from the printed prompt alone, so a prompt that disagrees with its grading fails. */
const reader: Record<"bells" | "wings" | "tides", Record<Difficulty, Array<(...values: number[]) => number>>> = {
  bells: {
    foundation: [(stems, bells) => stems * bells, (basket, bells) => basket / bells, (stems, basket) => basket / stems],
    intermediate: [(bells, stems, bundles) => bells * stems * bundles, (basket, bells, stems) => basket / bells / stems, (bundles, bells, basket) => basket / bundles / bells],
    synthesis: [(bundles, stems, bells) => bundles * (stems - 1) * bells, (basket, bells, stems) => bells * stems - basket % (bells * stems),
      (basket, bells, bundles, stems) => basket / bells - bundles * stems],
  },
  wings: {
    foundation: [(whole, part, pieces) => whole * part / pieces, (honey, dew, poured) => poured * honey / dew, (whole, part, pieces) => whole - whole * part / pieces],
    intermediate: [(whole, part, pieces) => whole * part / pieces, (honey, dew, poured) => poured * honey / dew, (part, pieces, spoons) => spoons * pieces / part],
    synthesis: [(jar, one, first, part, second) => jar * (first - one) * (second - part) / (first * second), (honey, dew, total) => total * honey / (honey + dew),
      (honey, dew, poured, water) => water * honey / dew - poured],
  },
  tides: {
    foundation: [(metres, seconds) => metres / seconds, (watts, _, seconds) => watts * seconds, (speed, crests) => speed / crests],
    intermediate: [(quiet, metres, speed) => quiet - metres / speed, (joules, watts) => joules / watts, (speed, spacing, seconds) => speed * seconds / spacing],
    synthesis: [(rowing, current, metres) => metres / (rowing - current), (metres, speed, watts) => watts * metres / speed, (crests, seconds, speed) => speed * seconds / crests],
  },
};

describe("Story instruments", () => {
  it("agrees with an independent reading of every prompt", () => {
    every((question, { topic, stage, level }) => {
      const { answer, prompt, interaction } = question;
      if (topic === "bells" || topic === "wings" || topic === "tides") {
        expect(reader[topic][level][stage](...numbers(prompt)), prompt).toBeCloseTo(Number(answer), 9);
        return;
      }
      if (interaction.type === "crown") {
        const { left, right, proof } = interaction;
        const weight = pouchWeight(interaction);
        expect(Number.isInteger(weight) && weight > 0, prompt).toBe(true);
        if (proof) expect(proof.pouches * weight).toBe(proof.stones);
        const tip = panWeight(left, weight) - panWeight(right, weight);
        expect(stage === 1 ? tip : weight, prompt).toBe(Number(answer));
        if (stage !== 1) expect(tip).toBe(0);
        return;
      }
      if (interaction.type !== "stars") throw new Error("Wrong instrument for " + topic);
      switch (interaction.mode) {
        case "read": {
          const shown = prompt.match(/\b[01]{4,5}\b/g);
          expect(shown).toEqual(interaction.flashes);
          expect(shown!.reduce((sum, bits) => sum + parseInt(bits, 2), 0)).toBe(Number(answer));
          break;
        }
        case "send": {
          const [first, second] = numbers(prompt);
          expect(parseInt(answer, 2)).toBe(interaction.reading ? parseInt(String(first), 2) + second : first);
          expect(answer.length).toBeLessThanOrEqual(interaction.lamps);
          break;
        }
        case "patterns": {
          const signals = Array.from({ length: 2 ** interaction.lamps }, (_, value) => value.toString(2).padStart(interaction.lamps, "0"))
            .filter(bits => !interaction.jammed || bits[0] === "1");
          expect(signals).toHaveLength(Number(answer));
          break;
        }
        case "loop": {
          const values = numbers(prompt);
          const passes = values.at(-1)!;
          let reading = level === "foundation" ? values[0] : parseInt(String(values[0]), 2);
          expect(reading).toBe(interaction.start);
          for (let turn = 0; turn < passes; turn++) reading = pulse(reading, interaction.rule);
          expect(reading, prompt).toBe(Number(answer));
          expect(interaction.pulls).toBeLessThan(passes);
        }
      }
    });
  });

  it("poses repeatable whole-number tasks with a hint, a worked check and specific misses", () => {
    every((question, { topic, stage, level, seed }) => {
      expect(question).toEqual(instrumentQuestion(topic, stage, seed, level));
      const { answer, prompt, hint, explanation, choices, slips } = question;
      expect(answer, prompt).toMatch(/^[1-9]\d*$/);
      expect(question).toMatchObject({ level, interaction: { kind: "instrument", type: topic } });
      expect(choices).toEqual([]);
      expect([prompt, hint, explanation, ...Object.values(slips)].join(" ")).not.toMatch(/undefined|NaN|null|Infinity|\d\.\d|\b1 (?:stones|pouches|bells|stems|spoons|lilies)\b/);
      expect(explanation).toContain("Check: ");
      expect(Object.keys(slips).length, prompt).toBeGreaterThan(0);
      expect(assess(question, answer)).toBe(true);
      for (const [value, note] of Object.entries(slips)) {
        expect(assess(question, value), prompt + " / " + value).toBe(false);
        expect(slipNote(JSON.parse(JSON.stringify(question)), " " + value)).toBe(note);
      }
      expect(slipNote(question, answer)).toBe("");
      expect(slipNote(question, "98765")).toBe("");
    });
  });

  it("keeps the answer out of the hint and the public instrument", () => {
    every(({ answer, hint, interaction, prompt }, { topic }) => {
      expect(JSON.stringify(interaction)).not.toMatch(/answer|slips|hint|explanation|solution/);
      const stated = new Set(numbers(prompt));
      // A hint may repeat a number from the prompt, but never introduce the result.
      if (topic !== "stars" && !stated.has(Number(answer))) expect(numbers(hint), prompt).not.toContain(Number(answer));
      const given = interaction.type === "bells" ? [interaction.basket, interaction.bells]
        : interaction.type === "wings" ? interaction.mode === "vial" ? [interaction.whole, interaction.part] : [interaction.honey, interaction.dew]
        : interaction.type === "tides" ? [interaction.distance, interaction.pace, interaction.watts, interaction.stored, interaction.spacing]
        : interaction.type === "crown" ? [interaction.pouch, ...[interaction.left, interaction.right].flatMap(pan => [pan.pouches || null, Math.abs(pan.stones)])]
        : [];
      for (const value of given) if (value !== null) expect([...stated], prompt).toContain(value);
    });
  });

  it("stops every model short of the applied answer", () => {
    every(({ answer, interaction, prompt }, { stage, level }) => {
      if (interaction.type === "tides" && stage === 0 && interaction.pace !== null) {
        expect((interaction.pace - interaction.current) * interaction.clear, prompt).toBeLessThan(interaction.distance!);
      }
      if (interaction.type === "bells" && level !== "foundation") expect(interaction.room).toBeLessThan(3);
      if (interaction.type === "wings" && interaction.mode === "saucer" && stage === 1) {
        expect(Number(answer) / interaction.honey).toBeGreaterThan(interaction.cup / (interaction.honey + interaction.dew));
      }
    });
  });

  it("offers fresh numbers at every stage and different views across one practice", () => {
    for (const topic of INSTRUMENT_TOPICS) for (const level of LEVELS) {
      const openings = [0, 1, 2].map(stage => {
        const prompts = new Set(seeds.map(seed => instrumentQuestion(topic, stage, seed, level).prompt));
        expect(prompts.size, topic + level + stage).toBeGreaterThan(topic === "stars" && level === "foundation" ? 7 : 9);
        return [...prompts][0].replace(/\d+/g, "#");
      });
      expect(new Set(openings).size).toBe(3);
      expect(learningTurn({ solvedTurns: 4 }, undefined, topic, 9, level, 77, false)).toEqual(instrumentQuestion(topic, 1, 77, level));
    }
  });

  it("plays through quiet practice, stays on the same idea after a miss and saves the board", async () => {
    const db = await openSqliteDb(":memory:");
    const player = "bench";
    try {
      for (const topic of INSTRUMENT_TOPICS) {
        let view = await starfall(db, player);
        view = await starfall(db, player, { action: "start", topic, timed: false, practice: true, revision: view.revision });
        const stored = async () => JSON.parse((await db.queryOne<{ save_json: string }>(
          "SELECT save_json FROM starfall_profiles WHERE user_id = ?", [player]))!.save_json).battle.solution as InstrumentQuestion;
        const first = view.battle!.question!;
        expect(first.interaction).toMatchObject({ kind: "instrument", type: topic });
        expect(JSON.stringify(view)).not.toMatch(/slips|explanation|solution/);
        view = await starfall(db, player, { action: "check", answer: "9999", revision: view.revision });
        expect(view.battle?.result).toMatchObject({ correct: false });
        expect(view.battle?.result?.note).toContain("Check: ");
        for (let solved = 0; solved < 3; solved++) {
          view = await starfall(db, player, { action: "next", revision: view.revision });
          const { prompt } = view.battle!.question!;
          const ask = (text: string) => text.split(/[.?]/).at(-2)!.replace(/\d+/g, "#");
          if (!solved) expect(ask(prompt)).toBe(ask(first.prompt));
          view = await starfall(db, player, { action: "check", answer: (await stored()).answer, revision: view.revision });
        }
        expect(view.battle?.status).toBe("won");
      }
    } finally {
      await db.close();
    }
  });
});
