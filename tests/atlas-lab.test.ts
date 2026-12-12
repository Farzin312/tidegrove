import { describe, expect, it } from "vitest";
import { asTick, dialReading, dialTick } from "@/contracts/atlas-lab";
import { deskRecord, type DeskMarks } from "@/contracts/study-desk";
import { atlasLessons, atlasProvenance } from "@/domain/atlas-library";
import { gradeReading, instrumentSource, labCases, publicStage } from "@/domain/atlas-lab";
import { deskShelf } from "@/domain/desk-library";

describe("Every Atlas lesson has an experiment", () => {
  it("ships all the readings, preserves every solution and covers the final prediction", () => {
    const ids = new Set<string>();
    let guided = 0, total = 0, readings = 0, successes = 0;
    expect(instrumentSource.sourceCommit).toBe(atlasProvenance.sourceCommit);
    expect(atlasProvenance.totalExportedQuestions).toBe(4823);
    expect(atlasProvenance.exclusions.simulatorDependentBankItems).toBe(0);
    for (const lesson of atlasLessons) {
      const topic = "atlas:" + lesson.id;
      const workbook = deskShelf(topic);
      const stages = labCases(topic);
      const marks: DeskMarks = {};
      expect(stages.length).toBeGreaterThanOrEqual(3);
      expect(stages.at(-1)!.control?.gauge).toBeUndefined();
      for (const card of workbook) ids.add(card.id);
      for (const stage of stages) {
        const page = publicStage(stage);
        expect(page.prompt.trim().length).toBeGreaterThan(0);
        expect(JSON.stringify(page)).not.toMatch(/"(?:key|correct|spans|targetMin|targetMax|exact|feedback|note)":/);
        expect(ids.has(stage.id)).toBe(false);
        ids.add(stage.id);
        const dial = page.control;
        const count = dial ? dial.count : page.choices.length - 1;
        const gauge = dial?.gauge;
        if (gauge) {
          guided++;
          readings += gauge.series.length;
          expect(gauge.series.length).toBe(count + 1);
          if (gauge.caption) expect(gauge.caption.length).toBe(count + 1);
          expect(gauge.series.every(value => value === null || Number.isFinite(value))).toBe(true);
          expect(new Set(gauge.series).size + new Set(gauge.caption ?? []).size).toBeGreaterThan(1);
        }
        let won = false;
        for (let tick = 0; tick <= count; tick++) {
          total++;
          if (dial && dialTick(dial, dialReading(dial, tick)) !== tick) throw new Error(stage.id);
          const result = gradeReading(stage, tick);
          if (!result.message) throw new Error("No feedback for " + stage.id);
          if (result.correct) {
            expect(gauge?.series[tick]).not.toBe(null);
            successes++;
            won = true;
          }
        }
        expect(won, stage.id).toBe(true);
        marks[stage.id] = "solved";
      }
      expect(deskRecord(workbook, marks, stages)).toEqual({
        finished: 0, sealed: false, experiment: { solved: stages.length, total: stages.length, complete: true },
      });
    }
    expect(ids.size).toBe(2651 + 1036);
    expect({ guided, total, readings, successes }).toEqual({ guided: 487, total: 888404, readings: 31881, successes: 1677 });
  });

  it("reads a typed dial entry exactly, including grouped and scientific values", () => {
    const control = { name: "Load", min: -1, step: 0.5, count: 3002, unit: "N" };
    for (const [entry, tick] of [["1,500", 3002], ["0,500", 3], ["−5 × 10^−1", 1], ["0e-30", 2]]) {
      expect(asTick(control, String(entry))).toBe(tick);
    }
    for (const entry of ["1e-999", "1e-18", "0.501", "−1.5", "1500.5", "0x10", "1,2.3", ""]) {
      expect(asTick(control, entry)).toBeNull();
    }
  });

  it("accepts either side of a mask and all four crank settings", () => {
    const mask = labCases("atlas:sand-to-silicon-wafer")[0];
    const crank = labCases("atlas:four-stroke-clock")[0];
    const solutions = (stage: typeof crank) => {
      const dial = stage.control!;
      return Array.from({ length: dial.count + 1 }, (_, i) => i)
        .filter(i => gradeReading(stage, i).correct).map(i => dialReading(dial, i));
    };
    expect(solutions(mask)).toEqual([-15, 15]);
    expect(solutions(crank)).toEqual([90, 270, 450, 630]);
    expect(gradeReading(crank, 20).correct).toBe(false);
  });

  it("reproduces physical quantities and keeps public copies independent", () => {
    const atom = labCases("atlas:why-electrons-dont-collapse")[0];
    const dial = publicStage(atom).control!;
    const tick = dialTick(dial, 0.53)!;
    expect(dial.gauge!.series[tick]).toBeCloseTo(-13.6, 3);
    dial.gauge!.series[tick] = null;
    expect(publicStage(atom).control!.gauge!.series[tick]).toBeCloseTo(-13.6, 3);
    expect(dialTick(dial, 0.531)).toBeNull();
    expect(dialTick(dial, Number.NaN)).toBeNull();
    const frame = labCases("atlas:lesson-bridge-load-path")[0].control!;
    expect(frame.gauge!.series[dialTick(frame, 160)!]).toBeCloseTo(214.7, 1);
    for (const value of [NaN, -1, 1.5, 281]) expect(() => gradeReading(atom, value)).toThrow();
    expect(() => labCases("atlas:constructor")).toThrow();
  });
});
