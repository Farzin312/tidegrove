import { harmony, read, type Moment, type Piece } from "./score-notation";
import { glass, harp, marimba, musicBox, piano, bow, sound } from "./score-voices";

// Every place remembers the ferry call from the pier (1 · 5 4 · 2) in its own way.

/** Three bells to a stem, four stems to a bundle. The wisp sings each note back. */
const bells: Piece = {
  title: "Three to a stem",
  beats: 12, strong: [3, 6, 9],
  lead: musicBox, bell: 74,
  hand: [[-1, 1, 2, -1, 3, -1, 1, -1, 2, -1, 3, -1], [-1, 1, 3, -1, 2, -1, 1, -1, 3, -1, 4, -1]],
  drive: [[0, 2, 3, 1, 3, 2, 0, 2, 3, 1, 4, 3], [0, 3, 2, 1, 2, 3, 0, 3, 4, 1, 3, 2]],
  calm: {
    pulse: 0.235,
    changes: harmony({
      G: "G2 D3 B3 D4 A4", Em: "E2 B2 G3 B3 D4", C: "C2 G2 E3 B3 D4", D: "D2 A2 F#3 C4 E4",
      Bm: "B1 F#2 D4 F#4 A4", Am: "A1 E2 C4 E4 G4",
    }, "G Em C D | G Bm Am D"),
    tune: read(`G4 . D5 C5 . A4 B4 . . G4 . .  | E4 . B4 A4 . F#4 G4 . . . . .
      | E4 . G4 C5 . E5 D5 . . B4 . .          | A4 . F#4 D4 . E4 F#4 . . . . .
      | G4 . D5 C5 . A4 B4 . D5 G5 . .         | F#5 . D5 B4 . F#4 A4 . . B4 . .
      | C5 . E5 D5 . C5 A4 . C5 B4 . A4        | F#4 . A4 D4 . . . . . . . .`),
  },
  tense: {
    pulse: 0.16,
    changes: harmony({
      Em: "E2 B2 G3 B3 F#4", C: "C2 G2 E3 B3 G4", Am: "A1 E2 C4 E4 G4", B7: "B1 F#2 D#3 A3 F#4", G: "G2 D3 B3 D4 A4",
    }, "Em C Am B7 | Em G Am B7"),
    tune: read(`E4 . B4 A4 . F#4 G4 . E4 B3 . . | E4 . G4 C5 . B4 A4 . G4 E4 . .
      | A4 . C5 E5 . D5 C5 . A4 E4 . .          | D#4 . F#4 B4 . A4 F#4 . . D#4 . .
      | G4 . B4 E5 . D5 B4 . G4 E4 . .          | D5 . B4 G4 . A4 B4 . . D5 . .
      | C5 . B4 A4 . G4 F#4 . E4 C4 . .         | B4 . . A4 . F#4 D#4 . . . . .`),
  },
  ornament({ bus, pitch, time, pulse, beat, mood }) {
    if (pitch && mood !== "study") sound(bus, musicBox, pitch < 72 ? pitch + 12 : pitch, time + pulse * 3, 0.015, 1.5, beat % 6 ? 0.62 : -0.62);
  },
};

/** Two parts to three. The tune waltzes while the garden keeps six-eight; moths tremble over both. */
const wings: Piece = {
  title: "Lilies on the far shore",
  beats: 6, strong: [3],
  lead: glass, bell: 76,
  hand: [[-1, 1, -1, 2, -1, 3], [-1, 1, -1, 3, -1, 2]],
  drive: [[0, 2, 3, 1, 2, 4], [0, 3, 2, 1, 4, 3]],
  calm: {
    pulse: 0.37,
    changes: harmony({
      "F#m": "F#2 C#3 A3 C#4 E4", D: "D2 A2 F#3 C#4 E4", A: "A1 E2 C#4 E4 B4", E: "E2 B2 G#3 B3 F#4",
      Bm: "B1 F#2 D4 F#4 A4", "C#m": "C#2 G#2 E3 B3 E4",
    }, "F#m D A E | F#m D Bm C#m | D A E F#m | D Bm E A"),
    tune: read(`C#5 . F#4 . G#4 . | A4 . . . F#4 .   | E4 . A4 . B4 .   | G#4 . . . . .
      | C#5 . F#4 . A4 .        | F#5 . E5 . C#5 . | D5 . B4 . F#4 .  | G#4 . . . . B4
      | C#5 . D5 . F#5 .        | E5 . . C#5 . A4  | B4 . E5 . G#4 .  | A4 . . . . .
      | F#4 . A4 . D5 .         | C#5 . B4 . F#4 . | G#4 . . B4 . .   | A4 . . . . .`),
  },
  tense: {
    pulse: 0.255,
    changes: harmony({
      "F#m": "F#2 C#3 A3 C#4 G#4", D: "D2 A2 F#3 A3 E4", Bm: "B1 F#2 D4 F#4 A4", "C#7": "C#2 G#2 F3 B3 G#4", A: "A1 E2 C#4 E4 B4",
    }, "F#m D Bm C#7 | F#m A D C#7"),
    tune: read(`F#4 . A4 C#5 . B4 | A4 . F#4 D4 . .  | B4 . D5 F#5 . E5 | C#5 . G#4 F4 . .
      | C#5 . F#5 . E5 .        | C#5 . A4 . E4 .  | F#4 . A4 . D5 .  | C#5 . B4 . G#4 .`),
  },
  ornament({ bus, chord, time, pulse, bar, beat, round, mood }) {
    if (beat !== 4 || (bar + round) % 2 === 0 || mood === "study") return;
    for (let i = 0; i < 6; i++) {
      sound(bus, glass, chord[3 + i % 2] + 12, time + i * pulse * 0.3, 0.0045 + 0.0012 * Math.min(i, 5 - i), 0.5, 0.15 + i * 0.1);
    }
  },
};

/** A bar of crotchets read from the other pan of the scale. */
const mirrored = (bars: number[][]) => bars.map(bar => bar.map((_, i) => i % 2 ? 0 : bar[6 - i])).reverse();
const crownChords = { Am: "A1 E2 B3 C4 E4", D: "D2 A2 F#3 A3 E4", Em: "E2 B2 G3 B3 D4", C: "C2 G2 E3 B3 D4", G: "G2 D3 B3 D4 F#4" };
const crownRoad = harmony(crownChords, "Am D Am Em | C G D Am");
const crownTune = read(`A4 . E4 . A4 . B4 . | A4 . . . F#4 . D4 . | E4 . C5 . B4 . A4 . | B4 . . . G4 . . .
  | E5 . D5 . C5 . G4 . | B4 . . . D5 . B4 .  | A4 . F#4 . A4 . E4 . | A4 . . . . . . .`);

/** What is done to one side is done to the other. The second half is the first, backwards. */
const crown: Piece = {
  title: "An equal weight",
  beats: 8, strong: [4],
  lead: piano, bell: 76,
  hand: [[-1, -1, 1, -1, 3, -1, 1, -1], [-1, -1, 1, -1, 4, -1, 2, -1]],
  drive: [[0, -1, 1, 2, 0, -1, 1, 3], [0, -1, 1, 3, 0, 2, 1, 4]],
  calm: {
    pulse: 0.335,
    changes: [...crownRoad, ...[...crownRoad].reverse()],
    tune: [...crownTune, ...mirrored(crownTune)],
  },
  tense: {
    pulse: 0.235,
    changes: harmony({
      ...crownChords, Am: "A1 E2 A3 C4 E4", F: "F2 C3 A3 C4 E4", E: "E2 B2 G#3 B3 D4", Dm: "D2 A2 F3 A3 E4",
    }, "Am F G E | Am Dm E Am"),
    tune: read(`A4 . . E4 A4 . C5 . | C5 . . A4 F4 . . . | B4 . . G4 B4 . D5 . | E5 . D5 B4 G#4 . . .
      | E5 . . C5 A4 . B4 .     | F5 . E5 . D5 . A4 .  | B4 . . G#4 E4 . G#4 . | A4 . . . . . . .`),
  },
  // Two low strings trade places, left pan then right.
  ornament({ bus, chord, time, pulse, beat, mood }) {
    if (beat % 4 === 0 && mood !== "study") sound(bus, bow, chord[beat ? 1 : 0] + 12, time, 0.017, pulse * 4.4, beat ? 0.6 : -0.6);
  },
};

/** The lake breathes in over two bars and out over two. Barnaby's promise lies low in the strings. */
const tides: Piece = {
  title: "Back by morning",
  beats: 12, strong: [6],
  lead: bow, bell: 74, swell: 0.34, linger: 1.3,
  hand: [[0, 1, 2, 3, 4, 3, 2, 3, 4, 3, 2, 1], [0, 1, 3, 2, 4, 3, 4, 2, 3, 2, 1, 2]],
  drive: [[0, 1, 2, 3, 4, 3, 0, 1, 2, 3, 4, 2], [0, 2, 1, 3, 2, 4, 0, 2, 1, 3, 4, 3]],
  calm: {
    pulse: 0.25,
    changes: harmony({
      Bm: "B1 F#2 D3 F#3 C#4", G: "G2 D3 B3 D4 F#4", D: "D2 A2 F#3 A3 E4", A: "A1 E2 C#3 A3 E4",
      Em: "E2 B2 G3 B3 F#4", sus: "F#2 C#3 F#3 B3 C#4", "F#7": "F#2 C#3 E3 A#3 C#4",
    }, "Bm G D A | Em Bm sus F#7 | G D Em Bm | G A sus Bm"),
    tune: read(`F#4 . . . . . B4 . . A4 . . | G4 . . . . . D4 . . . . .
      | F#4 . . A4 . . D5 . . . . .       | C#5 . . . . . . . . B4 . A4
      | G4 . . . . . B4 . . E5 . .        | D5 . . . . . B4 . . . . .
      | C#5 . . . . . B4 . . . . .        | A#4 . . . . . . . . . . .
      | B4 . . . . . D5 . . G5 . .        | F#5 . . . . . D5 . . A4 . .
      | G4 . . B4 . . E5 . . . . .        | D5 . . . . . . . . . . .
      | D5 . . . . . B4 . . G4 . .        | A4 . . . . . C#5 . . E5 . .
      | C#5 . . . . . B4 . . F#4 . .      | B4 . . . . . . . . . . .`),
  },
  tense: {
    pulse: 0.155,
    changes: harmony({
      Bm: "B1 F#2 D3 F#3 C#4", G: "G2 D3 B3 D4 F#4", Em: "E2 B2 G3 B3 F#4", "F#7": "F#2 C#3 E3 A#3 C#4", A: "A1 E2 C#3 A3 E4",
    }, "Bm G Em F#7 | Bm A G F#7"),
    tune: read(`B4 . . F#4 . . B4 . C#5 D5 . . | D5 . . B4 . . G4 . . . . .
      | E4 . . G4 . . B4 . C#5 E5 . .        | C#5 . . A#4 . . F#4 . . . . .
      | D5 . C#5 B4 . . F#5 . . D5 . .       | E5 . . C#5 . . A4 . . E4 . .
      | B4 . A4 G4 . . D5 . . B4 . .         | A#4 . . C#5 . . E5 . . C#5 . .`),
  },
};

/** Lights that come in pairs. Above the tune, four lamps count the bars in binary. */
const stars: Piece = {
  title: "Stop looking under the water",
  beats: 8, strong: [4],
  lead: glass, bell: 79, linger: 1.2,
  hand: [[-1, -1, 1, -1, -1, 3, -1, -1], [-1, -1, 1, -1, -1, 2, -1, 4]],
  drive: [[0, 0, -1, 2, 3, -1, 1, 2], [0, 0, -1, 3, 2, -1, 1, 4]],
  calm: {
    pulse: 0.31,
    changes: harmony({
      C: "C2 G2 E3 B3 F#4", "D/C": "C2 A2 F#3 A3 D4", Em: "E2 B2 G3 D4 F#4", Bm: "B1 F#2 D4 F#4 A4",
      G: "G2 D3 B3 D4 A4", Am: "A1 E2 C4 E4 G4",
    }, "C D/C C D/C | Em Bm C G | Am C Em D/C | C D/C G C"),
    tune: read(`G4 G4 . . F#4 . . . | . . . . A4 A4 . D5 | B4 . . . . . G4 .   | F#4 . . . . . . .
      | B4 B4 . . G4 . . E4     | F#4 . . . D5 D5 . .  | E5 . . . B4 . . .   | D5 . . . . . . .
      | C5 C5 . . E5 . . .      | G5 . . . F#5 . E5 .  | B4 . . . . . G4 G4  | A4 . . . F#4 . . .
      | G4 . . B4 . . E5 .      | D5 D5 . . A4 . . .   | B4 . . . A4 . . .   | G4 . . . . . . .`),
  },
  tense: {
    pulse: 0.215,
    changes: harmony({
      Em: "E2 B2 G3 B3 F#4", C: "C2 G2 E3 B3 D4", Am: "A1 E2 C4 E4 G4", B7: "B1 F#2 D#3 A3 F#4", F: "F2 C3 A3 C4 E4",
    }, "Em C Am B7 | Em F Am B7"),
    tune: read(`E4 E4 . B4 B4 . G4 . | E5 E5 . C5 . . G4 . | A4 A4 . E5 E5 . C5 . | D#5 . . B4 F#4 . . .
      | G4 G4 . E5 E5 . B4 .     | A4 A4 . C5 E5 . . . | C5 . B4 . A4 . E4 .   | F#4 F#4 . A4 . . D#4 .`),
  },
  ornament({ bus, chord, time, bar, beat, round, mood }) {
    if (beat % 2 || mood === "study") return;
    const place = beat / 2;
    const lit = (bar + round * 5 + 1) >> (3 - place) & 1;
    if (lit) sound(bus, glass, chord[4] + 12, time + 0.02, 0.011, 1.3, -0.6 + place * 0.4);
  },
};

/** The ferry call played backwards: 2 · 4 5 · 1. A three-toothed cog turns against bars of eight. */
const gears: Piece = {
  title: "A hairpin in the works",
  beats: 8, strong: [3, 6],
  lead: marimba, bell: 75, linger: 1,
  hand: [[-1, 1, 2, 0, 1, 2, 1, 3], [-1, 1, 3, 0, 1, 3, 1, 2]],
  drive: [[0, 2, 1, 0, 3, 1, 0, 2], [0, 3, 1, 0, 2, 1, 0, 4]],
  calm: {
    pulse: 0.25,
    changes: harmony({
      Ab: "Ab2 Eb3 C4 Eb4 Bb4", Eb: "Eb2 Bb2 G3 Bb3 F4", Fm: "F2 C3 Ab3 C4 Eb4", Db: "Db2 Ab2 F3 C4 Eb4",
      Cm: "C2 G2 Eb3 G3 Bb3", Bbm: "Bb1 F2 Db4 F4 Ab4",
    }, "Ab Eb Fm Db | Ab Cm Db Eb | Fm Cm Db Ab | Bbm Eb Ab Ab"),
    tune: read(`Bb4 . Db5 Eb5 . . Ab4 . | G4 . . Bb4 . . Eb4 .   | F4 . Ab4 C5 . . Bb4 .  | Ab4 . . F4 . . . .
      | Bb4 . Db5 Eb5 . . C5 .      | Eb5 . . G4 . . Bb4 .   | C5 . Ab4 F4 . . Ab4 .  | Bb4 . . . . . . .
      | C5 . . Ab4 . . F4 .         | G4 . Bb4 Eb5 . . C5 .  | F5 . . Eb5 . Db5 . Ab4 | C5 . . . . . Eb4 .
      | Db5 . . Bb4 . . F4 .        | G4 . Bb4 Db5 . . Bb4 . | C5 . . Ab4 . . Eb4 .   | Ab4 . . . . . . .`),
  },
  tense: {
    pulse: 0.2,
    changes: harmony({
      Fm: "F2 C3 Ab3 C4 G4", Db: "Db2 Ab2 F3 C4 Eb4", Bbm: "Bb1 F2 Db4 F4 Ab4", C7: "C2 G2 E3 Bb3 G4", Ab: "Ab2 Eb3 C4 Eb4 Bb4",
    }, "Fm Db Bbm C7 | Fm Ab Db C7"),
    tune: read(`C5 . Ab4 F4 . . C4 . | F4 . Ab4 Db5 . . C5 . | Bb4 . Db5 F5 . . Db5 . | E5 . . C5 . Bb4 G4 .
      | Ab4 . C5 F5 . . Eb5 .    | Eb5 . C5 Ab4 . . Eb4 . | F4 . Ab4 . Db5 . F5 .  | E5 . . C5 . . G4 .`),
  },
  ornament({ bus, chord, time, step, mood }) {
    if (mood === "study") return;
    if (step % 3 === 0) sound(bus, marimba, chord[3] + 12, time + 0.01, 0.013, 0.34, 0.55);
    if (step % 6 === 0) sound(bus, marimba, chord[1] + 12, time + 0.02, 0.02, 0.5, -0.55);
  },
};

/** Morse as key-down lengths, one unit to the eighth. Spaces and slashes are two dark units each. */
const morse = (code: string) => [...code].flatMap(mark => mark === "." ? [1, 0] : mark === "-" ? [3, 0, 0, 0] : [0, 0]);
const dark = morse(" ".repeat(8));
const outbound = morse("-.-. --- -- .. -. --. / .... --- -- .");
const signal = [...outbound, ...dark, ...morse("-... .-. .. -. --. / - . .-"), ...dark];

// Light does not change key. B hangs over every chord in the piece.
function lamp({ bus, step, time, pulse, mood }: Moment) {
  const at = step % signal.length;
  if (mood === "study" || !signal[at]) return;
  const ours = at < outbound.length;
  sound(bus, ours ? musicBox : glass, 83, time + 0.02, ours ? 0.0075 : 0.011, pulse * signal[at] + 0.12, ours ? -0.6 : 0.6);
}

/** COMING HOME crosses the lake in real Morse. A while later, so does BRING TEA. */
const program: Piece = {
  title: "Two words of light",
  beats: 8, strong: [3, 6],
  lead: piano, second: harp, bell: 76, linger: 1,
  hand: [[-1, 1, 2, -1, 3, -1, 2, 4], [-1, 1, 3, -1, 2, -1, 4, 3]],
  drive: [[0, 2, 3, 1, 2, 4, 1, 3], [0, 3, 2, 1, 4, 2, 1, 2]],
  calm: {
    pulse: 0.27,
    changes: harmony({
      E: "E2 B2 G#3 B3 F#4", A: "A1 E2 C#4 E4 G#4", B: "B1 F#2 B3 D#4 F#4", "C#m": "C#2 G#2 E3 B3 D#4",
      "F#m": "F#2 C#3 A3 C#4 E4", "G#m": "G#2 D#3 B3 D#4 F#4",
    }, "E A E B | C#m A F#m B | E G#m A E | F#m B A E"),
    tune: read(`B4 . G#4 E5 . . . .  | . . . . C#5 . E5 .    | B4 . G#4 F#5 . E5 . . | D#5 . . . B4 . . .
      | E4 . G#4 C#5 . . . .     | E5 . . C#5 . . A4 .    | C#5 . A4 F#5 . . E5 .  | D#5 . . . F#4 . . .
      | B4 . G#4 E5 . . B4 .     | D#5 . . . . . B4 .     | C#5 . E5 A5 . . G#5 .  | E5 . . . . . B4 .
      | A4 . C#5 . F#5 . E5 .    | D#5 . . C#5 . . B4 .   | C#5 . A4 E5 . . . .    | B4 . . . E4 . . .`),
    answer: read(`. . . . . . . .    | E4 . C#4 A4 . . . .    | . . . . . . . .       | . . . . F#4 . A4 .
      | . . . . . . B4 .         | . . . . . . . .        | . . . . . . . .        | . . B4 . A4 . . .
      | . . . . . . . .          | F#4 . D#4 B4 . . . .   | . . . . . . . .        | G#4 . E4 B4 . . . .
      | . . . . . . . .          | . . . . . . . .        | . . . . C#4 . A3 .     | G#4 . . . . . . .`),
  },
  tense: {
    pulse: 0.205,
    changes: harmony({
      "C#m": "C#2 G#2 E3 G#3 D#4", A: "A1 E2 C#4 E4 G#4", "F#m": "F#2 C#3 A3 C#4 E4", "G#7": "G#2 D#3 C4 D#4 F#4", B: "B1 F#2 B3 D#4 F#4",
    }, "C#m A F#m G#7 | C#m B A G#7"),
    tune: read(`C#5 . G#4 E5 . . D#5 . | C#5 . A4 E4 . . A4 .  | F#4 . A4 C#5 . . F#5 . | D#5 . C5 G#4 . . . .
      | E5 . C#5 G#5 . . E5 .      | F#5 . . D#5 . . B4 .  | C#5 . E5 A5 . . E5 .   | G#5 . F#5 D#5 . . C5 .`),
  },
  ornament: lamp,
};

export const chapterPieces = { bells, wings, crown, tides, stars, gears, program };
