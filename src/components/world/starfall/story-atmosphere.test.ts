import fs from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StoryAtmosphere } from "./StoryAtmosphere";
import {
  adaptLayersForPower,
  resolveAtmosphereSpec,
  seededUnit,
  STORY_ATMOSPHERE_CATALOG,
} from "./story-atmosphere-catalog";

function listWebpNames(dir: string): string[] {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter(entry => entry.isFile() && entry.name.endsWith(".webp"))
    .map(entry => entry.name.replace(/\.webp$/, ""))
    .sort();
}

describe("StoryAtmosphere catalog and rendering", () => {
  it("provides a dedicated atmospheric recipe for every realm, place, shore, and campaign plate in public/art/starfall", () => {
    const root = path.resolve(process.cwd(), "public/art/starfall");
    const realms = listWebpNames(path.join(root, "realms")).map(name => `realms/${name}`);
    const places = listWebpNames(path.join(root, "places")).map(name => `places/${name}`);
    const shores = listWebpNames(path.join(root, "shores")).map(name => `shores/${name}`);
    const topLevel = listWebpNames(root);

    const allSceneKeys = [...realms, ...places, ...shores, ...topLevel];
    expect(allSceneKeys.length).toBeGreaterThanOrEqual(50);

    for (const key of allSceneKeys) {
      expect(STORY_ATMOSPHERE_CATALOG[key], `Missing atmosphere recipe for ${key}`).toBeDefined();
      expect(STORY_ATMOSPHERE_CATALOG[key].layers.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("normalizes scene key formats and falls back cleanly for unknown or empty scenes", () => {
    expect(resolveAtmosphereSpec("realms/kiln")?.key).toBe("realms/kiln");
    expect(resolveAtmosphereSpec("/art/starfall/realms/kiln.webp")?.key).toBe("realms/kiln");
    expect(resolveAtmosphereSpec("realms/index/kiln")?.key).toBe("realms/kiln");
    expect(resolveAtmosphereSpec("places/greenhouse")?.key).toBe("places/greenhouse");
    expect(resolveAtmosphereSpec("greenhouse")?.key).toBe("places/greenhouse");
    expect(resolveAtmosphereSpec("dawn")?.key).toBe("shores/dawn");
    expect(resolveAtmosphereSpec("custom/mystery")?.key).toBe("custom/mystery");
    expect(resolveAtmosphereSpec("")).toBeNull();
    expect(resolveAtmosphereSpec(undefined)).toBeNull();
  });

  it("differentiates layered ambient motifs across contrasting worlds", () => {
    const kilnKinds = resolveAtmosphereSpec("realms/kiln")!.layers.map(l => l.kind);
    const greenhouseKinds = resolveAtmosphereSpec("places/greenhouse")!.layers.map(l => l.kind);
    const feastKinds = resolveAtmosphereSpec("realms/feast")!.layers.map(l => l.kind);
    const telescopeKinds = resolveAtmosphereSpec("realms/telescope")!.layers.map(l => l.kind);
    const cisternKinds = resolveAtmosphereSpec("places/cistern")!.layers.map(l => l.kind);

    expect(kilnKinds).toContain("embers");
    expect(kilnKinds).toContain("hearthGlow");
    expect(greenhouseKinds).toContain("botanicalDrift");
    expect(feastKinds).toContain("snowDrift");
    expect(telescopeKinds).toContain("starfield");
    expect(cisternKinds).toContain("rainDrift");
    expect(cisternKinds).toContain("waterShimmer");
  });

  it("reduces layer complexity gracefully on low-power devices while keeping essential scene identity", () => {
    const kiln = resolveAtmosphereSpec("realms/kiln")!;
    const fullCount = kiln.layers.reduce((sum, l) => sum + l.count, 0);
    const reduced = adaptLayersForPower(kiln.layers, true);
    const reducedCount = reduced.reduce((sum, l) => sum + l.count, 0);

    expect(reduced.length).toBeLessThanOrEqual(2);
    expect(reducedCount).toBeLessThan(fullCount);
    expect(reduced.some(layer => layer.kind === "hearthGlow" || layer.kind === "embers")).toBe(true);
  });

  it("renders deterministic, aria-hidden SVG overlays with zero <span> or <img> collisions inside .sf-plate", () => {
    const htmlA = renderToStaticMarkup(createElement(StoryAtmosphere, { scene: "realms/kiln" }));
    const htmlB = renderToStaticMarkup(createElement(StoryAtmosphere, { scene: "realms/kiln" }));
    expect(htmlA).toBe(htmlB);
    expect(htmlA).toContain('aria-hidden="true"');
    expect(htmlA).toContain('data-scene="realms/kiln"');
    expect(htmlA).toContain('data-palette="ember"');
    expect(htmlA).toContain("sf-atmo-ember");
    // Critical: .sf-plate styles <span> and <img> directly in starfall.css.
    expect(htmlA).not.toMatch(/<span\b/i);
    expect(htmlA).not.toMatch(/<img\b/i);

    const quietHtml = renderToStaticMarkup(createElement(StoryAtmosphere, { scene: "places/greenhouse", quiet: true }));
    expect(quietHtml).toContain('data-motion="still"');
    expect(quietHtml).toContain('data-paused="true"');

    const emptyHtml = renderToStaticMarkup(createElement(StoryAtmosphere, { scene: "" }));
    expect(emptyHtml).toBe("");

    expect(seededUnit("realms/kiln", 2, 1)).toBe(seededUnit("realms/kiln", 2, 1));
  });

  it("keeps atmosphere stylesheet free of CSS gradients and raw color literals", () => {
    const css = fs.readFileSync(path.resolve(process.cwd(), "src/components/world/starfall/story-atmosphere.css"), "utf8");
    expect(css).not.toMatch(/(?:linear|radial|conic)-gradient\(/i);
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(css).not.toMatch(/\brgba?\(/i);
  });
});
