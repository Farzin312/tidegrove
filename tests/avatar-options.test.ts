import { describe, expect, it } from "vitest";
import {
  DEFAULT_WAYFARER_PROFILE,
  LEGACY_DEFAULT_WAYFARER_PROFILE,
  WAYFARER_ARCHETYPES,
  WAYFARER_CLOAKS,
  WAYFARER_EYE_COLORS,
  WAYFARER_HAIR_COLORS,
  WAYFARER_HAIR_STYLES,
  WAYFARER_ORIGIN_IDS,
  WAYFARER_PRESENTATIONS,
  WAYFARER_SKIN_TONES,
  WayfarerProfileSchema,
  applyArchetypePreset,
  findSwatch,
  normalizeHexColor,
  resolveWayfarerProfile,
  type WayfarerProfile,
} from "@/contracts/avatar";
import { ORIGINS } from "@/contracts/origins";
import { UpdateSanctuarySettingsSchema } from "@/contracts/quests";
import { GardenService } from "@/domain/garden-service";
import { openSqliteDb } from "@/storage/db";

const HEX = /^#[0-9A-F]{6}$/;

describe("Wayfarer appearance options", () => {
  it("defaults new Wayfarers to an elegant dark, windswept indigo mage that matches a preset", () => {
    expect(DEFAULT_WAYFARER_PROFILE).toMatchObject({
      archetypeId: "indigo_mage",
      hairStyle: "windswept",
      cloakId: "cobalt_indigo",
      tool: "oak_staff",
      presentation: "neutral",
      customized: false,
    });
    expect(DEFAULT_WAYFARER_PROFILE.origin).toBeUndefined();
    const cloak = WAYFARER_CLOAKS.find((c) => c.id === DEFAULT_WAYFARER_PROFILE.cloakId);
    expect(cloak?.unlockKey).toBeUndefined();
    expect(findSwatch(WAYFARER_HAIR_COLORS, DEFAULT_WAYFARER_PROFILE.hairColor)?.label).toBe("Raven Indigo");
    expect(findSwatch(WAYFARER_EYE_COLORS, DEFAULT_WAYFARER_PROFILE.eyeColor)).not.toBeNull();
    expect(findSwatch(WAYFARER_SKIN_TONES, DEFAULT_WAYFARER_PROFILE.skinTone)).not.toBeNull();
    const preset = WAYFARER_ARCHETYPES.find((a) => a.id === DEFAULT_WAYFARER_PROFILE.archetypeId);
    expect(preset?.profile).toEqual({ ...DEFAULT_WAYFARER_PROFILE, customized: true });
    expect(WayfarerProfileSchema.parse(DEFAULT_WAYFARER_PROFILE)).toEqual(DEFAULT_WAYFARER_PROFILE);
  });

  it("keeps exactly the five hairstyles and offers male, female and neutral presentations", () => {
    expect(WAYFARER_HAIR_STYLES.map((s) => s.id)).toEqual(["windswept", "curly_crown", "long_flow", "short_crop", "braided_bun"]);
    expect(WAYFARER_PRESENTATIONS.map((p) => [p.id, p.label])).toEqual([
      ["male", "Male"],
      ["female", "Female"],
      ["neutral", "Neutral"],
    ]);
  });

  it("ships rich, valid, de-duplicated swatch palettes", () => {
    for (const [list, min] of [[WAYFARER_SKIN_TONES, 8], [WAYFARER_HAIR_COLORS, 12], [WAYFARER_EYE_COLORS, 8]] as const) {
      expect(list.length).toBeGreaterThanOrEqual(min);
      expect(new Set(list.map((s) => s.id)).size).toBe(list.length);
      expect(new Set(list.map((s) => s.hex.toUpperCase())).size).toBe(list.length);
      for (const swatch of list) {
        expect(swatch.hex).toMatch(HEX);
        expect(swatch.label.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it("keeps every archetype preset on starter-only gear with valid colors", () => {
    expect(new Set(WAYFARER_ARCHETYPES.map((a) => a.id)).size).toBe(WAYFARER_ARCHETYPES.length);
    for (const arch of WAYFARER_ARCHETYPES) {
      expect(arch.profile.archetypeId).toBe(arch.id);
      expect(WayfarerProfileSchema.safeParse(arch.profile).success).toBe(true);
      expect(WAYFARER_CLOAKS.find((c) => c.id === arch.profile.cloakId)?.unlockKey).toBeUndefined();
    }
  });

  it("covers every backstory origin with a title and opening", () => {
    expect(Object.keys(ORIGINS).sort()).toEqual([...WAYFARER_ORIGIN_IDS].sort());
    for (const id of WAYFARER_ORIGIN_IDS) {
      expect(ORIGINS[id].title.length).toBeGreaterThan(0);
      expect(ORIGINS[id].opening.length).toBeGreaterThan(0);
    }
  });

  it("normalizes custom hex colors from native color inputs", () => {
    expect(normalizeHexColor("#a1b2c3")).toBe("#A1B2C3");
    expect(normalizeHexColor("abc")).toBe("#AABBCC");
    expect(normalizeHexColor(" #1e1b2e ")).toBe("#1E1B2E");
    expect(normalizeHexColor("#12345")).toBeNull();
    expect(normalizeHexColor("red")).toBeNull();
    expect(normalizeHexColor(undefined)).toBeNull();
    expect(findSwatch(WAYFARER_HAIR_COLORS, "#1e1b2e")?.id).toBe("raven_indigo");
    expect(findSwatch(WAYFARER_HAIR_COLORS, "#123456")).toBeNull();
  });
});

describe("Wayfarer profile validation & presets", () => {
  it("accepts the new optional fields and rejects invalid values", () => {
    const ok = WayfarerProfileSchema.safeParse({ presentation: "female", eyeColor: "#2f6f9a", origin: "repair" });
    expect(ok.success && ok.data).toMatchObject({ presentation: "female", eyeColor: "#2f6f9a", origin: "repair" });
    expect(WayfarerProfileSchema.safeParse({ presentation: "other" }).success).toBe(false);
    expect(WayfarerProfileSchema.safeParse({ eyeColor: "blue" }).success).toBe(false);
    expect(WayfarerProfileSchema.safeParse({ origin: "revenge" }).success).toBe(false);
  });

  it("does not inject new fields into partial patches (old clients stay compatible)", () => {
    const patch = UpdateSanctuarySettingsSchema.parse({ wayfarer: { hairStyle: "curly_crown" } });
    expect(patch.wayfarer).toEqual({ hairStyle: "curly_crown" });
    const full = UpdateSanctuarySettingsSchema.parse({ wayfarer: { presentation: "male", eyeColor: "#3F6B45", origin: "wonder" } });
    expect(full.wayfarer).toEqual({ presentation: "male", eyeColor: "#3F6B45", origin: "wonder" });
  });

  it("presets preserve skin tone, presentation, eye color and origin", () => {
    const current: WayfarerProfile = {
      ...DEFAULT_WAYFARER_PROFILE,
      skinTone: "#4A2E22",
      presentation: "female",
      eyeColor: "#ABCDEF",
      origin: "repair",
      hairColor: "#123456",
    };
    const archivist = WAYFARER_ARCHETYPES.find((a) => a.id === "starlight_archivist")!;
    const next = applyArchetypePreset(current, archivist);
    expect(next).toMatchObject({
      archetypeId: "starlight_archivist",
      hairStyle: archivist.profile.hairStyle,
      hairColor: archivist.profile.hairColor,
      cloakId: archivist.profile.cloakId,
      skinTone: "#4A2E22",
      presentation: "female",
      eyeColor: "#ABCDEF",
      origin: "repair",
      customized: true,
    });
  });

  it("presets fall back to the preset's own presentation/eyes and never invent an origin", () => {
    const legacy: WayfarerProfile = { ...LEGACY_DEFAULT_WAYFARER_PROFILE };
    const mage = WAYFARER_ARCHETYPES.find((a) => a.id === "indigo_mage")!;
    const next = applyArchetypePreset(legacy, mage);
    expect(next.presentation).toBe(mage.profile.presentation);
    expect(next.eyeColor).toBe(mage.profile.eyeColor);
    expect("origin" in next).toBe(false);
    const botanist = WAYFARER_ARCHETYPES.find((a) => a.id === "meadow_botanist")!;
    const plain = applyArchetypePreset(legacy, botanist);
    expect("presentation" in plain || "eyeColor" in plain || "origin" in plain).toBe(false);
  });
});

describe("Old saves", () => {
  it("upgrades an untouched legacy starter to the new default", () => {
    expect(resolveWayfarerProfile(undefined)).toEqual(DEFAULT_WAYFARER_PROFILE);
    expect(resolveWayfarerProfile({})).toEqual(DEFAULT_WAYFARER_PROFILE);
    expect(resolveWayfarerProfile({ ...LEGACY_DEFAULT_WAYFARER_PROFILE })).toEqual(DEFAULT_WAYFARER_PROFILE);
  });

  it("retains customized profiles verbatim and fills only missing new fields", () => {
    const saved = {
      archetypeId: "hearth_artisan",
      wayfarerTitle: "Hearth Artisan",
      skinTone: "#8D5B3E",
      hairStyle: "curly_crown",
      hairColor: "#1F1A17",
      cloakId: "oatmeal_linen",
      headgear: "sprout_leaf",
      tool: "lantern_crook",
      familiar: "barnaby",
      customized: true,
    };
    const resolved = resolveWayfarerProfile(saved);
    expect(resolved).toMatchObject(saved);
    expect(resolved.presentation).toBe(DEFAULT_WAYFARER_PROFILE.presentation);
    expect(resolved.eyeColor).toBe(DEFAULT_WAYFARER_PROFILE.eyeColor);
    expect(resolved.origin).toBeUndefined();
  });

  it("retains partial picks even when the customized flag was never set", () => {
    const resolved = resolveWayfarerProfile({ ...LEGACY_DEFAULT_WAYFARER_PROFILE, hairStyle: "braided_bun" });
    expect(resolved.hairStyle).toBe("braided_bun");
    expect(resolved.archetypeId).toBe("meadow_botanist");
    expect(resolved.customized).toBe(false);
  });

  it("drops only the corrupt fields of a damaged save", () => {
    const resolved = resolveWayfarerProfile({
      customized: true,
      hairStyle: "mohawk",
      hairColor: "not-a-color",
      eyeColor: "#2f6f9a",
      origin: "wonder",
      presentation: "male",
      skinTone: "#c68b59",
    });
    expect(resolved.hairStyle).toBe(DEFAULT_WAYFARER_PROFILE.hairStyle);
    expect(resolved.hairColor).toBe(DEFAULT_WAYFARER_PROFILE.hairColor);
    expect(resolved).toMatchObject({ eyeColor: "#2F6F9A", origin: "wonder", presentation: "male", skinTone: "#C68B59", customized: true });
  });

  it("persists presentation, eye color and origin through the validated settings flow", async () => {
    const db = await openSqliteDb(":memory:");
    const service = new GardenService(db, "user_avatar_options");
    await service.ensureBootstrapped("typical");

    const saved = await service.updateSanctuarySettings({
      wayfarer: { presentation: "female", eyeColor: "#8FB8D6", origin: "promise", hairColor: "#9A86B8", customized: true },
    });
    expect(saved.wayfarer).toMatchObject({ presentation: "female", eyeColor: "#8FB8D6", origin: "promise", hairColor: "#9A86B8" });

    // A later unrelated settings save (or a preset-only patch) must not wipe the identity choices.
    await service.updateSanctuarySettings({ playStyle: "calm_garden" });
    await service.updateSanctuarySettings({ wayfarer: { hairStyle: "long_flow", cloakId: "terracotta_clay" } });
    const reloaded = await service.getSanctuarySettings();
    expect(reloaded.wayfarer).toMatchObject({ presentation: "female", eyeColor: "#8FB8D6", origin: "promise", hairStyle: "long_flow" });

    await expect(service.updateSanctuarySettings({ wayfarer: { origin: "nope" } })).rejects.toThrow();
  });
});
