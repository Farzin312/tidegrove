import { describe, expect, it } from "vitest";
import type { PassageRun } from "@/contracts/passages";
import { REALM_ARCS } from "@/contracts/realm-arcs";
import { LEVELS, type Difficulty } from "@/contracts/starfall";
import { realmLock } from "@/domain/realm-locks";

type Path = PassageRun["path"];
const REALMS = Object.keys(REALM_ARCS);
const PATHS: Path[] = ["rise", "fall"];
const FACES = [2, 3, 4, 5, 6];
const TILES = FACES.flatMap(a => FACES.flatMap(b => FACES.map(c => [a, b, c])));

const run = (realm: string, path: Path, readings: number[], step = readings.length): PassageRun =>
  ({ id: "realm:" + realm, skills: [], step, attempts: 0, assisted: false, readings, path });
const fourth = (realm: string, path: Path, tiles: number[], level: Difficulty) => realmLock(run(realm, path, tiles), level);
const fifth = (realm: string, path: Path, tiles: number[], measured: number, level: Difficulty) =>
  realmLock(run(realm, path, [...tiles, measured]), level);
const numbers = (text: string) => (text.match(/\d+/g) ?? []).map(Number);

/** Solve both locks at one level. Tiles are given in the order the chosen route reads them. */
function solve(realm: string, path: Path, [a, b, c]: number[], level: Difficulty) {
  const earned = path === "rise" ? [a, b, c] : [c, b, a];
  const measured = Number(fourth(realm, path, earned, level).answer);
  return [measured, Number(fifth(realm, path, earned, measured, level).answer)];
}

describe("Realm passage locks", () => {
  it("poses two fair, whole-number puzzles for every realm, tile, route and change of pace", () => {
    expect(REALMS).toHaveLength(31);
    for (const realm of REALMS) for (const path of PATHS) {
      const faults = new Set<string>();
      for (const tiles of TILES) for (const level of LEVELS) {
        const first = fourth(realm, path, tiles, level);
        const questions = [first, ...LEVELS.map(next => fifth(realm, path, tiles, Number(first.answer), next))];
        questions.forEach((question, index) => {
          const { prompt, hint, explanation, answer, choices } = question;
          const text = [prompt, hint, explanation].join("\n");
          const flag = (fault: string) => faults.add(`${fault} at ${tiles} ${level}`);
          if (!/^(0|[1-9]\d*)$/.test(answer) || !Number.isSafeInteger(Number(answer))) flag("answer " + answer);
          if (choices.length || question.interaction) flag("choices");
          if (question.level !== (index ? LEVELS[index - 1] : level)) flag("level");
          if (index && !numbers(prompt).includes(Number(first.answer))) flag("lock four is missing");
          if (index && prompt.includes("redrawn")) flag("fresh result was rejected");
          if (!numbers(explanation).includes(Number(answer))) flag("unworked answer");
          if (/NaN|undefined|Infinity|\[object|\d\.\d|(^|\s)-\d/.test(text)) flag("broken number");
          if (/\b1 (minutes|days|nights|crates|moments|strands|batches|trips|losses|spikes|gaps)\b/.test(text)) flag("plural");
          if (/[;–—"']| {2}/.test(text)) flag("punctuation");
          if (prompt.length > 480 || !/\?$/.test(prompt)) flag("prompt shape");
          if (!hint.trim() || hint.includes("=") || hint.length > 160) flag("hint");
        });
      }
      expect([...faults].slice(0, 5), `${realm} ${path}`).toEqual([]);
    }
  });

  it("keeps every puzzle distinct and turns it with the tide", () => {
    const scenes = new Set<string>();
    for (const realm of REALMS) for (const level of LEVELS) {
      const shape = (text: string) => text.replace(/\d+/g, "#");
      const tiles = [3, 5, 3];
      const first = fourth(realm, "rise", tiles, level);
      const [rise, fall] = PATHS.map(path => fifth(realm, path, tiles, Number(first.answer), level).prompt);
      expect(shape(rise), realm).not.toBe(shape(fall));
      for (const prompt of [first.prompt, rise, fall]) {
        const key = level + shape(prompt);
        expect(scenes.has(key), prompt).toBe(false);
        scenes.add(key);
      }
      // The falling route reads the same three tiles from the far end.
      expect(fourth(realm, "fall", [2, 4, 6], level)).toEqual(fourth(realm, "rise", [6, 4, 2], level));
    }
    expect(scenes.size).toBe(31 * 3 * 3);
  });

  it("puts all three tiles to work in each realm and gives each level its own task", () => {
    const base = [3, 4, 5];
    for (const realm of REALMS) for (const path of PATHS) {
      const pair = (tiles: number[], level: Difficulty) => {
        const first = fourth(realm, path, tiles, level);
        return first.prompt + fifth(realm, path, tiles, Number(first.answer), level).prompt;
      };
      expect(new Set(LEVELS.map(level => pair(base, level))).size, realm).toBe(3);
      for (const level of ["intermediate", "synthesis"] as const) for (const index of [0, 1, 2]) {
        const changed = base.map((tile, place) => place === index ? 6 : tile);
        expect(pair(changed, level), `${realm} ${path} tile ${index}`).not.toBe(pair(base, level));
      }
    }
  });

  it("measures saved soundings again when lock four could not have produced them", () => {
    let redrawn = 0;
    for (const realm of REALMS) for (const path of PATHS) for (const tiles of TILES) {
      const stale = tiles[0] * tiles[1] + tiles[2];
      const possible = LEVELS.map(level => Number(fourth(realm, path, tiles, level).answer));
      for (const [index, level] of LEVELS.entries()) {
        const question = fifth(realm, path, tiles, stale, level);
        if (possible.includes(stale)) { expect(question.prompt).not.toContain("redrawn"); continue; }
        const fresh = fifth(realm, path, tiles, possible[index], level);
        const opening = `The tide has redrawn lock four, and it now reads ${possible[index]}. `;
        expect(question).toEqual({ ...fresh, prompt: opening + fresh.prompt });
        redrawn++;
      }
    }
    expect(redrawn).toBeGreaterThan(10000);
    for (const damaged of [NaN, -4, 2.5, 1e12]) {
      expect(fifth("Living Math", "rise", [2, 3, 4], damaged, "synthesis").prompt).toMatch(/^The tide has redrawn/);
    }
    expect(realmLock(run("Living Math", "rise", [2, 3, 4], 4), "foundation").answer).toMatch(/^\d+$/);
  });

  it("rejects passages that have no realm", () => {
    for (const id of ["realm:toString", "realm:", "clock", "Living Math"]) {
      expect(() => realmLock({ ...run("", "rise", [2, 3, 4]), id }, "foundation")).toThrow(RangeError);
    }
  });
});

describe("Worked independently", () => {
  // Hand-worked from the prompts. Rising tiles are 3, 4, 5. Falling tiles are read as 5, 4, 3.
  const WORKED: Record<string, [number, number, number, number]> = {
    "Matter & light": [28, 672, 20, 600],
    "Silicon & logic": [12, 3, 20, 6],
    "Computer architecture": [12, 27, 12, 132],
    "Code and data": [17, 501, 23, 115],
    "Systems & software": [10, 14, 11, 31],
    "Intelligence & AI": [30, 9, 26, 24],
    "Motion and forces": [53, 2550, 83, 332],
    "Heat and engines": [60, 540, 60, 600],
    "Drivetrain and chassis": [60, 23, 60, 63],
    "Electric drive": [57, 125, 55, 10],
    "Vehicle systems": [9, 1, 7, 280],
    "Chemistry & materials": [12, 15, 12, 576],
    "Stars and telescopes": [288, 216, 288, 2016],
    "Cells & energy": [43, 11, 93, 930],
    "Embedded machines": [15, 184, 15, 165],
    "Orbits and navigation": [12, 32, 20, 6],
    "Code of life": [12, 9, 20, 35],
    "Nerves & body": [10, 35, 14, 280],
    "Cosmic history": [150, 600, 150, 810],
    "Structures and loads": [29, 145, 27, 171],
    "Living Math": [66, 1320, 66, 5],
    "Living & brain-like computers": [20, 92, 12, 36],
    "Fluids and flight": [60, 6380, 60, 300],
    "Waves, sound, and light": [296, 1480, 496, 4],
    "Air, oceans and climate": [625, 1000, 775, 130],
    "Signals and networks": [95, 70, 87, 88],
    "Markets and choices": [26, 94, 22, 2662],
    "Power and grid": [28, 31, 20, 4],
    "Deep Earth and deep time": [150, 1200, 150, 900],
    "Beyond silicon": [9, 2, 25, 125],
    "Imaging and medicine": [15, 120, 15, 2700],
  };

  it("agrees with a hand-worked pair on both routes through all 31 realms", () => {
    expect(Object.keys(WORKED).sort()).toEqual([...REALMS].sort());
    for (const [realm, expected] of Object.entries(WORKED)) {
      expect([...solve(realm, "rise", [3, 4, 5], "intermediate"), ...solve(realm, "fall", [5, 4, 3], "intermediate")], realm).toEqual(expected);
    }
  });

  it("matches a minute-by-minute kiln and two ways to share a computer", () => {
    TILES.forEach(([a, b, c]) => {
      const climb = numbers(fourth("Matter & light", "rise", [a, b, c], "intermediate").prompt)[3];
      let [heat, minutes] = [0, 0];
      for (let peek = 0; peek < c; peek++, minutes++) heat -= b;
      for (; heat < climb; minutes++) heat += a;
      expect(heat).toBe(climb);
      expect(solve("Matter & light", "rise", [a, b, c], "intermediate")[0]).toBe(minutes);
      for (const [level, slice] of [["intermediate", 1], ["synthesis", 2]] as const) {
        const jobs = [a, b, c];
        let clock = 0;
        for (let turn = 0; jobs[1] > 0; turn++) {
          const used = Math.min(slice, jobs[turn % 3]);
          jobs[turn % 3] -= used;
          clock += used;
        }
        expect(solve("Systems & software", "rise", [a, b, c], level)[0]).toBe(clock);
      }
    });
  });

  it("matches a running counter, a wrapping byte and a leaking nerve", () => {
    TILES.forEach(tiles => {
      const [a, b, c] = tiles;
      const [bees, flips] = solve("Silicon & logic", "rise", tiles, "synthesis");
      let changes = 0;
      for (let bee = 1; bee <= bees; bee++) for (const bit of [1, 2, 4]) changes += Number((bee & bit) !== ((bee - 1) & bit));
      expect(flips).toBe(changes);

      const [watts, shown] = solve("Embedded machines", "rise", tiles, "synthesis");
      let byte = a;
      for (let second = 0; second < 100 * c; second++) byte = (byte + watts) & 255;
      expect(shown).toBe(byte);

      let [charge, spikes, pulses, resting] = [0, 0, 0, false];
      while (spikes < c) {
        pulses++;
        if (resting) { resting = false; continue; }
        charge += a + 1;
        if (charge >= a * b + 1) { charge = 0; spikes++; resting = true; } else charge--;
      }
      expect(solve("Living & brain-like computers", "rise", tiles, "synthesis")[0]).toBe(pulses);
    });
  });

  it("matches a rower against the current, a rising supply and a pond", () => {
    TILES.forEach(tiles => {
      const [a, b, c] = tiles;
      const [place, rowed] = solve("Orbits and navigation", "fall", tiles, "synthesis");
      let [along, strokes] = [0, 0];
      while (along < place + 10) {
        for (let mark = 0; mark < a + c && along < place + 10; mark++) { along++; strokes++; }
        if (along < place + 10) along -= c;
      }
      expect(rowed).toBe(strokes);

      const [need, spare] = solve("Power and grid", "fall", tiles, "synthesis");
      let supply = 0;
      for (let minute = 1; supply < need; minute++) supply += a + (minute > b ? c : 0);
      expect(spare).toBe(supply - need);

      const [pairs, left] = solve("Living Math", "fall", tiles, "synthesis");
      let leaves = 2 * pairs;
      for (let day = 0; day < a; day++) leaves = leaves * 2 - pairs;
      expect(left).toBe(leaves);
    });
  });

  it("finds the only hidden values that fit the clues", () => {
    for (const tiles of TILES) {
      const [a, b, c] = tiles;
      const sensors = numbers(fourth("Silicon & logic", "rise", tiles, "synthesis").prompt);
      const homes = Array.from({ length: 80 }, (_, both) => both)
        .filter(both => both <= Math.min(sensors[0], sensors[1]) && sensors[0] + sensors[1] - 2 * both === sensors[2]);
      expect(homes).toEqual([solve("Silicon & logic", "rise", tiles, "synthesis")[0]]);

      const [span, , west, east] = numbers(fourth("Orbits and navigation", "rise", tiles, "synthesis").prompt);
      const places = Array.from({ length: span + 1 }, (_, place) => place).filter(place => west - place === east - (span - place));
      expect(places).toEqual([solve("Orbits and navigation", "rise", tiles, "synthesis")[0]]);

      const [row, column, diagonal, whole] = numbers(fourth("Imaging and medicine", "rise", tiles, "synthesis").prompt);
      const blocks = Array.from({ length: row + 1 }, (_, block) => block)
        .filter(block => block + (row - block) + (column - block) + (diagonal - block) === whole);
      expect(blocks).toEqual([solve("Imaging and medicine", "rise", tiles, "synthesis")[0]]);

      const [, wanted, brought] = numbers(fourth("Markets and choices", "rise", tiles, "synthesis").prompt);
      const sales = Array.from({ length: 30 }, (_, rise) => [wanted - a * (rise + 2), brought + b * rise]).filter(([buy, sell]) => buy === sell);
      expect(sales).toEqual([[solve("Markets and choices", "rise", tiles, "synthesis")[0], brought + b * c]]);
    }
  });

  it("checks sums, sounds, secrets and shared pairs by counting", () => {
    for (const tiles of TILES) {
      const [a, b, c] = tiles;
      const [minutes, sounds] = solve("Vehicle systems", "rise", tiles, "synthesis");
      expect(sounds).toBe(Array.from({ length: minutes + 1 }, (_, at) => at).filter(at => at % a === 0 || at % b === 0).length);

      const crowd = [a, b, c].flatMap((size, group) => Array.from({ length: size }, () => group));
      const meetings = crowd.flatMap((one, index) => crowd.slice(index + 1).filter(two => two !== one));
      expect(solve("Living Math", "rise", tiles, "synthesis")[0]).toBe(meetings.length);

      // Either person can finish the key first and reach the same number.
      const [hidden, sent] = solve("Signals and networks", "fall", tiles, "synthesis");
      expect(sent).toBe(hidden + c * Number((BigInt(5) ** BigInt(b)) ** BigInt(a) % BigInt(23)));

      const arrows = [...Array(a + b).fill(1), ...Array(b).fill(-1)]
        .flatMap((one: number) => [...Array(c + 1).fill(1), ...Array(c).fill(-1)].map((two: number) => one * two));
      expect(solve("Beyond silicon", "rise", tiles, "synthesis")[0]).toBe(arrows.reduce((sum, arrow) => sum + arrow, 0) ** 2);
    }
  });
});
