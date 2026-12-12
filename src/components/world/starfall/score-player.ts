import { chapterPieces } from "./score-chapters";
import type { Mood, Piece, Strain } from "./score-notation";
import { placePieces } from "./score-places";
import { realmPieces } from "./score-realms";
import { air, bow, harp, piano, pierBell, soften, sound, supperBell, sustains } from "./score-voices";

const pieces = { ...chapterPieces, ...placePieces, ...realmPieces };
export type Place = keyof typeof pieces;
export type PlaceCue = `${Place}:${Mood}`;

/** Every piece, for checks that walk the whole score. */
export const allPieces: Readonly<Record<Place, Piece>> = pieces;

/** Where the tune leans on a note just above a soft chord tone, that tone moves up to join it. */
export function settle({ changes, tune, answer }: Strain, strong: number[]) {
  return changes.map((chord, bar) => {
    const leaning = [tune, answer].flatMap(line => line?.[bar].filter((note, beat) => note && (!beat || strong.includes(beat))) ?? []);
    return chord.map((tone, i) => i > 1 && leaning.some(note => (note - tone) % 12 === 1) &&
      chord.some(other => (other - tone + 120) % 12 === 1) ? tone + 1 : tone);
  });
}

type Section = Strain & { bridge: boolean; length: number };
type Arrangement = { piece: Piece; mood: Mood; form: Section[]; cycle: number; pace: number };

const arranged = new Map<PlaceCue, Arrangement>();

/**
 * Battles loop their tense strain. Study keeps to one plain strain so nothing new pulls at the ear.
 * Calm and homecoming go round main, main, bridge, main when a piece has somewhere else to go.
 */
function arrangement(cue: PlaceCue) {
  let found = arranged.get(cue);
  if (!found) {
    const [place, mood] = cue.split(":") as [Place, Mood];
    const piece: Piece = pieces[place];
    const urgent = mood === "battle" || mood === "guardian";
    const main = urgent ? piece.tense ?? piece.calm : mood === "study" ? piece.study ?? piece.calm : piece.calm;
    const written = !urgent && mood !== "study" && piece.bridge ? [main, main, piece.bridge, main] : [main];
    const settled = new Map<Strain, number[][]>();
    const form = written.map(strain => {
      if (!settled.has(strain)) settled.set(strain, settle(strain, piece.strong));
      return { ...strain, changes: settled.get(strain)!, bridge: strain === piece.bridge, length: strain.changes.length * piece.beats };
    });
    const pace = (mood === "study" ? 1.2 : mood === "return" ? 1.06 : mood === "guardian" ? 0.92 : 1) * (urgent && !piece.tense ? 0.82 : 1);
    found = { piece, mood, form, pace, cycle: form.reduce((sum, section) => sum + section.length, 0) };
    arranged.set(cue, found);
  }
  return found;
}

/** Which section, pass, bar and eighth a step lands on. */
function locate({ piece, form, cycle }: Arrangement, step: number) {
  const lap = Math.floor(step / cycle);
  let offset = step - lap * cycle;
  let part = 0;
  while (offset >= form[part].length) offset -= form[part++].length;
  return { section: form[part], round: lap * form.length + part, offset, bar: Math.floor(offset / piece.beats), beat: offset % piece.beats };
}

export const placeTitle = (place: Place) => pieces[place].title;

/** Seconds until the following eighth, with a breath at the end of every fourth bar. */
export function placeBeat(cue: PlaceCue, step: number) {
  const found = arrangement(cue);
  const { piece, mood, pace } = found;
  const { section, offset } = locate(found, step);
  const phrase = piece.beats * 4;
  const breathes = mood !== "battle" && mood !== "guardian" && offset % phrase === phrase - 1;
  return section.pulse * pace * (breathes ? piece.linger ?? 1.14 : 1);
}

/** A downbeat or stressed eighth, where one piece may hand over to the next without tripping. */
export function placeBoundary(cue: PlaceCue, step: number) {
  const found = arrangement(cue);
  const { beat } = locate(found, step);
  return beat === 0 || found.piece.strong.includes(beat);
}

/** Highest chord tone at least a third under the tune, so a duet can never clash with its harmony. */
function below(pitch: number, chord: number[]) {
  let best = 0;
  for (const tone of chord) best = Math.max(best, tone + 12 * Math.floor((pitch - 3 - tone) / 12));
  return best;
}

/** Eighths a note is held before the same line moves again. */
function held(bar: number[], beat: number) {
  let length = 1;
  while (beat + length < bar.length && !bar[beat + length]) length++;
  return length;
}

export function playPlace(bus: GainNode, cue: PlaceCue, step: number, time: number) {
  const found = arrangement(cue);
  const { piece, mood, pace } = found;
  const { section: strain, round, bar, beat } = locate(found, step);
  const { beats, strong } = piece;
  const pulse = strain.pulse * pace;
  const chord = strain.changes[bar];
  const quiet = mood === "study";
  const boss = mood === "guardian";
  const urgent = boss || mood === "battle";
  const home = mood === "return";
  const stress = beat === 0 ? 1 : strong.includes(beat) ? 0.88 : 0.72;
  const breath = piece.swell ? 1 - piece.swell * Math.cos(Math.PI / 2 * (bar % 4 + beat / beats)) ** 2 : 1;
  const accent = stress * breath;
  const barLength = pulse * beats;

  if (beat === 0) {
    chord.slice(2).forEach((pitch, i) => {
      sound(bus, air, pitch, time + i * 0.042, (quiet ? 0.016 : 0.022) * breath, barLength * 1.34, (i - 1) * 0.47);
    });
    sound(bus, quiet ? soften(piano) : piano, chord[0], time, (boss ? 0.092 : quiet ? 0.04 : 0.066) * breath, Math.max(1.6, barLength * 1.15), -0.12);
  }
  // A guardian walks on every stress, and tolls the old bell far below.
  if (boss && strong.includes(beat)) sound(bus, piano, chord[beat === strong.at(-1) ? 1 : 0], time, 0.07, 1.2, -0.2);
  if (boss && bar % 4 === 0 && beat === 0) sound(bus, pierBell, piece.bell - 24, time, 0.036, 4.5, -0.54);

  const figures = urgent ? piece.drive : piece.hand;
  const string = figures[(bar + round) % figures.length][beat];
  const resting = quiet ? beat % 2 === 1 : !urgent && bar === strain.changes.length - 1 && beat > beats / 2;
  if (string >= 0 && !resting) {
    const low = urgent && string === 0;
    sound(bus, low ? piano : harp, chord[string], time + 0.016, quiet ? 0.021 : (low ? 0.046 : 0.034) * accent, Math.max(0.7, Math.min(2.2, pulse * 4.8)), -0.32);
  }

  // Four turns through the passage: plain, lifted, in company (or the bridge), lifted in another
  // colour. In battle the second turn goes to the low strings. Study sings every other turn at
  // first, then only one turn in four, so a long session settles into the accompaniment.
  const turn = round % 4;
  const silent = quiet ? (round < 4 ? round % 2 === 1 : turn !== 0) || bar % 4 === 3 : turn % 2 === 1 && bar % 8 === 5;
  const written = silent ? 0 : strain.tune[bar][beat];
  const half = strain.changes.length / 2;
  const sunk = urgent && turn === 1;
  const lifted = turn % 2 === 1 && !quiet && !sunk && !strain.bridge && bar >= half && written < 67;
  const pitch = written && written + (sunk ? -12 : lifted ? 12 : 0);
  const colour = turn === 3 && !urgent && piece.colours?.length ? piece.colours[Math.floor(round / 4) % piece.colours.length] : undefined;
  const voice = sunk ? bow : colour ?? piece.lead;
  const lead = quiet ? soften(voice) : voice;
  if (pitch) {
    const hold = held(strain.tune[bar], beat) * pulse;
    const length = sustains(lead) ? hold * 1.18 + 0.12 : Math.max(0.9, Math.min(2.7, pulse * 5.6));
    const level = quiet ? 0.038 : voice === piano ? 0.08 : voice === bow ? 0.07 : sustains(voice) ? 0.064 : 0.088;
    sound(bus, lead, pitch, time + 0.028, level * accent, length, strain.answer ? 0.3 : 0.18);
    const company = home || (turn === 2 && !quiet && !strain.answer);
    if (company && (beat === 0 || strong.includes(beat))) {
      sound(bus, harp, below(pitch, chord), time + 0.067, home ? 0.04 : 0.028, Math.max(1, pulse * 5), -0.19);
    }
    if (boss && !sunk) sound(bus, piano, pitch - 12, time + 0.02, 0.034 * accent, Math.max(0.8, pulse * 4), 0.05);
  }

  const answer = !quiet && strain.answer?.[bar][beat];
  if (answer) {
    const second = piece.second ?? harp;
    const length = sustains(second) ? held(strain.answer![bar], beat) * pulse * 1.18 + 0.12 : Math.max(0.9, pulse * 5);
    sound(bus, second, answer, time + 0.034, (second === bow ? 0.05 : sustains(second) ? 0.045 : 0.062) * accent, length, -0.42);
  }

  // Barnaby's bell can be heard from everywhere on the lake. Homecomings hear the reply.
  if (!quiet && !urgent && !strain.bridge && bar === 0 && beat === 0) sound(bus, pierBell, piece.bell, time, 0.024, 5, -0.54);
  if (home && bar % 8 === 0 && beat === strong[0]) sound(bus, supperBell, piece.bell - 0.08, time, 0.028, 4.8, 0.54);

  piece.ornament?.({ bus, time, pulse, step, bar, beat, round, chord, pitch, mood, bridging: strain.bridge });
}
