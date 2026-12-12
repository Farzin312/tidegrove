import { harmony, read, type Piece } from "./score-notation";
import { bow, celesta, flute, glass, harp, hum, kalimba, marimba, musicBox, piano, reed, sound } from "./score-voices";

// The four families of Learning Atlas realms beyond the lake. Each one still remembers the ferry
// call from the pier (1 · 5 4 · 2), but hears it in its own metre, mode and workshop of instruments.

/**
 * Computing: Pip's hive counter, the weaver's loom, the fishmonger's scale and the village hall's
 * one computer. Ten eighths to the bar, three and three and two and two, in D dorian. Over it a
 * shift register lights a different pattern of bits each bar.
 */
const computing: Piece = {
  title: "A clean yes",
  beats: 10, strong: [3, 6, 8],
  lead: celesta, second: marimba, bell: 74, linger: 1.12,
  colours: [kalimba, musicBox],
  hand: [[-1, 1, 2, -1, 3, 4, -1, 2, -1, 3], [-1, 1, 3, -1, 2, 4, -1, 3, -1, 2]],
  drive: [[0, 2, 3, 0, 2, 3, 0, 4, 0, 3], [0, 3, 2, 0, 3, 4, 0, 2, 1, 3]],
  calm: {
    pulse: 0.24,
    changes: harmony({
      Dm: "D2 A2 F3 C4 E4", G: "G2 D3 B3 D4 F4", F: "F2 C3 A3 C4 E4", C: "C2 G2 E3 G3 D4",
      Am: "A1 E2 C4 E4 G4", Bb: "Bb1 F2 D3 F3 C4", Em: "E2 B2 G3 B3 D4", A: "A1 E2 C#4 E4 G4",
    }, "Dm G Dm G | F C Dm Am | Bb F C G | Dm Em G A"),
    tune: read(`D5 . . A4 . G4 F4 . E4 .  | D4 . . G4 . A4 B4 . D5 .  | F5 . . E5 . D5 C5 . A4 .  | B4 . . . . . G4 . . .
      | A4 . . C5 . F5 E5 . C5 .         | D5 . . C5 . E5 G5 . E5 .  | F5 . . E5 . D5 A4 . . .   | E5 . . C5 . . A4 . G4 .
      | F4 . . Bb4 . C5 D5 . F5 .        | E5 . . C5 . A4 F4 . A4 .  | G4 . . C5 . D5 E5 . G5 .  | F5 . . D5 . B4 G4 . . .
      | D5 . . A4 . G4 E4 . F4 .         | G4 . . B4 . D5 E5 . . .   | D5 . . B4 . G4 F4 . D4 .  | E4 . . A4 . . C#5 . . .`),
  },
  // Lead holds long notes while the marimba asks short questions in the gaps.
  bridge: {
    pulse: 0.25,
    changes: harmony({
      Bb: "Bb1 F2 D3 F3 C4", C: "C2 G2 E3 G3 D4", Am: "A1 E2 C4 E4 G4", Dm: "D2 A2 F3 A3 E4",
      Gm: "G2 D3 Bb3 D4 F4", F: "F2 C3 A3 C4 E4", A: "A1 E2 C#4 E4 G4",
    }, "Bb C Am Dm | Gm C F A"),
    tune: read(`D5 . . . . . C5 . . .  | E5 . . . . . G5 . . .  | E5 . . D5 . . C5 . . .  | A4 . . . . . . . . .
      | Bb4 . . . . . D5 . . .       | C5 . . . . . E5 . . .  | F5 . . E5 . . C5 . . .  | C#5 . . . . . E5 . . .`),
    answer: read(`. . . . . . . . F4 G4  | . . . C5 . . . . E4 .  | . . . . . . . . A4 B4   | . . . D5 . E5 F5 . A5 .
      | . . . G4 . . . . F4 .        | . . . G4 . A4 . . Bb4 . | . . . . . . . . A4 .   | . . . A4 . . . . G4 .`),
  },
  tense: {
    pulse: 0.17,
    changes: harmony({
      Dm: "D2 A2 F3 A3 E4", Bb: "Bb1 F2 D3 F3 C4", Gm: "G2 D3 Bb3 D4 F4", A7: "A1 E2 C#4 E4 G4", C: "C2 G2 E3 G3 D4",
    }, "Dm Bb Gm A7 | Dm C Bb A7"),
    tune: read(`D5 . A4 G4 . E4 F4 . A4 .  | Bb4 . F4 D5 . C5 Bb4 . F4 . | G4 . Bb4 D5 . F5 G5 . D5 . | E5 . C#5 A4 . G4 E4 . C#4 .
      | D5 . F5 A5 . G5 F5 . E5 .        | E5 . G5 C5 . D5 E5 . G4 .   | F5 . D5 Bb4 . C5 D5 . F4 .  | E5 . . C#5 . . A4 . E4 .`),
  },
  study: {
    pulse: 0.27,
    changes: harmony({
      Dm: "D2 A2 F3 C4 E4", F: "F2 C3 A3 C4 E4", C: "C2 G2 E3 G3 D4", G: "G2 D3 B3 D4 F4", Bb: "Bb1 F2 D3 F3 C4", Asus: "A1 E2 D4 E4 A4",
    }, "Dm F C G | Dm Bb F Asus"),
    tune: read(`A4 . . . . . . . . .  | C5 . . . . . A4 . . .  | G4 . . . . . . . . .  | B4 . . . . . D5 . . .
      | F4 . . . . . A4 . . .        | D5 . . . . . . . . .   | C5 . . . . . A4 . . .  | E4 . . . . . . . . .`),
  },
  // Ten bits, rotated one place each bar and three each pass, so no two bars light the same.
  ornament({ bus, chord, time, bar, beat, round, mood }) {
    const urgent = mood === "battle" || mood === "guardian";
    if (mood === "study" || (!urgent && round % 2 === 0)) return;
    if ((0b1011001010 >> (beat + bar + round * 3) % 10) & 1) {
      sound(bus, musicBox, chord[2 + beat % 3] + 12, time + 0.012, urgent ? 0.011 : 0.008, 0.45, beat / 9 * 1.2 - 0.6);
    }
  },
};

/**
 * Machines: the bread van, the dairy wall, the egg incubator and the orchard aqueduct. A slip jig in
 * nine with a workshop reed in G mixolydian, a bowed bass answering, and the bench ticking in threes.
 */
const machines: Piece = {
  title: "Oil on the hinges",
  beats: 9, strong: [3, 6],
  lead: reed, second: bow, bell: 74, linger: 1.1,
  colours: [marimba, piano],
  hand: [[-1, 1, 2, -1, 1, 3, -1, 2, 4], [-1, 2, 3, -1, 1, 2, -1, 3, 2]],
  drive: [[0, 2, 3, 0, 2, 3, 0, 2, 4], [0, 3, 2, 0, 4, 3, 0, 1, 2]],
  calm: {
    pulse: 0.2,
    changes: harmony({
      G: "G2 D3 B3 D4 A4", F: "F2 C3 A3 C4 G4", C: "C2 G2 E3 G3 D4", D: "D2 A2 F#3 A3 E4",
      Em: "E2 B2 G3 B3 D4", Am: "A1 E2 C4 E4 G4",
    }, "G F G C | G F C D | Em C G Am | C F G G"),
    tune: read(`G4 . . D5 . C5 A4 . B4  | C5 . A4 F4 . A4 C5 . .  | B4 . . D5 . B4 G4 . A4  | E5 . D5 C5 . . G4 . .
      | B4 . . D5 . E5 F5 . D5      | C5 . . A4 . C5 F5 . E5  | E5 . . G5 . E5 C5 . D5  | F#5 . . E5 . D5 A4 . .
      | G5 . . E5 . D5 B4 . .       | C5 . . E5 . F5 G5 . E5  | D5 . . B4 . G4 D4 . G4  | A4 . . C5 . E5 A5 . G5
      | E5 . . C5 . G4 E4 . G4      | A4 . . C5 . A4 F4 . .   | G4 . . D5 . C5 A4 . .   | G4 . . . . . . . .`),
  },
  bridge: {
    pulse: 0.21,
    changes: harmony({
      C: "C2 G2 E3 G3 D4", Am: "A1 E2 C4 E4 G4", F: "F2 C3 A3 C4 G4", G: "G2 D3 B3 D4 A4", Em: "E2 B2 G3 B3 D4", D7: "D2 A2 F#3 C4 E4",
    }, "C Am F G | C Em F D7"),
    tune: read(`E5 . . . . . D5 . C5  | C5 . . . . . A4 . .  | A4 . . C5 . . F5 . .  | D5 . . . . . . . .
      | E5 . . . . . G5 . .        | B4 . . . . . E5 . .  | C5 . . A4 . . F4 . .  | F#4 . . . . . A4 . C5`),
    answer: read(`. . . G4 . . . . .   | . . . E4 . . . . G4  | . . . . . . . . A4    | . . . B4 . A4 G4 . .
      | . . . C5 . . . . E5        | . . . G4 . . . . B4  | . . . . . . . . C5    | . . . D4 . . . . .`),
  },
  tense: {
    pulse: 0.16,
    changes: harmony({
      Gm: "G2 D3 Bb3 D4 A4", Eb: "Eb2 Bb2 G3 Bb3 D4", F: "F2 C3 A3 C4 G4", D7: "D2 A2 F#3 C4 E4", Bb: "Bb1 F2 D3 F3 C4",
    }, "Gm Eb F D7 | Gm Bb F D7"),
    tune: read(`G4 A4 Bb4 D5 . C5 A4 Bb4 G4  | Bb4 . G4 Eb5 . D5 Bb4 . G4 | A4 . C5 F5 . E5 C5 . A4  | F#4 . A4 D5 . C5 A4 . F#4
      | D5 . Bb4 G5 . F5 D5 . Bb4         | F5 . D5 Bb4 . C5 D5 . F5   | C5 . A4 F4 . G4 A4 . C5  | D5 . C5 A4 . F#4 D4 . .`),
  },
  study: {
    pulse: 0.24,
    changes: harmony({
      G: "G2 D3 B3 D4 A4", Em: "E2 B2 G3 B3 D4", C: "C2 G2 E3 G3 D4", D: "D2 A2 F#3 A3 E4", Am: "A1 E2 C4 E4 G4",
    }, "G Em C D | G C Am D"),
    tune: read(`B4 . . . . . . . .  | G4 . . . . . B4 . .  | E5 . . . . . . . .  | D5 . . . . . A4 . .
      | B4 . . . . . D5 . .        | C5 . . . . . G4 . .  | A4 . . . . . E4 . .  | F#4 . . . . . . . .`),
  },
  // The bench ticks on every three in the second bar of each pair, and a flywheel winds up into each new phrase.
  ornament({ bus, chord, time, bar, beat, mood }) {
    if (mood === "study") return;
    const urgent = mood === "battle" || mood === "guardian";
    if (beat % 3 === 0 && (bar % 2 === 1 || urgent)) sound(bus, marimba, chord[0] + 24, time + 0.005, urgent ? 0.016 : 0.011, 0.25, beat === 3 ? 0.5 : -0.5);
    if (bar % 4 === 3 && beat >= 6) sound(bus, marimba, chord[beat - 5] + 12, time + 0.01, 0.014, 0.5, 0.3);
  },
};

/**
 * Cosmos: starlight, orbits, the fjord's second sun, the weather diary and the deep stone. Slow, in
 * E-flat lydian, so the ferry call comes back with its fourth raised (1 · 5 #4 · 2). A wooden flute,
 * far glass answering like a signal from across the water, and two lights slowly orbiting the stereo field.
 */
const cosmos: Piece = {
  title: "Light that left long ago",
  beats: 8, strong: [4],
  lead: flute, second: glass, bell: 75, swell: 0.3, linger: 1.3,
  colours: [bow, glass],
  hand: [[-1, -1, 2, -1, 3, -1, 4, -1], [-1, -1, 3, -1, 2, -1, 4, -1]],
  drive: [[0, 2, 3, 4, 0, 3, 2, 4], [0, 3, 4, 2, 0, 2, 3, 1]],
  calm: {
    pulse: 0.4,
    changes: harmony({
      Eb: "Eb2 Bb2 G3 D4 F4", "F/Eb": "Eb2 C3 F3 A3 C4", Cm: "C2 G2 Eb3 Bb3 D4", Gm: "G2 D3 Bb3 D4 F4",
      Ab: "Ab1 Eb2 C3 G3 Bb3", Bb: "Bb1 F2 D3 F3 C4",
    }, "Eb F/Eb Eb F/Eb | Cm Gm Ab Bb | Eb F/Eb Gm Cm | Ab Bb Eb Eb"),
    tune: read(`Eb5 . . . Bb4 . . .  | A4 . . . F4 . . .   | G4 . . Bb4 D5 . . .  | C5 . . . . . . .
      | Eb5 . . . G5 . . .         | F5 . . D5 Bb4 . . .  | C5 . . . Eb5 . . .   | D5 . . . . . F4 .
      | G4 . . . Bb4 . Eb5 .       | F5 . . . A5 . . .    | G5 . . F5 D5 . . .   | Eb5 . . . C5 . . .
      | Eb5 . . C5 Ab4 . . .       | F5 . . . D5 . . .    | Eb5 . . . . . . .    | . . . . . . . .`),
    answer: read(`. . . . . . . .  | . . . . . . Eb5 .  | . . . . . . . .  | . . F5 . A5 . G5 .
      | . . . . . . . .          | . . . . . . G4 .   | . . . . . . . .  | . . Bb4 . F5 . . .
      | . . . . . . . .          | . . . . . . C5 .   | . . . . . . . .  | . . . . . . G5 .
      | . . . . . . . .          | . . Bb4 . . . . .  | . . . . . . . .  | . . . . . . . .`),
  },
  // Deep time: the same light seen from the relative minor.
  bridge: {
    pulse: 0.42,
    changes: harmony({
      Cm: "C2 G2 Eb3 G3 D4", Ab: "Ab1 Eb2 C3 G3 Bb3", Eb: "Eb2 Bb2 G3 D4 F4", Bb: "Bb1 F2 D3 F3 C4", "F/Eb": "Eb2 C3 F3 A3 C4",
    }, "Cm Ab Eb Bb | Ab Eb F/Eb Bb"),
    tune: read(`G4 . . . C5 . . .  | Eb5 . . . . . C5 .  | Bb4 . . . G4 . . .  | F4 . . . D5 . . .
      | C5 . . . Eb5 . Ab5 .     | G5 . . . Bb4 . . .  | A4 . . . C5 . . .   | D5 . . . . . . .`),
  },
  tense: {
    pulse: 0.24,
    changes: harmony({
      Cm: "C2 G2 Eb3 G3 D4", Ab: "Ab1 Eb2 C3 G3 Bb3", Fm: "F2 C3 Ab3 C4 Eb4", G7: "G2 D3 B3 D4 F4", Bb: "Bb1 F2 D3 F3 C4",
    }, "Cm Ab Fm G7 | Cm Bb Ab G7"),
    tune: read(`C5 . G4 . Eb5 . D5 C5  | Eb5 . C5 . Ab4 . G4 .  | F4 . Ab4 . C5 . Eb5 .  | D5 . B4 . G4 . F4 .
      | G5 . Eb5 . C5 . D5 Eb5     | F5 . D5 . Bb4 . C5 D5  | Eb5 . C5 . Ab4 . Bb4 C5 | B4 . . . D5 . F5 .`),
  },
  study: {
    pulse: 0.42,
    changes: harmony({
      Eb: "Eb2 Bb2 G3 D4 F4", "F/Eb": "Eb2 C3 F3 A3 C4", Cm: "C2 G2 Eb3 Bb3 D4", Bb: "Bb1 F2 D3 F3 C4", Ab: "Ab1 Eb2 C3 G3 Bb3",
    }, "Eb F/Eb Cm Bb | Ab Eb F/Eb Eb"),
    tune: read(`G4 . . . . . . .  | A4 . . . . . . .  | G4 . . . Eb4 . . .  | F4 . . . . . . .
      | C5 . . . . . . .        | Bb4 . . . G4 . . . | A4 . . . . . . .    | Bb4 . . . . . . .`),
  },
  // Two lights in slow orbit, one full circle every eight bars. A pulsar ticks while danger lasts.
  ornament({ bus, chord, time, step, bar, beat, mood }) {
    if (mood === "study") return;
    if (mood === "battle" || mood === "guardian") {
      if (beat % 2 === 0) sound(bus, glass, chord[4] + 24, time + 0.01, 0.005, 0.3, beat % 4 ? 0.55 : -0.55);
      return;
    }
    if (beat % 4) return;
    const angle = step / 64 * Math.PI * 2;
    sound(bus, glass, chord[3 + (bar + beat / 4) % 2] + 12, time + 0.03, 0.007, 2.4, Math.sin(angle) * 0.8);
  },
};

/**
 * Life: the windowsill beans, the harbour kittens, a three-week-old daughter and the island nurse.
 * Three slow beats of four in D-flat, warm thumb piano over harp, people humming the reply, and a
 * heartbeat underneath that quickens when there is danger.
 */
const life: Piece = {
  title: "Something growing on the sill",
  beats: 12, strong: [4, 8],
  lead: kalimba, second: hum, bell: 73, swell: 0.2, linger: 1.25,
  colours: [flute, harp],
  hand: [[-1, -1, 1, -1, 2, -1, 3, -1, 4, -1, 3, -1], [-1, -1, 1, -1, 3, -1, 2, -1, 4, -1, 2, -1]],
  drive: [[0, 2, 1, 3, 0, 2, 1, 4, 0, 3, 2, 1], [0, 3, 2, 1, 0, 2, 4, 3, 0, 1, 3, 2]],
  calm: {
    pulse: 0.22,
    changes: harmony({
      Db: "Db2 Ab2 F3 Ab3 Eb4", Gb: "Gb2 Db3 Bb3 Db4 F4", Bbm: "Bb1 F2 Db4 F4 Ab4", Ab: "Ab1 Eb2 C4 Eb4 Bb4",
      Fm: "F2 C3 Ab3 C4 Eb4", Ebm: "Eb2 Bb2 Gb3 Bb3 Db4", Ab7: "Ab1 Eb2 C4 Eb4 Gb4",
    }, "Db Gb Db Ab | Bbm Gb Ebm Ab | Db Fm Gb Db | Bbm Ebm Ab7 Db"),
    tune: read(`Db5 . . . Ab4 . Gb4 . Eb4 . . .  | Db4 . . . F4 . . . Bb4 . . .   | Ab4 . . . Db5 . Eb5 . F5 . . .  | Eb5 . . . C5 . . . . . . .
      | Db5 . . . F5 . . . Bb4 . . .          | Bb4 . . . Db5 . . . F5 . Eb5 . | Gb4 . . . Bb4 . . . Db5 . . .   | C5 . . . . . . . Eb5 . . .
      | F5 . . . Eb5 . Db5 . Ab4 . . .        | Ab4 . . . C5 . . . Eb5 . . .   | Db5 . . . Bb4 . . . Gb4 . . .   | F4 . . . Ab4 . . . Db5 . . .
      | F5 . . . Db5 . . . Bb4 . Ab4 .        | Gb4 . . . Bb4 . . . Eb5 . Db5 . | C5 . . . Eb5 . . . Gb5 . . .   | F5 . . . . . . . . . . .`),
    answer: read(`. . . . . . . . . . . .  | . . . . . . . . . . . .  | . . . . . . . . . . . .  | . . . . Ab3 . . . C4 . Eb4 .
      | . . . . . . . . . . . .         | . . . . . . . . Db4 . . . | . . . . . . . . . . . .  | . . . . Eb4 . . . . . . .
      | . . . . . . . . . . . .         | . . . . . . . . . . . .  | . . . . . . . . . . . .  | . . . . . . . . F4 . . .
      | . . . . . . . . . . . .         | . . . . . . . . Gb4 . . . | . . . . . . . . . . . .  | . . . . Ab4 . . . Db5 . . .`),
  },
  // The nurse sits up through the night: the relative minor, with the room humming below.
  bridge: {
    pulse: 0.23,
    changes: harmony({
      Bbm: "Bb1 F2 Db4 F4 Ab4", Gb: "Gb2 Db3 Bb3 Db4 F4", Db: "Db2 Ab2 F3 Ab3 Eb4", Ab: "Ab1 Eb2 C4 Eb4 Bb4",
      Fm: "F2 C3 Ab3 C4 Eb4", Ab7: "Ab1 Eb2 C4 Eb4 Gb4",
    }, "Bbm Gb Db Ab | Bbm Fm Gb Ab7"),
    tune: read(`F4 . . . Bb4 . . . Db5 . . .  | Db5 . . . . . . . Bb4 . . .  | Ab4 . . . F4 . . . Ab4 . . .  | Eb5 . . . . . . . C5 . . .
      | Db5 . . . F5 . . . Ab5 . . .      | Ab5 . . . F5 . . . C5 . . .   | Bb4 . . . Db5 . . . Gb5 . F5 . | Eb5 . . . C5 . . . . . . .`),
    answer: read(`. . . . . . . . . . . .  | . . . . F4 . . . . . . .  | . . . . . . . . . . . .  | . . . . Ab4 . . . . . . .
      | . . . . . . . . . . . .         | . . . . . . . . Ab4 . . . | . . . . . . . . . . . .  | . . . . Gb4 . . . . . . .`),
  },
  tense: {
    pulse: 0.14,
    changes: harmony({
      Bbm: "Bb1 F2 Db4 F4 Ab4", Gb: "Gb2 Db3 Bb3 Db4 F4", Ebm: "Eb2 Bb2 Gb3 Bb3 Db4", F7: "F2 C3 A3 C4 Eb4", Db: "Db2 Ab2 F3 Ab3 Eb4",
    }, "Bbm Gb Ebm F7 | Bbm Db Gb F7"),
    tune: read(`Bb4 . F4 . Db5 . C5 . Bb4 . F4 .  | Bb4 . Db5 . F5 . Eb5 . Db5 . Bb4 . | Gb4 . Bb4 . Eb5 . Db5 . Bb4 . Gb4 . | A4 . C5 . F5 . Eb5 . C5 . A4 .
      | F5 . Db5 . Bb4 . C5 . Db5 . F5 .       | Ab5 . F5 . Db5 . Eb5 . F5 . Ab5 .   | Gb5 . F5 . Db5 . Bb4 . Db5 . F5 .   | Eb5 . C5 . A4 . . . C5 . . .`),
  },
  study: {
    pulse: 0.24,
    changes: harmony({
      Db: "Db2 Ab2 F3 Ab3 Eb4", Gb: "Gb2 Db3 Bb3 Db4 F4", Ab: "Ab1 Eb2 C4 Eb4 Bb4", Bbm: "Bb1 F2 Db4 F4 Ab4",
    }, "Db Gb Db Ab | Bbm Gb Db Ab"),
    tune: read(`F4 . . . . . . . . . . .  | Bb4 . . . . . . . . . . .  | Ab4 . . . . . . . F4 . . .  | Eb4 . . . . . . . . . . .
      | F4 . . . . . . . Db5 . . .       | Db5 . . . . . . . Bb4 . . . | Ab4 . . . . . . . . . . .    | C5 . . . . . . . . . . .`),
  },
  // Lub-dub, low and soft, every other bar; every bar while danger lasts. A seedling note grows from round two.
  ornament({ bus, chord, time, pulse, bar, beat, round, mood }) {
    if (mood === "study") return;
    const urgent = mood === "battle" || mood === "guardian";
    if (beat === (urgent ? 0 : 8) && (urgent || bar % 2 === 0)) {
      sound(bus, marimba, chord[0] + 12, time + 0.01, 0.02, 0.4, 0);
      sound(bus, marimba, chord[0] + 12, time + 0.01 + pulse * (urgent ? 1 : 1.4), 0.013, 0.4, 0);
    }
    if (!urgent && round >= 1 && bar % 4 === 3 && beat === 10) sound(bus, celesta, chord[4] + 12, time + 0.02, 0.012, 1.6, 0.5);
  },
};

export const realmPieces = { computing, machines, cosmos, life };
