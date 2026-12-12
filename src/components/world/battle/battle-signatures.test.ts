import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WAYFARER_TOOLS, type WayfarerTool } from "@/contracts/avatar";
import { disposeTree } from "../sanctuary-kit";
import { createCasting, createComets, createFxTextures, createImpacts, createNova, createSparks, createWard } from "./battle-fx";
import { releaseShared } from "./battle-materials";
import {
  ARC_ATMOSPHERES,
  NEUTRAL_ATMOSPHERE,
  TOOL_SIGNATURES,
  blendHex,
  resolveArcAtmosphere,
  resolveBattleStyle,
  resolveToolSignature,
} from "./battle-signatures";
import type { ArcPalette } from "./battle-types";

const HEX = /^#[0-9A-F]{6}$/i;
const ALL_PALETTES: readonly ArcPalette[] = ["hearth", "botanical", "tide", "starlight", "brass", "ember", "frost"];

function stubCanvasDocument() {
  vi.stubGlobal("document", {
    createElement: () => ({ width: 0, height: 0, getContext: () => null }),
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Battle tool signatures & arc palettes", () => {
  it("covers all six equipped Wayfarer tools with distinct hues and orb-specific craft", () => {
    const toolIds = WAYFARER_TOOLS.map((t) => t.id);
    expect(toolIds).toHaveLength(6);
    expect(Object.keys(TOOL_SIGNATURES).sort()).toEqual([...toolIds].sort());

    const primaries = new Set<string>();
    const orbs: WayfarerTool[] = [];

    for (const id of toolIds) {
      const sig = resolveToolSignature(id);
      expect(sig.tool).toBe(id);
      for (const hex of [sig.primary, sig.accent, sig.core, sig.wardPane, sig.wardEdge]) {
        expect(hex).toMatch(HEX);
      }
      primaries.add(sig.primary.toUpperCase());
      if (sig.orb) {
        orbs.push(id);
        expect(sig.bolt.orbitRadius).toBeGreaterThanOrEqual(0.08);
        expect(sig.bolt.orbitTurns).toBeGreaterThanOrEqual(2);
        expect(Math.abs(sig.cast.orbTilt)).toBeGreaterThan(0.3);
        expect(sig.cast.forwardOffset).toBeLessThanOrEqual(0.14);
      } else {
        expect(sig.cast.orbTilt).toBe(0);
      }
    }

    expect(primaries.size).toBe(6);
    expect(orbs.sort()).toEqual(["signal_orb", "tide_orb"]);
    expect(resolveToolSignature(undefined).tool).toBe("lantern_crook");
    expect(resolveToolSignature("unknown_tool").tool).toBe("lantern_crook");
  });

  it("harmonizes solo encounters with every ArcPalette while keeping nocturnal readability", () => {
    const seenSkies = new Set<string>();
    for (const palette of ALL_PALETTES) {
      const atm = resolveArcAtmosphere(palette, "wisp");
      expect(atm.key).toBe(palette);
      seenSkies.add(`${atm.low}|${atm.inlayGlass}|${atm.inlayBrass}`);

      // Deep nocturnal zenith keeps UI cards and foreground silhouettes legible.
      const zenithL = new THREE.Color(atm.zenith).getHSL({ h: 0, s: 0, l: 0 }).l;
      expect(zenithL).toBeLessThan(0.14);

      const style = resolveBattleStyle({ tool: "oak_staff", palette, foe: "stag", calm: false, lowPower: false });
      expect(style.arcBlend).toBeGreaterThan(0);
      expect(style.arcBlend).toBeLessThanOrEqual(0.2);
      // Equipped tool always keeps its own dominant primary hue.
      expect(style.tool.primary).toBe(TOOL_SIGNATURES.oak_staff.primary);
      expect(style.spellAccent).toBe(blendHex(TOOL_SIGNATURES.oak_staff.accent, ARC_ATMOSPHERES[palette].spellTint, style.arcBlend));
    }
    expect(seenSkies.size).toBe(ALL_PALETTES.length);
  });

  it("enforces fair neutral observatory baseline for Eclipse Rival and omitted palettes", () => {
    const neutral = resolveBattleStyle({ tool: "tide_orb", foe: "wisp", calm: false, lowPower: false });
    expect(neutral.atmosphere).toBe(NEUTRAL_ATMOSPHERE);
    expect(neutral.arcBlend).toBe(0);
    expect(neutral.spellAccent).toBe(TOOL_SIGNATURES.tide_orb.accent);

    // Even if a palette is passed on a Rival duel, rival stays strictly neutral and fair.
    const rival = resolveBattleStyle({ tool: "signal_orb", palette: "ember", foe: "rival", calm: false, lowPower: false });
    expect(rival.atmosphere).toBe(NEUTRAL_ATMOSPHERE);
    expect(rival.arcBlend).toBe(0);
    expect(rival.spellAccent).toBe(TOOL_SIGNATURES.signal_orb.accent);
    expect(rival.wardEdge).toBe(TOOL_SIGNATURES.signal_orb.wardEdge);
  });

  it("restrains flash, shake, exposure, and particles across full, low-power, and quiet/reduced modes", () => {
    const full = resolveBattleStyle({ tool: "astrolabe_staff", palette: "starlight", foe: "keeper", calm: false, lowPower: false });
    const low = resolveBattleStyle({ tool: "astrolabe_staff", palette: "starlight", foe: "keeper", calm: false, lowPower: true });
    const calm = resolveBattleStyle({ tool: "astrolabe_staff", palette: "starlight", foe: "keeper", calm: true, lowPower: false });

    expect(full.limits.maxFlashPower).toBeLessThanOrEqual(13);
    expect(full.limits.exposurePulse).toBeLessThanOrEqual(0.12);
    expect(full.limits.maxShake).toBeLessThanOrEqual(0.75);

    expect(low.limits.particleScale).toBeLessThan(full.limits.particleScale);
    expect(low.limits.wardShards).toBeLessThan(full.limits.wardShards);
    expect(low.limits.maxFlashPower).toBeLessThan(full.limits.maxFlashPower);

    expect(calm.limits.maxShake).toBe(0);
    expect(calm.limits.particleScale).toBeLessThan(low.limits.particleScale);
    expect(calm.limits.maxFlashPower).toBeLessThan(low.limits.maxFlashPower);
    expect(calm.limits.exposurePulse).toBeLessThan(low.limits.exposurePulse);
    expect(calm.limits.novaOpacity).toBeLessThan(low.limits.novaOpacity);
  });
});

describe("Battle FX tip anchoring, tool signatures, and disposal", () => {
  it("anchors casting star at the exact physical tip, stays hidden while idle, and tilts orb rings", () => {
    stubCanvasDocument();
    const scene = new THREE.Scene();
    const tex = createFxTextures();
    const casting = createCasting(scene, tex);
    const tip = new THREE.Vector3(-1.4, 1.85, 1.35);
    const target = new THREE.Vector3(1.9, 1.1, -1.2);
    const ground = new THREE.Vector3(-1.4, 0, 1.35);

    // Idle (charge 0): nothing visible to distract while reading.
    casting.update(1, tip, target, ground, new THREE.Color("#87F4ED"), 0, false, 0);
    scene.updateMatrixWorld(true);
    const source = scene.children[0] as THREE.Group;
    const star = source.children.find((c): c is THREE.Sprite => c instanceof THREE.Sprite)!;
    const discs = source.children.filter((c): c is THREE.Mesh => c instanceof THREE.Mesh);
    expect(star.visible).toBe(false);
    expect(discs.every((d) => !d.visible)).toBe(true);

    // Active orb cast: star sits physically on the exact tip, discs stay compactly anchored, outer ring tilts.
    const orb = TOOL_SIGNATURES.tide_orb;
    casting.update(1.2, tip, target, ground, new THREE.Color(orb.primary), 0.9, false, 0, {
      accent: new THREE.Color(orb.accent),
      core: new THREE.Color(orb.core),
      spin: orb.cast.spin,
      scale: orb.cast.scale,
      forwardOffset: orb.cast.forwardOffset,
      orbTilt: orb.cast.orbTilt,
    });
    scene.updateMatrixWorld(true);
    const starWorld = star.getWorldPosition(new THREE.Vector3());
    expect(starWorld.distanceTo(tip)).toBeLessThan(1e-5);
    expect(discs[0].position.z).toBeCloseTo(orb.cast.forwardOffset, 4);
    expect(discs[1].rotation.x).toBeCloseTo(orb.cast.orbTilt, 4);

    releaseShared(scene);
    disposeTree(scene);
    Object.values(tex).forEach((t) => t.dispose());
  });

  it("drives orb satellites, respects flight timing & tail restraint, tints ward/nova, and disposes cleanly", () => {
    stubCanvasDocument();
    const scene = new THREE.Scene();
    const tex = createFxTextures();
    const sparks = createSparks(scene, 128);
    const emitSpy = vi.spyOn(sparks, "emit");
    const cometGroup = new THREE.Group();
    scene.add(cometGroup);
    const comets = createComets(cometGroup, sparks, tex);
    const impacts = createImpacts(scene, tex);
    const ward = createWard(scene, sparks, tex);
    const nova = createNova(scene, tex);

    const from = new THREE.Vector3(-1.5, 1.6, 1.4);
    const to = new THREE.Vector3(2, 1.1, -1.2);
    const onHit = vi.fn();
    const sig = TOOL_SIGNATURES.signal_orb;

    comets.fire({
      from,
      to: () => to,
      arc: sig.bolt.arc,
      sway: sig.bolt.sway,
      seconds: 0.37,
      color: new THREE.Color(sig.primary),
      accent: new THREE.Color(sig.accent),
      core: new THREE.Color(sig.core),
      size: sig.bolt.size,
      orbitRadius: sig.bolt.orbitRadius,
      orbitTurns: sig.bolt.orbitTurns,
      tailRate: 1,
      onHit,
    });

    comets.update(0.18, 0.18);
    expect(onHit).not.toHaveBeenCalled();
    // All 4 sprites (head, core, glint, orbiting satellite) are active for an orb bolt.
    expect(cometGroup.children.filter((c) => c.visible).length).toBe(4);
    const fullEmits = emitSpy.mock.calls.length;
    expect(fullEmits).toBeGreaterThan(2);

    // Finishes on the exact 0.37s cadence.
    comets.update(0.2, 0.38);
    expect(onHit).toHaveBeenCalledTimes(1);
    expect(cometGroup.children.filter((c) => c.visible).length).toBe(0);

    // Non-orb shot keeps satellite sprite hidden; quiet/calm tailRate emits fewer trail sparks.
    emitSpy.mockClear();
    comets.fire({
      from,
      to: () => to,
      arc: TOOL_SIGNATURES.lantern_crook.bolt.arc,
      seconds: 0.37,
      color: new THREE.Color(TOOL_SIGNATURES.lantern_crook.primary),
      size: TOOL_SIGNATURES.lantern_crook.bolt.size,
      orbitRadius: 0,
      tailRate: 0.32,
    });
    comets.update(0.18, 0.56);
    expect(cometGroup.children.filter((c) => c.visible).length).toBe(3);
    expect(emitSpy.mock.calls.length).toBeLessThan(fullEmits);

    // Ward carries equipped tool palette and obeys restrained shatter count.
    emitSpy.mockClear();
    const pane = new THREE.Color(TOOL_SIGNATURES.oak_staff.wardPane);
    const edge = new THREE.Color(TOOL_SIGNATURES.oak_staff.wardEdge);
    ward.raise({ pane, edge });
    expect(ward.up).toBe(true);
    expect(ward.paneColor.getHexString()).toBe(pane.getHexString());
    ward.update(0.05, 0.5, from, 0.3);
    ward.shatter(10);
    expect(ward.up).toBe(false);
    expect(emitSpy.mock.calls.length).toBe(10);

    // Nova & impacts accept tool accent & restrained intensity without throwing.
    nova.strike(to, new THREE.Color(sig.primary), true, new THREE.Color(sig.accent), 0.68);
    nova.update(0.1, new THREE.Vector3(0, 3, 9));
    impacts.pop(to, new THREE.Color(sig.core), 0.8, false, new THREE.Color(sig.accent), 0.72);
    impacts.update(0.1);

    // Disposal completes cleanly.
    expect(() => {
      comets.clear();
      impacts.clear();
      nova.clear();
      sparks.clear();
      releaseShared(scene);
      disposeTree(scene);
      Object.values(tex).forEach((t) => t.dispose());
    }).not.toThrow();
  });
});
