import { describe, expect, it } from "vitest";
import { ATLAS_QUESTS } from "@/contracts/atlas-quests";
import { atlasFamily, chooseCue, cueTitle } from "./score-cue";
import { playStep } from "./pier-score";
import type { Mood, Piece, Strain } from "./score-notation";
import { allPieces, placeBeat, placeTitle, settle, type Place, type PlaceCue } from "./score-player";
import { realmPieces } from "./score-realms";

// tests/atlas-quests.test.ts holds these to the shipped lesson catalogue.
const lessons = Object.keys(ATLAS_QUESTS);
const moods: Mood[] = ["calm", "study", "battle", "guardian", "return"];
const families = Object.keys(realmPieces) as Array<keyof typeof realmPieces>;
const places = Object.keys(allPieces) as Place[];
const strains = (piece: Piece) => [piece.calm, piece.bridge, piece.tense, piece.study].filter((strain): strain is Strain => !!strain);

type Voice = { frequency: number; peak: number; start: number; stop: number };

/** A mixer that writes down every oscillator instead of sounding it. */
function listen() {
  const voices: Voice[] = [];
  const context = {
    createStereoPanner: () => ({ pan: { value: 0 }, connect: () => undefined }),
    createGain: () => {
      const node = {
        peak: 0,
        gain: {
          setValueAtTime: () => undefined,
          linearRampToValueAtTime: (value: number) => { node.peak = Math.max(node.peak, value); },
          exponentialRampToValueAtTime: () => undefined,
        },
        connect: (next: unknown) => next,
      };
      return node;
    },
    createOscillator: () => {
      let start = NaN, envelope = { peak: 0 };
      const frequency = { value: 0 };
      return {
        frequency,
        connect: (next: { peak: number }) => envelope = next,
        start: (time: number) => { start = time; },
        stop: (stop: number) => { voices.push({ frequency: frequency.value, peak: envelope.peak, start, stop }); },
      };
    },
  };
  return { voices, bus: { context } as unknown as GainNode };
}

function perform(cue: PlaceCue, steps: number) {
  const { voices, bus } = listen();
  let time = 0;
  for (let step = 0; step < steps; step++) time += playStep(bus, cue, step, time);
  return { voices, time };
}

const densest = (voices: Voice[]) => {
  let now = 0, most = 0;
  const edges = voices.flatMap(({ start, stop }) => [[start, 1], [stop, -1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  for (const [, change] of edges) most = Math.max(most, now += change);
  return most;
};

describe("Atlas realm music", () => {
  it("gives every shipped lesson its own music, never the fallback for unknown ones", () => {
    const heard = new Set<string | undefined>();
    for (const id of lessons) {
      expect(families, id).toContain(atlasFamily(id));
      expect(chooseCue({ topic: id }), id).not.toBe("atlas:calm");
      heard.add(atlasFamily(id));
    }
    expect(heard.size).toBe(families.length);
    expect(atlasFamily("atlas:nonexistent-lesson")).toBeUndefined();
    expect(atlasFamily("constructor")).toBeUndefined();
  });

  it("follows a lesson from the desk through its trial, guardian and homecoming", () => {
    for (const family of families) {
      const topic = lessons.find(id => atlasFamily(id) === family && chooseCue({ topic: id }) === `${family}:calm`)!;
      const battle = {
        topic, title: "Test", enemy: "Spirit", foe: "wisp", familiar: "sproutling", hp: 12, vitality: 12, enemyHp: 12, maxEnemyHp: 12,
        focus: 0, intent: 2, turn: 1, timed: false, deadline: null, question: null, result: null, status: "playing", reward: 0,
      } as const;
      expect(chooseCue({ topic, page: "atlas", studying: true })).toBe(`${family}:study`);
      expect(chooseCue({ topic, page: "story" })).toBe(`${family}:calm`);
      expect(chooseCue({ page: "story", battle })).toBe(`${family}:battle`);
      expect(chooseCue({ page: "story", battle: { ...battle, guardian: { solved: 0 } } })).toBe(`${family}:guardian`);
      expect(chooseCue({ page: "story", battle: { ...battle, status: "won" }, complete: true })).toBe(`${family}:return`);
      expect(cueTitle(`${family}:calm`)).toBe(realmPieces[family].title);
    }
    expect(new Set(places.map(placeTitle)).size).toBe(places.length);
  });
});

describe("the whole score", () => {
  it.each(places)("%s is fully written out", place => {
    const piece = allPieces[place];
    for (const strain of strains(piece)) {
      for (const line of [strain.tune, strain.answer]) {
        if (!line) continue;
        expect(line).toHaveLength(strain.changes.length);
        for (const bar of line) expect(bar).toHaveLength(piece.beats);
      }
      for (const chord of strain.changes) expect(chord).toHaveLength(5);
    }
    for (const figure of [...piece.hand, ...piece.drive]) {
      expect(figure).toHaveLength(piece.beats);
      for (const string of figure) expect(string >= -1 && string < 5).toBe(true);
    }
  });

  it.each(places)("%s stays audible, finite and light on the device in every mood", place => {
    for (const mood of moods) {
      const { voices, time } = perform(`${place}:${mood}`, 1200);
      expect(time).toBeGreaterThan(0);
      for (const { frequency, peak, start, stop } of voices) {
        if (!(frequency > 20 && frequency < 12000 && peak >= 0.0005 && peak < 0.12 && stop > start && stop - start < 12)) {
          expect.fail(`${place}:${mood} sounded ${JSON.stringify({ frequency, peak, start, stop })}`);
        }
      }
      expect(densest(voices), mood).toBeLessThanOrEqual(mood === "study" ? 48 : 96);
    }
  });

  it("slows for study and drives battles in each realm family", () => {
    for (const family of families) {
      expect(placeBeat(`${family}:study`, 0)).toBeGreaterThan(placeBeat(`${family}:calm`, 0));
      expect(placeBeat(`${family}:battle`, 0)).toBeLessThan(placeBeat(`${family}:calm`, 0));
      expect(placeBeat(`${family}:guardian`, 0)).toBeLessThan(placeBeat(`${family}:battle`, 0));
    }
  });

  it.each(families)("%s never leans a stressed note a semitone above its harmony or against its answer", family => {
    const piece: Piece = realmPieces[family];
    for (const strain of strains(piece)) {
      settle(strain, piece.strong).forEach((chord, bar) => {
        for (const beat of [0, ...piece.strong]) {
          const tune = strain.tune[bar][beat], answer = strain.answer?.[bar][beat];
          for (const note of [tune, answer]) {
            if (note) expect(chord.filter(tone => note > tone && (note - tone) % 12 === 1), `bar ${bar + 1}`).toEqual([]);
          }
          if (tune && answer) expect([1, 11], `bar ${bar + 1}`).not.toContain(Math.abs(tune - answer) % 12);
        }
      });
    }
  });

  it.each(families)("%s varies from one time round to the next", family => {
    const piece: Piece = realmPieces[family];
    const main = piece.calm.changes.length * piece.beats, middle = piece.bridge!.changes.length * piece.beats;
    const { bus, voices } = listen();
    const passes: string[] = [];
    let step = 0;
    for (const length of [main, main, middle, main, main, main, middle, main]) {
      voices.length = 0;
      let time = 0;
      for (let end = step + length; step < end; step++) time += playStep(bus, `${family}:calm`, step, time);
      passes.push(voices.map(({ frequency, start }) => frequency.toFixed(1) + "@" + start.toFixed(2)).join(" "));
    }
    // Plain, lifted, bridge, then each of the two guest instruments in turn.
    expect(new Set([passes[0], passes[1], passes[2], passes[3], passes[7]]).size).toBe(5);
  });
});
