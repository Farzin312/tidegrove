import type { PierCue, ScoreCue } from "./score-cue";
import { placeBeat, placeBoundary, playPlace } from "./score-player";
import { air, bow, glass, harp, piano, pierBell, sound, supperBell } from "./score-voices";

// Six eighth notes to the bar. The bottom two strings keep time, the upper
// three sustain across the bar line. MIDI pitches, with 0 for a rest.
const D = [38, 45, 54, 57, 64];
const G = [43, 50, 55, 59, 66];
const Bm = [35, 42, 50, 57, 62];
const Em = [40, 47, 52, 55, 62];
const Fsm = [42, 49, 52, 57, 61];
const Asus = [33, 40, 52, 57, 62];
const A = [33, 40, 52, 55, 61];
const Gm = [43, 50, 55, 58, 62];
const Dm = [38, 45, 53, 57, 64];
const Bb = [34, 41, 53, 57, 62];
const C = [36, 43, 52, 55, 62];

const ferry = [62, 0, 69, 67, 0, 64];
const tide = [62, 0, 0, 0, 59, 0];
const lead = [
  ferry, tide, [61, 62, 0, 66, 0, 69], [64, 0, 0, 0, 0, 0],
  [66, 0, 69, 76, 0, 73], [74, 0, 0, 71, 69, 0], [67, 0, 66, 64], [61, 0, 0, 0, 0, 57],
  [62, 0, 69, 71, 0, 74], [73, 0, 69, 0, 66], [67, 0, 71, 69, 0, 67], [66, 0, 0, 64],
  [59, 0, 66, 64, 0, 62], [58, 0, 0, 62], [64, 0, 69, 0, 67], [],
];

const score = {
  shore: {
    pulse: 0.46,
    changes: [D, G, Bm, Asus, Fsm, G, Em, A, Bm, Fsm, G, D, Em, Gm, Asus, A],
    tune: lead,
  },
  study: {
    pulse: 0.56,
    changes: [G, D, Em, Bm, G, Fsm, Em, Asus],
    tune: [[0, 0, 62, 0, 69], [0, 0, 67, 64], [62], [], [59, 0, 62], [61], [0, 0, 59, 0, 64], []],
  },
  battle: {
    pulse: 0.315,
    changes: [Bm, G, Em, Fsm, Bm, D, Em, A, G, Em, Bm, Fsm, G, D, Asus, A],
    tune: [
      ferry, [62, 0, 0, 59], [64, 0, 67, 66, 0, 64], [61, 0, 57],
      [62, 0, 69, 71], [69, 0, 0, 66], [67, 66, 64, 0, 59], [],
      [71, 0, 74, 69], [67, 0, 66, 64], [66, 0, 69, 62], [61],
      [59, 0, 62, 67], [66, 0, 0, 64], [62, 0, 69, 64], [61, 0, 0, 0, 57],
    ],
  },
  guardian: {
    pulse: 0.29,
    changes: [Dm, Bb, Gm, A, Dm, C, Bb, A, Gm, Dm, C, A, Bb, Gm, Asus, A],
    tune: [
      [50, 0, 57, 55, 0, 52], [53], [50, 0, 55, 58], [57, 0, 52, 49],
      [62, 0, 69, 67, 0, 65], [64, 0, 60], [62, 0, 65, 69, 0, 70], [69],
      [70, 0, 69, 67], [65, 0, 64, 62], [67, 0, 64, 60], [61, 0, 0, 0, 57],
      [62, 0, 65, 69], [70, 0, 74, 67], [64, 0, 62, 57], [61],
    ],
  },
  return: {
    pulse: 0.49,
    changes: [D, G, D, Asus, Bm, Fsm, G, A, D, G, Em, Bm, G, A, D, D],
    tune: [
      ferry, [62, 0, 0, 67, 0, 71], [69, 0, 66, 64, 0, 62], [64],
      [66, 0, 71, 74, 0, 76], [73, 0, 69, 0, 66], [67, 0, 71, 74], [76, 0, 0, 73],
      [74, 0, 69, 67, 0, 64], tide, [64, 0, 67, 71], [69, 0, 66, 62],
      [59, 0, 62, 67], [64, 0, 61, 57], [62], [],
    ],
  },
};

function play(bus: GainNode, cue: PierCue, step: number, time: number) {
  const { changes, tune, pulse } = score[cue];
  const bar = Math.floor(step / 6) % changes.length;
  const beat = step % 6;
  const reprise = Math.floor(step / (6 * changes.length)) % 2;
  const pass = Math.floor(step / (6 * changes.length)) % 4;
  const chord = changes[bar];
  const quiet = cue === "study";
  const boss = cue === "guardian";
  const urgent = boss || cue === "battle";
  const home = cue === "return";
  const accent = beat === 0 ? 1 : beat === 3 ? 0.88 : 0.72;

  if (beat === 0) {
    chord.slice(2).forEach((pitch, i) => {
      sound(bus, air, pitch, time + i * 0.042, quiet ? 0.017 : 0.023, pulse * 8, (i - 1) * 0.47);
    });
    sound(bus, piano, chord[0], time, boss ? 0.097 : quiet ? 0.044 : 0.071, pulse * 7, -0.12);
  }

  // A rocking left hand gives way to three heavy strokes against two for the Bellkeeper.
  const pattern = quiet ? [-1, -1, 1, -1, 3, -1]
    : boss ? [1, 3, 0, 2, 1, 3]
    : urgent ? [-1, 1, 3, 2, 1, 4]
    : (bar + reprise) % 2 ? [-1, 1, 3, 4, -1, 2] : [-1, 1, 2, -1, 3, -1];
  const string = pattern[beat];
  if (string >= 0 && (bar !== 15 || urgent || beat < 3)) {
    const heavy = boss && beat % 2 === 0;
    sound(bus, heavy ? piano : harp, chord[string], time + 0.016, heavy ? 0.069 : quiet ? 0.022 : 0.039 * accent, pulse * (urgent ? 3 : 4.8), -0.32);
  }

  const pitch = tune[bar][beat];
  if (pitch && !(reprise && (quiet || bar % 4 === 1))) {
    const lift = reprise && bar >= 8 && pitch < 67 ? 12 : 0;
    sound(bus, piano, pitch + lift, time + 0.028, (quiet ? 0.04 : 0.085) * accent, pulse * 5.6, 0.18);
    if (home && beat % 3 === 0) {
      const third = [0, 4, 3, 0, 3, 0, 4, 3, 0, 3, 0, 4][pitch % 12];
      sound(bus, harp, pitch + lift - third, time + 0.067, 0.042, pulse * 5, -0.19);
    }
    // The third time along the shore, wet glass shadows the tune and a low string hums the downbeats.
    if (cue === "shore" && pass === 2) {
      sound(bus, glass, pitch + 12, time + 0.04, 0.014 * accent, 1.6, 0.46);
      if (beat === 0) sound(bus, bow, pitch - 12, time + 0.03, 0.03, pulse * 5.4, -0.08);
    }
  }

  // Barnaby's bells were cast in one mould. The second answers from across
  // the water on the same D, eight cents flat, just as Nell used to sing it.
  if (!quiet && bar % 8 === 0 && beat === 0) sound(bus, pierBell, boss ? 50 : 74, time, 0.038, 5, -0.54);
  if ((home || (cue === "shore" && bar === 8)) && bar % 8 === 0 && beat === 3) {
    sound(bus, supperBell, 74 - 0.08, time, 0.034, 4.8, 0.54);
  }
}

const isPier = (cue: ScoreCue): cue is PierCue => cue in score;
const placeOf = (cue: ScoreCue) => isPier(cue) ? "pier" : cue.split(":")[0];
const urgent = (cue: ScoreCue) => /(battle|guardian)$/.test(cue);
const studious = (cue: ScoreCue) => /study$/.test(cue);

/** A downbeat or stressed eighth of the music now playing, where it can hand over gracefully. */
export function boundary(cue: ScoreCue, step: number) {
  return isPier(cue) ? step % 3 === 0 : placeBoundary(cue, step);
}

/** Longest a calm change will wait for the old music to reach a stressed beat, in seconds. */
export const PATIENCE = 1.2;

/** Sound one eighth and return the seconds until the next. */
export function playStep(bus: GainNode, cue: ScoreCue, step: number, time: number) {
  if (!isPier(cue)) {
    playPlace(bus, cue, step, time);
    return placeBeat(cue, step);
  }
  play(bus, cue, step, time);
  const linger = step % 24 === 23 && score[cue].pulse > 0.4;
  return score[cue].pulse * (linger ? 1.16 : 1);
}

// A short diffuse stereo reflection. Reuse its softened noise, slowed down
// and very low in the mix, for the wash of water underneath the pier.
function space(ctx: AudioContext, dry: GainNode, master: GainNode) {
  const impulse = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 2.4), ctx.sampleRate);
  for (let side = 0; side < 2; side++) {
    const data = impulse.getChannelData(side);
    let low = 0;
    for (let i = 0; i < data.length; i++) {
      low += 0.38 * (Math.random() * 2 - 1 - low);
      data[i] = low * Math.min(1, i / (ctx.sampleRate * 0.08)) * (1 - i / data.length) ** 3;
    }
  }
  const room = ctx.createConvolver();
  const wet = ctx.createGain();
  room.buffer = impulse;
  wet.gain.value = 0.32;
  dry.connect(room).connect(wet).connect(master);
  const water = ctx.createBufferSource();
  const wash = ctx.createGain();
  water.buffer = impulse;
  water.loop = true;
  water.playbackRate.value = 0.28;
  wash.gain.value = 0.008;
  water.connect(wash).connect(master);
  water.start();
}

function clamp(volume: number) {
  return Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : 0;
}

/** Call from a user gesture. Each player owns its clock and audio device. */
export function createPierScore(cue: ScoreCue, volume: number) {
  let context: AudioContext | undefined;
  try {
    const Ctor = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    const ctx = new Ctor();
    context = ctx;
    const master = ctx.createGain();
    master.gain.value = clamp(volume);
    master.connect(ctx.destination);
    const dry = ctx.createGain();
    dry.connect(master);
    space(ctx, dry, master);

    let current = cue;
    let bus = ctx.createGain();
    bus.connect(dry);
    let step = 0;
    let next = ctx.currentTime + 0.035;
    let timer: number | undefined;
    let disposed = false;
    let silent = clamp(volume) === 0;
    let leaving: Array<{ bus: GainNode; until: number }> = [];
    let waiting: number | undefined;
    let rest: number | undefined;

    // Within one place the next movement arrives on the beat. Travelling between
    // places, the old key is let go before the new one fades in. Settling down to
    // study, or getting up from it, is a slower breath. Battles don't wait.
    function change() {
      const travelling = placeOf(cue) !== placeOf(current) && !urgent(cue);
      const settling = !travelling && !urgent(cue) && (studious(cue) || studious(current));
      const fade = travelling ? 0.34 : settling ? 0.3 : 0.16;
      bus.gain.setTargetAtTime(0, next, fade);
      leaving.push({ bus, until: next + fade * 12 });
      bus = ctx.createGain();
      bus.connect(dry);
      if (travelling || settling) {
        if (travelling) next += 0.4;
        // An exponential approach can be interrupted by the next journey at any moment.
        bus.gain.setValueAtTime(travelling ? 0.2 : 0.35, ctx.currentTime);
        bus.gain.setTargetAtTime(1, next, travelling ? 0.45 : 0.6);
      }
      current = cue;
      step = 0;
    }

    // The audio clock owns the pulse. Coalesce rapid cue changes on the next
    // unscheduled eighth and never replay missed beats after a main-thread stall.
    // A calm change lets the old phrase reach a stressed beat first, but never for long.
    function schedule() {
      if (disposed || silent || document.hidden) return;
      const now = ctx.currentTime;
      leaving = leaving.filter(old => {
        if (old.until < now) old.bus.disconnect();
        return old.until >= now;
      });
      next = Math.max(next, now + 0.01);
      while (next < now + 0.32) {
        if (cue === current) waiting = undefined;
        else {
          waiting ??= next;
          if (urgent(cue) || boundary(current, step) || next - waiting >= PATIENCE) {
            change();
            waiting = undefined;
          }
        }
        next += playStep(bus, current, step, next);
        step++;
      }
    }

    function dispose() {
      if (disposed) return;
      disposed = true;
      document.removeEventListener("visibilitychange", visibility);
      window.clearInterval(timer);
      window.clearTimeout(rest);
      const close = () => { void ctx.close().catch(() => {}); };
      if (ctx.state === "running") {
        master.gain.setTargetAtTime(0, ctx.currentTime, 0.012);
        window.setTimeout(close, 80);
      } else close();
    }

    // The clock only runs while there is something to hear. Quiet mode keeps its place in the music.
    function wake() {
      window.clearInterval(timer);
      if (disposed || silent || document.hidden) return;
      void ctx.resume().catch(dispose);
      schedule();
      timer = window.setInterval(schedule, 100);
    }

    // Hidden pages and quiet mode both let go of the audio device. Waking up needs both clear.
    function visibility() {
      if (disposed) return;
      if (document.hidden) void ctx.suspend().catch(dispose);
      wake();
    }
    visibility();
    document.addEventListener("visibilitychange", visibility);
    if (silent) void ctx.suspend().catch(() => {});
    return {
      setCue(value: ScoreCue) { cue = value; },
      setVolume(value: number) {
        if (disposed) return;
        const was = silent;
        silent = clamp(value) === 0;
        master.gain.setTargetAtTime(clamp(value), ctx.currentTime, 0.035);
        if (silent === was) return;
        window.clearTimeout(rest);
        // Let the fade finish, then stop holding the device until sound is wanted again.
        if (silent) rest = window.setTimeout(() => { void ctx.suspend().catch(() => {}); }, 250);
        wake();
      },
      dispose,
    };
  } catch {
    void context?.close().catch(() => {});
    return null;
  }
}
