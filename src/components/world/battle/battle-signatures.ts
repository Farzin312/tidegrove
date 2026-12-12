/**
 * Pure spell FX signatures for the six equipped Wayfarer tools (including both suspended orbs)
 * and restrained nocturnal observatory atmospheres for solo storybook ArcPalettes.
 * Rival / neutral stages always keep the fair observatory baseline with zero arc tinting.
 */
import type { WayfarerTool } from "@/contracts/avatar";
import type { ArcPalette, BattleFoe } from "./battle-types";

export interface ToolBoltProfile {
  /** Vertical bow of the flight path (metres). */
  arc: number;
  /** Gentle lateral curve (metres); subtle for orb trajectories, zero for classic staves. */
  sway: number;
  /** Visual head scale (kept restrained for framing). */
  size: number;
  /** Tail spark gravity (negative drifts upward like fireflies; positive falls like dew). */
  tailGrav: number;
  /** Initial upward velocity bias for tail motes. */
  tailLift: number;
  /** Subtle orbiting satellite glint radius around the bolt head (prominent on both orbs). */
  orbitRadius: number;
  /** Orbital turns completed over the bolt flight. */
  orbitTurns: number;
  /** Tip release spark burst count at full power. */
  burstCount: number;
  /** Pool ripple strength at the caster's feet on release. */
  ripple: number;
}

export interface ToolCastProfile {
  /** Casting sigil angular speed multiplier. */
  spin: number;
  /** Casting sigil radius multiplier (kept compact so framing stays clear). */
  scale: number;
  /** Short forward offset (metres) from the physical tip to the sigil disc; the star core stays at 0 on the tip. */
  forwardOffset: number;
  /** Gimbal tilt (radians) for the outer casting ring on suspended orbs; 0 for staves and wands. */
  orbTilt: number;
}

export interface ToolNovaProfile {
  /** Falling spark rain gravity after the starlight pillar lands. */
  rainGrav: number;
  /** Impact water ripple scale on the pillar's pool wave. */
  ripple: number;
}

export interface ToolSpellSignature {
  tool: WayfarerTool;
  /** True for the two palm-cradled suspended orbs (`tide_orb`, `signal_orb`). */
  orb: boolean;
  /** Dominant spell and tip-lantern hue. */
  primary: string;
  /** Harmonic secondary hue for trails, impact rings, and nova halos. */
  accent: string;
  /** Soft luminous heart hue (pastel-tinted rather than clipped white). */
  core: string;
  /** Leaded-glass ward dome pane hue. */
  wardPane: string;
  /** Leaded-glass ward leading, floor sigil, and shatter trim hue. */
  wardEdge: string;
  bolt: ToolBoltProfile;
  cast: ToolCastProfile;
  nova: ToolNovaProfile;
}

export interface ArcAtmosphere {
  key: ArcPalette | "neutral";
  zenith: string;
  mid: string;
  low: string;
  haze: string;
  fog: string;
  auroraLow: string;
  auroraHigh: string;
  hemiSky: string;
  hemiGround: string;
  moon: string;
  keyLight: string;
  waterDeep: string;
  waterShallow: string;
  inlayGlass: string;
  inlayBrass: string;
  lampHalo: string;
  /** Subtle secondary spell accent tint applied gently in solo encounters only. */
  spellTint: string;
}

export interface StageRestraintLimits {
  /** Multiplier for particle burst counts and trail density. */
  particleScale: number;
  /** Cap on transient impact PointLight intensity (prevents white-out flash overload). */
  maxFlashPower: number;
  /** Cap on camera impact jolt (0 under quiet/reduced motion). */
  maxShake: number;
  /** Cap on transient toneMappingExposure boost during major casts/impacts. */
  exposurePulse: number;
  /** Multiplier for Nova pillar/halo opacity. */
  novaOpacity: number;
  /** Number of shards emitted when a raised Ward absorbs a strike. */
  wardShards: number;
  /** Steady tip-lantern hue blend while reading/idle (no flicker). */
  idleTipTint: number;
}

export interface ResolvedBattleStyle {
  tool: ToolSpellSignature;
  atmosphere: ArcAtmosphere;
  /** Harmonized accent hue (tool accent gently kissed by solo arc tint; pure tool accent in neutral/rival). */
  spellAccent: string;
  /** Harmonized ward trim hue (tool wardEdge gently kissed by solo arc tint; pure tool wardEdge in neutral/rival). */
  wardEdge: string;
  /** 0 in rival/neutral stages; small restrained blend in solo arc encounters. */
  arcBlend: number;
  limits: StageRestraintLimits;
}

export const TOOL_SIGNATURES: Readonly<Record<WayfarerTool, ToolSpellSignature>> = {
  lantern_crook: {
    tool: "lantern_crook",
    orb: false,
    primary: "#FFC56B",
    accent: "#FFE7A8",
    core: "#FFF6DC",
    wardPane: "#FFD68A",
    wardEdge: "#FFF0C2",
    bolt: { arc: 0.78, sway: 0, size: 0.75, tailGrav: -0.32, tailLift: 0.24, orbitRadius: 0, orbitTurns: 0, burstCount: 13, ripple: 0.52 },
    cast: { spin: 0.86, scale: 0.96, forwardOffset: 0.18, orbTilt: 0 },
    nova: { rainGrav: 1.65, ripple: 1.85 },
  },
  copper_wand: {
    tool: "copper_wand",
    orb: false,
    primary: "#8FE9FF",
    accent: "#D2F7FF",
    core: "#F2FDFF",
    wardPane: "#8AE6FF",
    wardEdge: "#D9FAFF",
    bolt: { arc: 0.54, sway: 0, size: 0.68, tailGrav: 1.45, tailLift: 0.08, orbitRadius: 0, orbitTurns: 0, burstCount: 12, ripple: 0.48 },
    cast: { spin: 1.24, scale: 0.88, forwardOffset: 0.15, orbTilt: 0 },
    nova: { rainGrav: 3.1, ripple: 1.9 },
  },
  oak_staff: {
    tool: "oak_staff",
    orb: false,
    primary: "#8CF0A8",
    accent: "#E8F6B2",
    core: "#F2FFF0",
    wardPane: "#7CE4A4",
    wardEdge: "#EFE7A6",
    bolt: { arc: 0.72, sway: -0.07, size: 0.73, tailGrav: 0.14, tailLift: 0.18, orbitRadius: 0, orbitTurns: 0, burstCount: 13, ripple: 0.56 },
    cast: { spin: 0.92, scale: 0.98, forwardOffset: 0.18, orbTilt: 0 },
    nova: { rainGrav: 1.35, ripple: 1.95 },
  },
  astrolabe_staff: {
    tool: "astrolabe_staff",
    orb: false,
    primary: "#FFE9A6",
    accent: "#A8D8FF",
    core: "#FFFBF0",
    wardPane: "#A0D6FF",
    wardEdge: "#FFE9A6",
    bolt: { arc: 0.84, sway: 0, size: 0.76, tailGrav: 0.08, tailLift: 0.04, orbitRadius: 0.045, orbitTurns: 1.5, burstCount: 14, ripple: 0.54 },
    cast: { spin: 1.12, scale: 1.0, forwardOffset: 0.18, orbTilt: 0 },
    nova: { rainGrav: 2.2, ripple: 2.0 },
  },
  tide_orb: {
    tool: "tide_orb",
    orb: true,
    primary: "#87F4ED",
    accent: "#A4D6FF",
    core: "#ECFFFD",
    wardPane: "#7AECE6",
    wardEdge: "#D6FAFF",
    bolt: { arc: 0.45, sway: -0.22, size: 0.71, tailGrav: 0.65, tailLift: 0.14, orbitRadius: 0.11, orbitTurns: 2.0, burstCount: 14, ripple: 0.68 },
    cast: { spin: 1.04, scale: 0.9, forwardOffset: 0.13, orbTilt: 0.48 },
    nova: { rainGrav: 1.95, ripple: 2.15 },
  },
  signal_orb: {
    tool: "signal_orb",
    orb: true,
    primary: "#FFBD69",
    accent: "#E596F4",
    core: "#FFF2E6",
    wardPane: "#D8A4FF",
    wardEdge: "#FFCC82",
    bolt: { arc: 0.36, sway: 0.18, size: 0.7, tailGrav: 0.04, tailLift: 0, orbitRadius: 0.095, orbitTurns: 3.25, burstCount: 13, ripple: 0.5 },
    cast: { spin: 1.32, scale: 0.88, forwardOffset: 0.13, orbTilt: -0.56 },
    nova: { rainGrav: 2.35, ripple: 1.85 },
  },
};

export const NEUTRAL_ATMOSPHERE: ArcAtmosphere = {
  key: "neutral",
  zenith: "#070A26",
  mid: "#10134A",
  low: "#5853A9",
  haze: "#96D5FF",
  fog: "#152454",
  auroraLow: "#6EFACC",
  auroraHigh: "#C2A0FF",
  hemiSky: "#93AAFF",
  hemiGround: "#3479B2",
  moon: "#A4DFFF",
  keyLight: "#FFDEDD",
  waterDeep: "#070E29",
  waterShallow: "#19316A",
  inlayGlass: "#53C6F6",
  inlayBrass: "#FFC577",
  lampHalo: "#FF9448",
  spellTint: "#FFE9A6",
};

export const ARC_ATMOSPHERES: Readonly<Record<ArcPalette, ArcAtmosphere>> = {
  hearth: {
    key: "hearth",
    zenith: "#090B24",
    mid: "#161644",
    low: "#66508A",
    haze: "#C6C4EA",
    fog: "#1A234C",
    auroraLow: "#88ECC2",
    auroraHigh: "#D6AEEC",
    hemiSky: "#9DAEFF",
    hemiGround: "#3B74A0",
    moon: "#B6DCFF",
    keyLight: "#FFE2C8",
    waterDeep: "#090F29",
    waterShallow: "#1D3164",
    inlayGlass: "#6AC6E8",
    inlayBrass: "#FFD082",
    lampHalo: "#FFA658",
    spellTint: "#FFD48A",
  },
  botanical: {
    key: "botanical",
    zenith: "#060D22",
    mid: "#0E1C42",
    low: "#466196",
    haze: "#9BE5DB",
    fog: "#12294A",
    auroraLow: "#72F5BE",
    auroraHigh: "#96B8F4",
    hemiSky: "#8DC8E8",
    hemiGround: "#2E7D78",
    moon: "#A5F0E2",
    keyLight: "#E8F6E8",
    waterDeep: "#061226",
    waterShallow: "#16385E",
    inlayGlass: "#5EDBB8",
    inlayBrass: "#F5CE7B",
    lampHalo: "#FFB56B",
    spellTint: "#A6F0C0",
  },
  tide: {
    key: "tide",
    zenith: "#050C26",
    mid: "#0C1A4E",
    low: "#3F63A8",
    haze: "#8FE2FF",
    fog: "#112858",
    auroraLow: "#72F2E8",
    auroraHigh: "#9AB4FF",
    hemiSky: "#8BB8FF",
    hemiGround: "#267EA8",
    moon: "#9BE8FF",
    keyLight: "#E4F0FF",
    waterDeep: "#05102B",
    waterShallow: "#14376E",
    inlayGlass: "#55DCF5",
    inlayBrass: "#E9D9A4",
    lampHalo: "#FFAE6A",
    spellTint: "#92ECFF",
  },
  starlight: {
    key: "starlight",
    zenith: "#070928",
    mid: "#121452",
    low: "#5B52B0",
    haze: "#A4D2FF",
    fog: "#162258",
    auroraLow: "#7AEEE0",
    auroraHigh: "#C2A0FF",
    hemiSky: "#9DA4FF",
    hemiGround: "#3A6DB8",
    moon: "#B4D8FF",
    keyLight: "#F2E4FF",
    waterDeep: "#070D2C",
    waterShallow: "#1A2E6E",
    inlayGlass: "#68C2FF",
    inlayBrass: "#FFE092",
    lampHalo: "#FF9D5C",
    spellTint: "#C8C2FF",
  },
  brass: {
    key: "brass",
    zenith: "#090C24",
    mid: "#161B44",
    low: "#66598E",
    haze: "#C8D0E8",
    fog: "#1B264C",
    auroraLow: "#8AE6C4",
    auroraHigh: "#C6ACEA",
    hemiSky: "#A4B4E8",
    hemiGround: "#3E7096",
    moon: "#B6D8F4",
    keyLight: "#FFE6C4",
    waterDeep: "#091028",
    waterShallow: "#1D3262",
    inlayGlass: "#62BEE6",
    inlayBrass: "#FFCC6E",
    lampHalo: "#FFA84C",
    spellTint: "#F7CF7E",
  },
  ember: {
    key: "ember",
    zenith: "#0B0922",
    mid: "#1C1542",
    low: "#764F84",
    haze: "#D4B4CE",
    fog: "#221F4A",
    auroraLow: "#F0B696",
    auroraHigh: "#C29CE8",
    hemiSky: "#A8A4E8",
    hemiGround: "#4A6696",
    moon: "#C4D2FF",
    keyLight: "#FFD8C4",
    waterDeep: "#0C0D26",
    waterShallow: "#242A5E",
    inlayGlass: "#6CB8E6",
    inlayBrass: "#FFB872",
    lampHalo: "#FF8E4E",
    spellTint: "#FFB588",
  },
  frost: {
    key: "frost",
    zenith: "#060D28",
    mid: "#0E1D52",
    low: "#4E6CB0",
    haze: "#B8EAFF",
    fog: "#132B5C",
    auroraLow: "#9AF4FF",
    auroraHigh: "#B2C8FF",
    hemiSky: "#A8CCFF",
    hemiGround: "#3884B8",
    moon: "#C2ECFF",
    keyLight: "#E8F2FF",
    waterDeep: "#06112E",
    waterShallow: "#183972",
    inlayGlass: "#84E4FF",
    inlayBrass: "#E8E6C8",
    lampHalo: "#FFC07A",
    spellTint: "#BCEEFF",
  },
};

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace(/^#/, "");
  const n = Number.parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Deterministic sRGB hex blend for harmonizing tool spells gently with a solo encounter's arc palette. */
export function blendHex(a: string, b: string, amount: number): string {
  const t = Math.min(1, Math.max(0, amount));
  if (t <= 0) return a.toUpperCase();
  if (t >= 1) return b.toUpperCase();
  const [ar, ag, ab] = parseHex(a);
  const [br, bg, bb] = parseHex(b);
  const ch = (x: number, y: number) => Math.round(x + (y - x) * t).toString(16).padStart(2, "0");
  return `#${ch(ar, br)}${ch(ag, bg)}${ch(ab, bb)}`.toUpperCase();
}

export function resolveToolSignature(tool: WayfarerTool | string | undefined): ToolSpellSignature {
  if (tool && Object.hasOwn(TOOL_SIGNATURES, tool)) return TOOL_SIGNATURES[tool as WayfarerTool];
  return TOOL_SIGNATURES.lantern_crook;
}

export function resolveArcAtmosphere(palette: ArcPalette | undefined, foe: BattleFoe): ArcAtmosphere {
  // Multiplayer / Eclipse Rival duels stay on the neutral observatory baseline for visual fairness.
  if (!palette || foe === "rival") return NEUTRAL_ATMOSPHERE;
  return Object.hasOwn(ARC_ATMOSPHERES, palette) ? ARC_ATMOSPHERES[palette] : NEUTRAL_ATMOSPHERE;
}

export function resolveBattleStyle(input: {
  tool: WayfarerTool | string | undefined;
  palette?: ArcPalette;
  foe: BattleFoe;
  calm: boolean;
  lowPower: boolean;
}): ResolvedBattleStyle {
  const tool = resolveToolSignature(input.tool);
  const atmosphere = resolveArcAtmosphere(input.palette, input.foe);
  const arcBlend = atmosphere.key === "neutral" ? 0 : 0.16;
  const spellAccent = arcBlend > 0 ? blendHex(tool.accent, atmosphere.spellTint, arcBlend) : tool.accent;
  const wardEdge = arcBlend > 0 ? blendHex(tool.wardEdge, atmosphere.spellTint, arcBlend * 0.75) : tool.wardEdge;
  const limits: StageRestraintLimits = {
    particleScale: input.calm ? 0.32 : input.lowPower ? 0.65 : 1,
    maxFlashPower: input.calm ? 5.5 : input.lowPower ? 10.5 : 12.5,
    maxShake: input.calm ? 0 : input.lowPower ? 0.55 : 0.72,
    exposurePulse: input.calm ? 0.035 : input.lowPower ? 0.08 : 0.1,
    novaOpacity: input.calm ? 0.68 : input.lowPower ? 0.88 : 1,
    wardShards: input.calm ? 10 : input.lowPower ? 20 : 28,
    idleTipTint: 0.54,
  };
  return { tool, atmosphere, spellAccent, wardEdge, arcBlend, limits };
}
