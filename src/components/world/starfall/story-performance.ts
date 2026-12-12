import { normalizeSceneKey } from "./scene-key";
import { STORY_ATMOSPHERE_CATALOG } from "./story-atmosphere-catalog";
export { normalizeSceneKey };
import type { WayfarerFamiliar } from "@/contracts/avatar";
import type { StoryMotionState } from "./story-motion";

export type PortraitMood = "listen" | "care" | "think" | "joy";

export type PortraitStance =
  | "attentive"
  | "speaking"
  | "pondering"
  | "mistake"
  | "celebrating"
  | "resting";

export type PortraitContext =
  | "story"
  | "dialogue"
  | "question"
  | "feedback"
  | "studio"
  | "celebration"
  | "thumbnail";

export type ArcPalette =
  | "hearth"
  | "botanical"
  | "tide"
  | "starlight"
  | "brass"
  | "ember"
  | "frost";

export type SignatureDetail =
  | "glasses-glint"
  | "wing-shimmer"
  | "goggle-glint"
  | "sprout-dew";

export type DetailKind =
  | "none"
  | "glint"
  | "ponder"
  | "comfort"
  | "celebrate"
  | "dialogue";

export type BeatKind =
  | "none"
  | "arrive"
  | "dialogue"
  | "ponder"
  | "comfort"
  | "celebrate"
  | "shift";

export type IdleBeatKind = "glint" | "tilt" | "perk" | "glance";

export interface CharacterProfile {
  id: WayfarerFamiliar;
  pivotX: string;
  pivotY: string;
  tempoMs: number;
  idleRangeMs: readonly [number, number];
  signature: SignatureDetail;
  accentAnchor: readonly [number, number];
  secondaryAnchor: readonly [number, number];
  defaultPalette: ArcPalette;
}

/**
 * Character-specific physicality and acting cadence grounded in the four painted portraits.
 * Pivots anchor rigid-body posture shifts without ever stretching or warping the painted art.
 */
export const CHARACTER_PROFILES: Record<WayfarerFamiliar, CharacterProfile> = {
  barnaby: {
    id: "barnaby",
    pivotX: "50%",
    pivotY: "88%",
    tempoMs: 620,
    idleRangeMs: [7800, 11400],
    signature: "glasses-glint",
    accentAnchor: [49, 34],
    secondaryAnchor: [74, 31],
    defaultPalette: "hearth",
  },
  pip: {
    id: "pip",
    pivotX: "50%",
    pivotY: "74%",
    tempoMs: 460,
    idleRangeMs: [6400, 9600],
    signature: "wing-shimmer",
    accentAnchor: [16, 56],
    secondaryAnchor: [84, 54],
    defaultPalette: "botanical",
  },
  bramble: {
    id: "bramble",
    pivotX: "48%",
    pivotY: "82%",
    tempoMs: 520,
    idleRangeMs: [7200, 10600],
    signature: "goggle-glint",
    accentAnchor: [48, 22],
    secondaryAnchor: [70, 20],
    defaultPalette: "starlight",
  },
  sproutling: {
    id: "sproutling",
    pivotX: "50%",
    pivotY: "92%",
    tempoMs: 580,
    idleRangeMs: [7400, 10800],
    signature: "sprout-dew",
    accentAnchor: [56, 12],
    secondaryAnchor: [34, 17],
    defaultPalette: "botanical",
  },
};

const chapterPalettes: Record<string, ArcPalette> = {
  keeper: "hearth", bells: "botanical", wings: "botanical", crown: "tide", tides: "tide",
  stars: "starlight", gears: "brass", program: "starlight",
};

/** Resolves a consistent storybook arc palette from any scene, chapter, or realm key. */
export function resolveArcPalette(arc: string | undefined, pet: WayfarerFamiliar): ArcPalette {
  const key = normalizeSceneKey(arc);
  if (Object.hasOwn(STORY_ATMOSPHERE_CATALOG, key)) return STORY_ATMOSPHERE_CATALOG[key].palette;
  if (Object.hasOwn(chapterPalettes, key)) return chapterPalettes[key];
  if (key.startsWith("realms/")) return "brass";
  if (key.startsWith("places/")) return "hearth";
  if (key.startsWith("shores/")) return "starlight";
  return CHARACTER_PROFILES[pet].defaultPalette;
}

export function portraitSrc(pet: WayfarerFamiliar, mood: PortraitMood): string {
  return `/art/starfall/portraits/${pet}-${mood}.webp`;
}

/**
 * Emotional safety grammar for brief painted-mood micro-glances during calm story idle moments.
 * Never breaks empathetic/mistake (`care`) moments or disrupts celebratory (`joy`) warmth.
 */
export function safeIdleGlanceMood(pet: WayfarerFamiliar, mood: PortraitMood): PortraitMood | null {
  if (mood === "care" || mood === "joy") return null;
  if (mood === "think") return "listen";
  // mood === "listen"
  return pet === "barnaby" || pet === "bramble" ? "think" : "joy";
}

/**
 * Optional brief anticipation frame from the character's 4 painted moods when shifting dramatically
 * (e.g. a quick curious beat before bursting into celebration on story/feedback surfaces).
 */
export function chooseAnticipationMood(
  fromMood: PortraitMood | null,
  toMood: PortraitMood,
  allowAnticipation: boolean,
): PortraitMood | null {
  if (!allowAnticipation || !fromMood || fromMood === toMood) return null;
  if (toMood === "joy" && fromMood === "care") return "listen";
  if (toMood === "think" && fromMood === "joy") return "listen";
  return null;
}

export interface PerformanceInput {
  pet: WayfarerFamiliar;
  mood: PortraitMood;
  stance?: PortraitStance;
  context?: PortraitContext;
  speaking?: boolean;
  calm?: boolean;
  size: number;
  arc?: string;
  motion: StoryMotionState;
  changedMood?: boolean;
  changedPet?: boolean;
  changedBeat?: boolean;
}

export interface PerformancePlan {
  stance: PortraitStance;
  context: PortraitContext;
  palette: ArcPalette;
  beatKind: BeatKind;
  detail: DetailKind;
  allowIdleLife: boolean;
  allowCrossfade: boolean;
  allowKinetic: boolean;
  profile: CharacterProfile;
}

export function inferStance(mood: PortraitMood, speaking?: boolean, context?: PortraitContext): PortraitStance {
  if (mood === "joy") return "celebrating";
  if (mood === "care") return context === "feedback" ? "mistake" : "resting";
  if (mood === "think") return "pondering";
  if (speaking || context === "dialogue") return "speaking";
  if (context === "question") return "resting";
  return "attentive";
}

export function inferContext(
  context: PortraitContext | undefined,
  size: number,
  calm: boolean | undefined,
  mood: PortraitMood,
): PortraitContext {
  if (context) return context;
  if (size <= 54 && mood !== "joy") return "thumbnail";
  if (calm) return "question";
  return "story";
}

/**
 * Pure choreography planner for a portrait render or state change.
 * Guarantees zero distracting motion around questions, thumbnails, quiet mode, or hidden tabs.
 */
export function resolvePerformance(input: PerformanceInput): PerformancePlan {
  const profile = CHARACTER_PROFILES[input.pet];
  const context = inferContext(input.context, input.size, input.calm, input.mood);
  const stance = input.stance ?? inferStance(input.mood, input.speaking, context);
  const palette = resolveArcPalette(input.arc, input.pet);

  const quietSurface =
    Boolean(input.calm) ||
    context === "question" ||
    context === "thumbnail" ||
    context === "studio";

  const allowKinetic = input.motion.mode === "full" && !input.motion.paused;
  const allowCrossfade = input.motion.allowBeats;
  const allowIdleLife =
    input.motion.allowAmbient &&
    !quietSurface &&
    !input.motion.lowPower &&
    input.size >= 56;

  let beatKind: BeatKind = "none";
  if (allowKinetic) {
    if (context === "thumbnail") {
      beatKind = input.changedMood && input.mood === "joy" ? "celebrate" : "none";
    } else if (context === "question") {
      // Around active questions: stay still while reading; allow ONLY a single crisp settled beat
      // when the character actively shifts into a hint (think) or changes identity.
      if (input.changedMood && input.mood === "think") beatKind = "ponder";
      else if (input.changedPet) beatKind = "arrive";
      else beatKind = "none";
    } else if (stance === "celebrating") {
      beatKind = "celebrate";
    } else if (stance === "mistake" || input.mood === "care") {
      beatKind = "comfort";
    } else if (stance === "pondering") {
      beatKind = "ponder";
    } else if (stance === "speaking" || input.speaking || input.changedBeat) {
      beatKind = "dialogue";
    } else if (input.changedPet) {
      beatKind = "arrive";
    } else if (input.changedMood) {
      beatKind = "shift";
    } else {
      beatKind = "arrive";
    }
  }

  let detail: DetailKind = "none";
  if (!input.motion.paused && input.motion.mode !== "still" && context !== "thumbnail") {
    if (context === "question") {
      detail = input.mood === "think" && input.changedMood ? "ponder" : "none";
    } else if (stance === "celebrating") {
      detail = "celebrate";
    } else if (stance === "mistake" || input.mood === "care") {
      detail = "comfort";
    } else if (stance === "pondering") {
      detail = "ponder";
    } else if (stance === "speaking" || input.speaking) {
      detail = "dialogue";
    } else if (!quietSurface && !input.motion.lowPower && input.motion.mode === "full") {
      detail = "glint";
    }
  }

  return {
    stance,
    context,
    palette,
    beatKind,
    detail,
    allowIdleLife,
    allowCrossfade,
    allowKinetic,
    profile,
  };
}

export interface IdleBeat {
  kind: IdleBeatKind;
  glanceMood: PortraitMood | null;
  durationMs: number;
  nextDelayMs: number;
}

/** Deterministic sparse idle beat schedule so characters feel unhurried and alive without bobbing. */
export function chooseIdleBeat(pet: WayfarerFamiliar, mood: PortraitMood, step: number): IdleBeat {
  const profile = CHARACTER_PROFILES[pet];
  const [minDelay, maxDelay] = profile.idleRangeMs;
  const span = maxDelay - minDelay;
  const hash = (step * 37 + pet.length * 19 + mood.length * 13) % 100;
  const nextDelayMs = minDelay + Math.round((hash / 99) * span);
  const glance = safeIdleGlanceMood(pet, mood);

  // Alternate delicate micro-gestures with occasional brief painted-expression glances.
  if (glance && step % 3 === 1) {
    return { kind: "glance", glanceMood: glance, durationMs: 560, nextDelayMs };
  }
  const cycle: readonly IdleBeatKind[] =
    mood === "care"
      ? ["glint", "glint"]
      : mood === "think"
        ? ["tilt", "glint"]
        : mood === "joy"
          ? ["perk", "glint"]
          : ["glint", "tilt", "perk"];
  const kind = cycle[step % cycle.length];
  return {
    kind,
    glanceMood: null,
    durationMs: kind === "glint" ? 720 : profile.tempoMs,
    nextDelayMs,
  };
}
