import fs from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { WayfarerFamiliar } from "@/contracts/avatar";
import { Familiar, Portrait } from "./Familiar";
import { resolveMotionPolicy } from "./story-motion";
import {
  CHARACTER_PROFILES,
  chooseAnticipationMood,
  chooseIdleBeat,
  normalizeSceneKey,
  portraitSrc,
  resolveArcPalette,
  resolvePerformance,
  safeIdleGlanceMood,
  type PortraitMood,
} from "./story-performance";

const PETS: readonly WayfarerFamiliar[] = ["barnaby", "pip", "bramble", "sproutling"];
const MOODS: readonly PortraitMood[] = ["listen", "care", "think", "joy"];

const FULL_MOTION = resolveMotionPolicy({
  quiet: false,
  reduced: false,
  hidden: false,
  lowPower: false,
  calm: false,
});

describe("Story motion policy", () => {
  it("gates ambient life and beats cleanly across quiet, reduced, hidden, calm, and low-power states", () => {
    expect(FULL_MOTION).toMatchObject({ mode: "full", paused: false, allowAmbient: true, allowBeats: true });

    const quiet = resolveMotionPolicy({ quiet: true, reduced: false, hidden: false, lowPower: false, calm: false });
    expect(quiet).toMatchObject({ mode: "still", paused: true, allowAmbient: false, allowBeats: false });

    const hidden = resolveMotionPolicy({ quiet: false, reduced: false, hidden: true, lowPower: false, calm: false });
    expect(hidden).toMatchObject({ mode: "still", paused: true, allowAmbient: false, allowBeats: false });

    const reduced = resolveMotionPolicy({ quiet: false, reduced: true, hidden: false, lowPower: false, calm: false });
    expect(reduced).toMatchObject({ mode: "reduced", paused: false, allowAmbient: false, allowBeats: true });

    const calm = resolveMotionPolicy({ quiet: false, reduced: false, hidden: false, lowPower: false, calm: true });
    expect(calm).toMatchObject({ mode: "full", paused: false, allowAmbient: false, allowBeats: true });
  });
});

describe("Story character performances", () => {
  it("uses all sixteen existing painted portrait assets across the four companions and moods", () => {
    const publicDir = path.resolve(process.cwd(), "public");
    for (const pet of PETS) {
      expect(CHARACTER_PROFILES[pet].id).toBe(pet);
      for (const mood of MOODS) {
        const src = portraitSrc(pet, mood);
        expect(fs.existsSync(path.join(publicDir, src))).toBe(true);
      }
    }
    const signatures = new Set(PETS.map(pet => CHARACTER_PROFILES[pet].signature));
    expect(signatures.size).toBe(4);
  });

  it("changes arc-by-arc art direction across campaign chapters, places, and Atlas realms", () => {
    expect(resolveArcPalette("realms/kiln", "barnaby")).toBe("ember");
    expect(resolveArcPalette("/art/starfall/realms/kiln.webp", "barnaby")).toBe("ember");
    expect(resolveArcPalette("places/greenhouse", "pip")).toBe("botanical");
    expect(resolveArcPalette("greenhouse", "pip")).toBe("botanical");
    expect(resolveArcPalette("places/signal", "bramble")).toBe("starlight");
    expect(resolveArcPalette("realms/feast", "pip")).toBe("frost");
    expect(resolveArcPalette("realms/shallows", "barnaby")).toBe("tide");
    expect(resolveArcPalette("engine", "pip")).toBe("brass");
    expect(normalizeSceneKey("realms/index/telescope.webp")).toBe("realms/telescope");
  });

  it("eliminates distracting idle motion around questions, thumbnails, studio, quiet mode, and low power", () => {
    const questionResting = resolvePerformance({
      pet: "pip",
      mood: "listen",
      context: "question",
      calm: true,
      size: 68,
      motion: FULL_MOTION,
    });
    expect(questionResting.allowIdleLife).toBe(false);
    expect(questionResting.beatKind).toBe("none");
    expect(questionResting.detail).toBe("none");

    // Asking for a hint triggers a single purposeful pondering settle and still no idle loop.
    const questionHint = resolvePerformance({
      pet: "pip",
      mood: "think",
      context: "question",
      calm: true,
      size: 68,
      changedMood: true,
      motion: FULL_MOTION,
    });
    expect(questionHint.allowIdleLife).toBe(false);
    expect(questionHint.beatKind).toBe("ponder");
    expect(questionHint.detail).toBe("ponder");

    const thumbnail = resolvePerformance({
      pet: "barnaby",
      mood: "care",
      size: 54,
      motion: FULL_MOTION,
    });
    expect(thumbnail.context).toBe("thumbnail");
    expect(thumbnail.allowIdleLife).toBe(false);
    expect(thumbnail.detail).toBe("none");

    const lowPowerStory = resolvePerformance({
      pet: "bramble",
      mood: "listen",
      size: 92,
      motion: resolveMotionPolicy({ quiet: false, reduced: false, hidden: false, lowPower: true, calm: false }),
    });
    expect(lowPowerStory.allowIdleLife).toBe(false);
    expect(lowPowerStory.allowKinetic).toBe(true);
  });

  it("assigns legible acting beats and details for dialogue, mistakes, pondering, and celebration", () => {
    const dialogue = resolvePerformance({
      pet: "barnaby",
      mood: "listen",
      speaking: true,
      size: 92,
      arc: "pier",
      motion: FULL_MOTION,
    });
    expect(dialogue).toMatchObject({ stance: "speaking", beatKind: "dialogue", detail: "dialogue", palette: "tide" });

    const mistake = resolvePerformance({
      pet: "sproutling",
      mood: "care",
      context: "feedback",
      size: 68,
      motion: FULL_MOTION,
    });
    expect(mistake).toMatchObject({ stance: "mistake", beatKind: "comfort", detail: "comfort" });

    const celebrate = resolvePerformance({
      pet: "pip",
      mood: "joy",
      context: "celebration",
      size: 52,
      arc: "places/greenhouse",
      motion: FULL_MOTION,
    });
    expect(celebrate).toMatchObject({ stance: "celebrating", beatKind: "celebrate", detail: "celebrate", palette: "botanical" });
  });

  it("protects emotional continuity during idle glances and anticipation transitions", () => {
    for (const pet of PETS) {
      expect(safeIdleGlanceMood(pet, "care")).toBeNull();
      expect(safeIdleGlanceMood(pet, "joy")).toBeNull();
      expect(safeIdleGlanceMood(pet, "think")).toBe("listen");
      expect(safeIdleGlanceMood(pet, "listen")).not.toBe("care");

      const careBeat = chooseIdleBeat(pet, "care", 1);
      expect(careBeat.glanceMood).toBeNull();
      expect(careBeat.nextDelayMs).toBeGreaterThanOrEqual(6000);
    }

    expect(chooseAnticipationMood("care", "joy", true)).toBe("listen");
    expect(chooseAnticipationMood("care", "joy", false)).toBeNull();
    expect(chooseAnticipationMood("listen", "care", true)).toBeNull();
  });

  it("preserves existing Portrait and Familiar DOM contracts, classes, and quiet restraint in SSR", () => {
    const portraitHtml = renderToStaticMarkup(
      createElement(Portrait, { pet: "bramble", mood: "think", size: 92, arc: "realms/telescope" }),
    );
    expect(portraitHtml).toContain('class="sf-portrait"');
    expect(portraitHtml).toContain('data-mood="think"');
    expect(portraitHtml).toContain('data-palette="starlight"');
    expect(portraitHtml).toContain('src="/art/starfall/portraits/bramble-think.webp"');

    const familiarQuestionHtml = renderToStaticMarkup(
      createElement(Familiar, {
        pet: "barnaby",
        mood: "listen",
        advice: "Take your time.",
        onHint: () => {},
      }),
    );
    expect(familiarQuestionHtml).toContain('class="sf-familiar"');
    expect(familiarQuestionHtml).toContain('data-context="question"');
    expect(familiarQuestionHtml).toContain('role="status"');
    expect(familiarQuestionHtml).toContain("Ask for a hint");
  });

  it("keeps portrait stylesheet free of gradients, raw colors, continuous loops, and flat image warping", () => {
    const css = fs.readFileSync(path.resolve(process.cwd(), "src/components/world/starfall/story-performance.css"), "utf8");
    expect(css).not.toMatch(/(?:linear|radial|conic)-gradient\(/i);
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(css).not.toMatch(/\brgba?\(/i);
    expect(css).not.toMatch(/\binfinite\b/);
    expect(css).not.toMatch(/scale[XY]\(/);
  });
});
