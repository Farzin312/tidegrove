import { harmony, read, type Piece } from "./score-notation";
import { air, bow, celesta, flute, glass, harp, kalimba, marimba, musicBox, piano, reed, sound } from "./score-voices";

/** A single sung line. Each time round, the tree puts out another branch of it. */
const tree: Piece = {
  title: "What the leaves remember",
  beats: 6, strong: [4],
  lead: harp, bell: 72, linger: 1.3,
  hand: [[-1, -1, 1, -1, 2, -1], [-1, -1, 1, -1, 3, -1]],
  drive: [[0, 1, 2, 3, 2, 1]],
  calm: {
    pulse: 0.5,
    changes: harmony({
      F: "F2 C3 A3 C4 G4", Dm: "D2 A2 F3 C4 E4", Bb: "Bb1 F2 D3 A3 C4", C: "C2 G2 E3 G3 D4", Am: "A1 E2 C4 E4 G4", Gm: "G2 D3 Bb3 D4 F4",
    }, "F Dm Bb C | F Am Bb F | Dm C Bb F | Gm Dm C F"),
    tune: read(`C4 . F4 . G4 . | A4 . . . . .   | D5 . C5 . A4 . | G4 . . . . .
      | C4 . F4 . A4 .     | C5 . . . . .   | D5 . F5 . D5 . | C5 . . . . .
      | A4 . F4 . D4 .     | G4 . . . C5 .  | D5 . . . A4 .  | C5 . . . . .
      | Bb4 . G4 . D5 .    | A4 . . . F4 .  | G4 . . . C4 .  | F4 . . . . .`),
  },
  ornament({ bus, chord, pitch, time, pulse, bar, beat, round }) {
    const branch = round % 4;
    // First an echo an octave up, then leaves between the beats, then a root an octave down.
    if (branch >= 1 && pitch) sound(bus, glass, pitch + 12, time + pulse * 2, 0.017, 2.6, beat % 4 ? 0.6 : -0.6);
    if (branch >= 2 && beat % 2) sound(bus, musicBox, chord[2 + (bar + beat) % 3] + 12, time, 0.013, 1.6, 0.42 - beat * 0.16);
    if (branch >= 3 && beat === 0) sound(bus, bow, chord[0] + 12, time, 0.027, pulse * 6.2, -0.1);
  },
};

const cMinor = {
  Cm: "C2 G2 Eb3 G3 D4", Ab: "Ab1 Eb2 C3 G3 Bb3", Fm: "F2 C3 Ab3 C4 G4", Db: "Db2 Ab2 F3 C4 F4",
  G: "G2 D3 B3 D4 F4", Eb: "Eb2 Bb2 G3 Bb3 F4", Bb: "Bb1 F2 D3 F3 C4",
};

/** Seven uneven links to the chain, four then three, and water coming through the roof. */
const works: Piece = {
  title: "The spare oar",
  beats: 7, strong: [4],
  lead: marimba, bell: 67, linger: 1,
  hand: [[-1, -1, 1, -1, -1, 2, -1], [-1, -1, 1, -1, -1, 3, -1]],
  drive: [[0, 2, 1, 3, 0, 2, 1], [0, 3, 1, 2, 0, 4, 1]],
  calm: {
    pulse: 0.33,
    changes: harmony(cMinor, "Cm Cm Ab Ab | Fm Cm Db G | Cm Eb Ab Bb | Fm Db G Cm"),
    tune: read(`C4 . . G4 F4 . D4 | Eb4 . . . . . .  | C4 . . Eb4 . G4 .  | C5 . . . Bb4 . .
      | Ab4 . . C5 . . G4     | Eb4 . . . . . .  | F4 . . Ab4 . Db5 . | B4 . . . G4 . .
      | C5 . . G4 . Eb5 .     | Bb4 . . . G4 . . | C5 . Bb4 . Ab4 . . | F4 . . D4 . . .
      | C5 . . Ab4 . F4 .     | F4 . . . Db4 . . | D4 . . G4 . B3 .   | C4 . . . . . .`),
  },
  tense: {
    pulse: 0.22,
    changes: harmony(cMinor, "Cm Ab Fm G | Cm Eb Db G"),
    tune: read(`C4 . G4 . F4 . D4 | Eb4 . C5 . Bb4 . Ab4 | Ab4 . F4 . C5 . . | B4 . G4 . D4 . F4
      | Eb5 . D5 . C5 . G4    | Bb4 . G4 . Eb5 . .   | F5 . Db5 . Ab4 . F4 | G4 . B4 . D5 . .`),
  },
  ornament({ bus, chord, time, pulse, step, beat, mood }) {
    if (beat === 0 || beat === 4) sound(bus, marimba, chord[0] + 12, time, mood === "study" ? 0.02 : 0.034, 0.5, beat ? 0.5 : -0.5);
    // Drips fall unevenly but always in the same places, like a leak you get to know.
    const drip = step * 37 % 23;
    if (drip < 3) sound(bus, glass, chord[2 + drip] + 24, time + pulse * 0.4, 0.009, 0.9, drip * 0.6 - 0.6);
  },
};

/** The first call again. Barnaby answers a bar behind, lower, until both land on one note. */
const reunion: Piece = {
  title: "Bring tea",
  beats: 6, strong: [3],
  lead: piano, second: bow, bell: 74, linger: 1.25,
  hand: [[-1, 1, 2, -1, 3, -1], [-1, 1, 3, 4, -1, 2]],
  drive: [[0, 1, 2, 3, 2, 4]],
  calm: {
    pulse: 0.45,
    changes: harmony({
      D: "D2 A2 F#3 A3 E4", G: "G2 D3 G3 B3 F#4", Bm: "B1 F#2 D3 A3 D4", "F#m": "F#2 C#3 E3 A3 C#4", Em: "E2 B2 E3 G3 D4", A: "A1 E2 C#3 G3 B3",
      hush: "D2 A2 D3 A3 D4",
    }, "D G Bm F#m | G D Em A | D F#m G A | Bm G A hush"),
    tune: read(`D4 . A4 G4 . E4 | D4 . . . B3 .   | F#4 . B4 A4 . F#4  | E4 . . C#4 . .
      | G4 . D5 B4 . A4     | F#5 . . . D5 .  | E5 . D5 B4 . G4    | A4 . . C#5 . E5
      | D5 . A5 G5 . E5     | F#5 . . C#5 . . | B4 . D5 G5 . F#5   | E5 . . . C#5 .
      | D5 . F#5 E5 . D5    | B4 . A4 G4 . B4 | E4 . A4 G4 . E4    | D4 . . . . .`),
    answer: read(`. . . . . .      | D3 . A3 G3 . E3 | D3 . . . B3 .     | A3 . . . . .
      | B3 . . D4 . .       | A3 . D4 F#4 . . | G4 . . E4 . .      | C#4 . E4 A4 . .
      | F#4 . . A4 . .      | C#4 . . A4 . .  | G4 . . B4 . .      | A4 . . E4 . .
      | F#4 . . B4 . .      | D4 . . E4 . D4  | C#4 . . E4 . C#4   | D4 . . . . .`),
  },
  // Two bells from one mould, in step at last.
  ornament({ bus, time, pulse, bar, beat, round }) {
    if (bar % 8 === 7 && beat === 3) sound(bus, air, 62, time, 0.02, pulse * 7, 0);
    if (round % 2 && beat % 3 === 2) sound(bus, musicBox, bar % 2 ? 81 : 78, time, 0.006, 1.2, beat === 2 ? -0.4 : 0.4);
  },
};

/** One rower on each side. Neither part is a tune until the other comes in. */
const together: Piece = {
  title: "Room at the oars",
  beats: 6, strong: [3],
  lead: piano, second: marimba, bell: 79, linger: 1,
  colours: [kalimba, reed],
  hand: [[-1, 1, -1, 2, 1, -1], [-1, 1, -1, 3, 1, -1]],
  drive: [[0, 1, 3, 0, 2, 4], [0, 1, 2, 0, 4, 3]],
  calm: {
    pulse: 0.28,
    changes: harmony({
      C: "C2 G2 E3 G3 D4", F: "F2 C3 A3 C4 E4", G: "G2 D3 B3 D4 A4", Am: "A1 E2 C4 E4 G4", Em: "E2 B2 G3 B3 D4", Dm: "D2 A2 F3 A3 E4",
    }, "C F C G | Am F Dm G | C Em F C | Dm F G C"),
    tune: read(`C4 . . G4 . . | A4 . . F4 . . | G4 . . E4 . .  | D4 . . . . .
      | E4 . . A4 . .     | C5 . . A4 . . | F4 . . A4 . .  | B4 . . G4 . .
      | E4 . G4 C5 . B4   | G4 . . E4 . . | A4 . C5 F4 . A4 | G4 . . . . .
      | F4 . . D4 . .     | A4 . . F4 . . | G4 . . B4 . .  | C5 . . . . .`),
    answer: read(`. . E4 . . C5 | . . C5 . . A4 | . . C5 . . G4  | . . B4 . . D5
      | . . C5 . . E5       | . . F5 . . C5 | . . D5 . . F5  | . . D5 . . .
      | G4 . B4 E5 . D5     | B4 . . G4 . . | C5 . E5 A4 . C5 | E5 . . . . .
      | . . A4 . . D5       | . . C5 . . F5 | . . D5 . . F5  | E5 . . . . .`),
  },
};

/** Round bread, shut curtains. A lullaby that keeps forgetting how it ends. */
const cottage: Piece = {
  title: "A light left on",
  beats: 6, strong: [2, 4],
  lead: musicBox, bell: 75, linger: 1.35,
  colours: [celesta, flute],
  hand: [[-1, -1, 2, -1, 3, -1], [-1, -1, 1, -1, 3, -1]],
  drive: [[0, -1, 2, -1, 3, -1]],
  calm: {
    pulse: 0.4,
    changes: harmony({
      Eb: "Eb2 Bb2 G3 Bb3 F4", Ab: "Ab1 Eb2 C4 Eb4 G4", Bb: "Bb1 F2 D4 F4 Ab4", Cm: "C2 G2 Eb3 Bb3 D4", Gm: "G2 D3 Bb3 D4 F4", Fm: "F2 C3 Ab3 C4 Eb4",
    }, "Eb Ab Eb Bb | Cm Gm Ab Bb | Eb Gm Ab Fm | Ab Bb Eb Eb"),
    tune: read(`G4 . . . Bb4 . | C5 . . . Ab4 .   | G4 . . F4 Eb4 .  | F4 . . . . .
      | G4 . . . C5 .      | Bb4 . . . D5 .   | C5 . . Bb4 Ab4 . | F4 . . . Bb4 .
      | Eb5 . . . Bb4 .    | D5 . . . Bb4 .   | C5 . . Bb4 G4 .  | Ab4 . . . C4 .
      | Eb4 . . . C5 .     | Bb4 . Ab4 . D4 . | Eb4 . . . . .    | . . . . . .`),
  },
};

/** A hornpipe for two who will still be friends afterwards. */
const duel: Piece = {
  title: "A fair wager",
  beats: 8, strong: [4],
  lead: harp, bell: 76, linger: 1,
  colours: [reed, marimba],
  hand: [[0, -1, 2, 1, 0, -1, 3, 1], [0, -1, 3, 1, 0, -1, 2, 4]],
  drive: [[0, 2, 1, 3, 0, 2, 1, 4]],
  calm: {
    pulse: 0.205,
    changes: harmony({
      A: "A1 E2 C#4 E4 B4", G: "G2 D3 B3 D4 F#4", D: "D2 A2 F#3 A3 E4", "F#m": "F#2 C#3 A3 C#4 E4", Em: "E2 B2 G3 B3 D4", E: "E2 B2 G#3 B3 D4",
    }, "A G D A | F#m D Em E | A G D A | D G E A"),
    tune: read(`A4 . E5 D5 . B4 C#5 . | B4 . G4 A4 B4 . D5 .  | F#5 . D5 A4 . B4 D5 . | C#5 . A4 . E4 . . .
      | F#4 . A4 C#5 . E5 C#5 .   | D5 . F#5 D5 . A4 F#4 . | G4 . B4 E5 . D5 B4 .  | G#4 . B4 . E5 . . .
      | A5 . E5 C#5 . D5 E5 .     | D5 . B4 G4 . A4 B4 .  | A4 . D5 F#5 . E5 D5 .  | E5 . C#5 . A4 . . .
      | F#5 . D5 . A4 . F#4 .     | G4 . B4 . D5 . G5 .   | E5 . D5 B4 . G#4 E4 .  | A4 . . . E4 . . .`),
  },
};

/** For every lesson beyond the lake: the ferry call, heading out past the edge of the chart. */
const atlas: Piece = {
  title: "Past the edge of the chart",
  beats: 6, strong: [3],
  lead: piano, bell: 77,
  colours: [flute, glass],
  hand: [[-1, 1, 2, -1, 3, 4], [-1, 1, 2, 4, 3, -1]],
  drive: [[0, 2, 3, 1, 2, 4], [0, 3, 2, 1, 4, 2]],
  calm: {
    pulse: 0.41,
    changes: harmony({
      Bb: "Bb1 F2 D3 A3 C4", "C/Bb": "Bb1 G2 E3 G3 C4", Gm: "G2 D3 Bb3 D4 F4", F: "F2 C3 A3 C4 G4", Dm: "D2 A2 F3 C4 E4", C: "C2 G2 E3 G3 D4",
    }, "Bb C/Bb Gm F | Bb Dm Gm C | Dm Bb F C | Gm Dm C/Bb Bb"),
    tune: read(`Bb4 . F5 E5 . C5 | D5 . . C5 . G4 | Bb4 . D5 G5 . F5 | C5 . . A4 . .
      | D5 . F5 Bb4 . C5     | A4 . . F4 . .  | G4 . Bb4 D5 . C5 | G4 . . E4 . .
      | F4 . A4 D5 . E5      | F5 . . D5 . Bb4 | C5 . F4 A4 . G4 | E4 . G4 C5 . .
      | D5 . C5 Bb4 . G4     | A4 . . D5 . .  | C5 . E5 G4 . A4  | Bb4 . . . . .`),
  },
  tense: {
    pulse: 0.275,
    changes: harmony({
      Gm: "G2 D3 Bb3 D4 A4", Bb: "Bb1 F2 D3 A3 C4", C: "C2 G2 E3 G3 D4", Dm: "D2 A2 F3 A3 E4", A7: "A1 E2 C#4 E4 G4", D7: "D2 A2 F#3 C4 E4",
    }, "Gm Bb C Dm | Gm Bb A7 D7"),
    tune: read(`G4 . D5 C5 . Bb4 | D5 . Bb4 F4 . .  | E4 . G4 C5 . E5 | D5 . . A4 . F4
      | Bb4 . D5 G5 . F5     | F5 . D5 Bb4 . F4 | C#5 . E5 A4 . G4 | F#4 . A4 C5 . D5`),
  },
  // A compass needle finding north.
  ornament({ bus, chord, time, pulse, bar, beat, mood }) {
    if (bar % 4 !== 3 || beat < 3 || mood === "study") return;
    sound(bus, glass, chord[7 - beat] + 12, time + pulse * 0.5, 0.012, 1.4, 0.8 - (beat - 3) * 0.4);
  },
};

export const placePieces = { tree, works, reunion, together, cottage, duel, atlas };
