export type WeatherMood =
  | "auto"
  | "golden_sunbreak"
  | "sunlit_breeze"
  | "silver_sunshower"
  | "amber_twilight"
  | "morning_mist"
  | "starlit_aurora";

export type ActiveWeatherKind = Exclude<WeatherMood, "auto">;

export interface ResolvedWeather {
  kind: ActiveWeatherKind;
  label: string;
  poeticLine: string;
  reason: string;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  sunColor: string;
  sunIntensity: number;
  ambientColor: string;
  ambientIntensity: number;
  rainIntensity: number;
  fireflyDensity: number;
  auroraIntensity: number;
  mistIntensity: number;
  windStrength: number;
  lanternWarmth: number;
}

export interface WeatherTelemetryInput {
  vitalityAura: number;
  recentVitalityCount7d: number;
  daysSinceLastActivity: number;
  learningBuiltCount: number;
  ideasWateredToday: number;
  recentBloom: boolean;
  localHour?: number;
  override?: WeatherMood;
}

export const WEATHER_CATALOG: Record<ActiveWeatherKind, Omit<ResolvedWeather, "reason">> = {
  golden_sunbreak: {
    kind: "golden_sunbreak",
    label: "Golden Sunbreak",
    poeticLine: "Honey light pours through the Great Oak boughs; butterflies drift over the clover.",
    skyTop: "#4B97D2",
    skyMid: "#A2D8EC",
    skyHorizon: "#FBE5B2",
    fogColor: "#F6E7C3",
    fogNear: 34,
    fogFar: 135,
    sunColor: "#FFE2A0",
    sunIntensity: 1.55,
    ambientColor: "#FFF2D6",
    ambientIntensity: 0.72,
    rainIntensity: 0,
    fireflyDensity: 0.55,
    auroraIntensity: 0,
    mistIntensity: 0.08,
    windStrength: 0.75,
    lanternWarmth: 0.55,
  },
  sunlit_breeze: {
    kind: "sunlit_breeze",
    label: "Sunlit Breeze",
    poeticLine: "A gentle meadow wind rolls across the terraces; every garden bed breathes easy.",
    skyTop: "#5CA3D8",
    skyMid: "#B6DFEE",
    skyHorizon: "#F8E7C2",
    fogColor: "#F1E7CE",
    fogNear: 32,
    fogFar: 128,
    sunColor: "#FFE8B8",
    sunIntensity: 1.32,
    ambientColor: "#F6F0DF",
    ambientIntensity: 0.68,
    rainIntensity: 0,
    fireflyDensity: 0.42,
    auroraIntensity: 0,
    mistIntensity: 0.12,
    windStrength: 1.0,
    lanternWarmth: 0.45,
  },
  silver_sunshower: {
    kind: "silver_sunshower",
    label: "Silver Sunshower",
    poeticLine: "Warm rain catches the sunlight, rippling the spring and nourishing deep thought.",
    skyTop: "#5C89A8",
    skyMid: "#99BDCB",
    skyHorizon: "#E5DFC8",
    fogColor: "#DCE2DB",
    fogNear: 26,
    fogFar: 108,
    sunColor: "#F7E6BC",
    sunIntensity: 0.96,
    ambientColor: "#D8E7EC",
    ambientIntensity: 0.65,
    rainIntensity: 0.85,
    fireflyDensity: 0.25,
    auroraIntensity: 0,
    mistIntensity: 0.34,
    windStrength: 1.15,
    lanternWarmth: 0.78,
  },
  amber_twilight: {
    kind: "amber_twilight",
    label: "Amber Twilight",
    poeticLine: "Peach dusk settles over the roofs; cottage windows and garden lanterns glow warm.",
    skyTop: "#364572",
    skyMid: "#9D7193",
    skyHorizon: "#F3B082",
    fogColor: "#D99F8C",
    fogNear: 28,
    fogFar: 118,
    sunColor: "#FFAD73",
    sunIntensity: 1.02,
    ambientColor: "#D8B3C4",
    ambientIntensity: 0.52,
    rainIntensity: 0,
    fireflyDensity: 1.0,
    auroraIntensity: 0.18,
    mistIntensity: 0.18,
    windStrength: 0.55,
    lanternWarmth: 1.0,
  },
  morning_mist: {
    kind: "morning_mist",
    label: "Soft Sea-Mist",
    poeticLine: "The grove rests quietly in pearl mist. One gentle step wakes the sunbeams.",
    skyTop: "#89AABF",
    skyMid: "#C8D7DB",
    skyHorizon: "#EFE7D6",
    fogColor: "#EAE4D5",
    fogNear: 18,
    fogFar: 82,
    sunColor: "#F6E7C8",
    sunIntensity: 0.88,
    ambientColor: "#E9E5DB",
    ambientIntensity: 0.72,
    rainIntensity: 0,
    fireflyDensity: 0.3,
    auroraIntensity: 0,
    mistIntensity: 0.82,
    windStrength: 0.32,
    lanternWarmth: 0.85,
  },
  starlit_aurora: {
    kind: "starlit_aurora",
    label: "Starlit Aurora",
    poeticLine: "Pastel teal ribbons shimmer over the observatory as your ideas and mastery align.",
    skyTop: "#1F2D54",
    skyMid: "#3E6B89",
    skyHorizon: "#9EC8BA",
    fogColor: "#46657D",
    fogNear: 30,
    fogFar: 126,
    sunColor: "#B7EFE3",
    sunIntensity: 0.78,
    ambientColor: "#8DB6CC",
    ambientIntensity: 0.54,
    rainIntensity: 0,
    fireflyDensity: 1.0,
    auroraIntensity: 1.0,
    mistIntensity: 0.16,
    windStrength: 0.48,
    lanternWarmth: 1.0,
  },
};

export function computeSanctuaryWeather(input: WeatherTelemetryInput): ResolvedWeather {
  if (input.override && input.override !== "auto") {
    return {
      ...WEATHER_CATALOG[input.override],
      reason: "Chosen by you from the Weather Compass.",
    };
  }

  const hour = input.localHour ?? new Date().getHours();

  if (input.recentBloom || (input.learningBuiltCount >= 3 && (hour >= 20 || hour < 5))) {
    return {
      ...WEATHER_CATALOG.starlit_aurora,
      reason: input.recentBloom
        ? "A recent milestone bloomed into the sky canopy."
        : "Built mastery nodes lit the night observatory.",
    };
  }

  if (input.daysSinceLastActivity >= 4 || (input.vitalityAura < 0.3 && input.recentVitalityCount7d === 0)) {
    return {
      ...WEATHER_CATALOG.morning_mist,
      reason: "The grove kept everything safe in restful sea-mist while you were away.",
    };
  }

  if (hour >= 18 || hour < 6) {
    return {
      ...WEATHER_CATALOG.amber_twilight,
      reason: "Evening lanterns are lit for a calm Dusk Walk.",
    };
  }

  if (input.ideasWateredToday >= 2 || (input.learningBuiltCount >= 1 && input.vitalityAura < 0.6)) {
    return {
      ...WEATHER_CATALOG.silver_sunshower,
      reason: "Deep watering and study invited a warm silver sunshower.",
    };
  }

  if (input.vitalityAura >= 0.62) {
    return {
      ...WEATHER_CATALOG.golden_sunbreak,
      reason: "Strong 7-day Body Tide opened golden sunbeams across the meadow.",
    };
  }

  return {
    ...WEATHER_CATALOG.sunlit_breeze,
    reason: "Balanced everyday rhythm across your living terraces.",
  };
}

export type GardenRealmId =
  | "meadow_hearth"
  | "sunlit_spring"
  | "starlight_terrace"
  | "wildrose_hedge"
  | "lantern_pier";

export interface GardenRealmInfo {
  id: GardenRealmId;
  name: string;
  gardeningStyle: string;
  domain: "mind" | "body" | "mastery" | "habits" | "mcp";
  description: string;
  anchorPos: [number, number, number];
  routeHref: string;
}

/** Five distinct travelable fairy-tale gardens on the Tidegrove island. */
export const GARDEN_REALMS: GardenRealmInfo[] = [
  {
    id: "meadow_hearth",
    name: "Meadow Hearth",
    gardeningStyle: "Botanical Seed & Branch Gardening",
    domain: "mind",
    description: "Every idea sprouts as its own species—solid verbatim ink, dashed AI shoots, stance-shift rings, and braided grafts.",
    anchorPos: [0, 0, 0],
    routeHref: "/",
  },
  {
    id: "sunlit_spring",
    name: "Sunlit Spring & Orchard",
    gardeningStyle: "Tidemark Equilibrium Gardening",
    domain: "body",
    description: "A cascading moss waterfall, warm stone hearth, and etched cliff Tide Marks reflecting Sleep, Move, Fuel & Restore.",
    anchorPos: [-9.2, 0, -5.6],
    routeHref: "/world",
  },
  {
    id: "starlight_terrace",
    name: "Starlight Observatory",
    gardeningStyle: "Constellation & Bonsai Gardening",
    domain: "mastery",
    description: "Elevated stone arch and floating sky-islets where Learning Atlas skills crystallize into permanent starlit constellations.",
    anchorPos: [9.4, 0, -4.4],
    routeHref: "/forecast",
  },
  {
    id: "wildrose_hedge",
    name: "Briar & Wildrose Hedge",
    gardeningStyle: "Rhythm Pruning & Thorn Alchemy",
    domain: "habits",
    description: "Good habits grow deep roots; private bad-habit thorns flower into wild roses when noticed honestly or redirected.",
    anchorPos: [-9.0, 0, 4.8],
    routeHref: "/market",
  },
  {
    id: "lantern_pier",
    name: "Lantern Pier & Gate",
    gardeningStyle: "AI Visitor Harbor (MCP)",
    domain: "mcp",
    description: "Where Claude, Codex, ChatGPT, Antigravity & Siri Shortcuts arrive as paper-lantern boats awaiting your Gate approval.",
    anchorPos: [0, 0, 11.2],
    routeHref: "/gate",
  },
];
