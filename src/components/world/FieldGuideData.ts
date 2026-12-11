/**
 * Structured content for Tidegrove's interactive visual player tutorial and Field Guide.
 * Pure data — zero React or Three.js dependencies.
 */

export type GuideTabId = "tour" | "controls" | "world" | "unlocks";

export interface TutorialTourStep {
  id: string;
  stepNumber: number;
  eyebrow: string;
  title: string;
  summary: string;
  visualKind: "pillars" | "controls" | "wayfarer" | "archipelago" | "spells" | "mcp";
  artSrc?: string;
  artAlt?: string;
  highlights: Array<{ label: string; detail: string }>;
  tryAction?: {
    id: "wave" | "character" | "archipelago" | "quests" | "sow" | "gate";
    label: string;
  };
}

export const TUTORIAL_TOUR_STEPS: TutorialTourStep[] = [
  {
    id: "welcome",
    stepNumber: 1,
    eyebrow: "Welcome to Tidegrove",
    title: "A living mirror of your real life",
    summary:
      "Tidegrove turns your ideas, body rhythm, learning paths, and daily habits into one peaceful floating sanctuary — with zero guilt streaks or overdue red badges.",
    visualKind: "pillars",
    artSrc: "/art/guide-pillars.webp",
    artAlt: "Botanical cutaway showing glowing idea acorns, a turquoise vitality waterfall, starlight learning constellations, and a wildrose conservatory nourishing the Great Oak",
    highlights: [
      { label: "Mind (Idea Branch)", detail: "Drop fleeting thoughts as seeds; water, branch, and graft them into blooms." },
      { label: "Body (Tidemark)", detail: "Sleep, movement, fuel, and hydration lift your 7-day Body Tide and brighten the sky." },
      { label: "Mastery & Calm", detail: "Built Learning Atlas skills light observatory stars; honest habit care turns urges into wildroses." },
    ],
  },
  {
    id: "controls",
    stepNumber: 2,
    eyebrow: "Moving & Looking Around",
    title: "Explore freely — or skip walking anytime",
    summary:
      "Walk your Wayfarer across the island by keyboard, mouse, trackpad, or touch. Prefer zero walking? Switch to Fast Direct Mode anytime inside Paths & Aims.",
    visualKind: "controls",
    highlights: [
      { label: "Walk & Hop", detail: "Use WASD / Arrow keys, click any patch of ground to stroll there, hold Shift to breeze-sprint, or press Space to hop." },
      { label: "Camera & Zoom", detail: "Drag to orbit smoothly around the island, scroll or pinch to zoom, and press R to recenter behind your Wayfarer." },
      { label: "Quick Interact", detail: "Press E near any plant, realm, or Drift Spirit — or press V anytime to make your Wayfarer wave!" },
    ],
    tryAction: { id: "wave", label: "Try Live Wave (V)" },
  },
  {
    id: "wayfarer",
    stepNumber: 3,
    eyebrow: "Your Wayfarer & Unlocks",
    title: "Customize your look, earn prestige through life",
    summary:
      "Style your Wayfarer's hairstyle, cloak, headgear, tool, and companion live in 3D. Prestige gear and flight wings can never be cheesed — they unlock strictly from verified real-life milestones.",
    visualKind: "wayfarer",
    highlights: [
      { label: "Live 3D Portrait", detail: "Opening Wayfarer Studio glides the camera close so you can spin your character 360° and test 4 animations live." },
      { label: "Real-Life Unlock Law", detail: "Sunbreak Mantle, Starlight Circlet, Wildrose Crown, Canopy Astrolabe, and Cloud-Glider Wings unlock only from real multi-day actions." },
      { label: "AI Familiars", detail: "Choose Sproutling, Pip, Bramble, or Barnaby to float beside you as your specialist companion." },
    ],
    tryAction: { id: "character", label: "Open Wayfarer Studio" },
  },
  {
    id: "archipelago",
    stepNumber: 4,
    eyebrow: "Archipelago & Drift Spirits",
    title: "Sail across islands and calm gentle spirits",
    summary:
      "Your home Hearth Isle floats in a living ocean ringed by specialized islands. Whenever real-life friction builds up, gentle Drift Spirits appear — and dissolve into golden petals once you take real action.",
    visualKind: "archipelago",
    artSrc: "/art/guide-archipelago-map.webp",
    artAlt: "Storybook cartographer sea chart showing Hearth Isle, Tidemark Cove, Atlas Sky-Spire, and Wildrose Hollow linked by a wooden Sky-Skiff",
    highlights: [
      { label: "Sail or Glide", detail: "Board the Wooden Sky-Skiff at Lantern Pier (or open Islands) to sail to Tidemark Cove, Atlas Sky-Spire, Wildrose Hollow, or your own Venture Islands." },
      { label: "Living Weather", detail: "Sky light shifts from Golden Sunbreak to Silver Sunshower, Amber Twilight, Soft Sea-Mist, and Starlit Aurora based on your real week." },
      { label: "Non-Violent Encounters", detail: "Calm Fog Wisps, Static Shades, Briar Imps, and Doubt Owls with real-life rituals — never mindless combat clicks." },
    ],
    tryAction: { id: "archipelago", label: "Open Sea Chart" },
  },
  {
    id: "spells",
    stepNumber: 5,
    eyebrow: "The Four Spells & Rooms",
    title: "Cast garden spells or open calm 2D studios",
    summary:
      "Press 1–4 (or tap the bottom spell deck) to tend ideas with instant visual magic and live MCP AI traces. Whenever you want focused reading or writing, all 7 companion rooms stay one click away in the top bar.",
    visualKind: "spells",
    highlights: [
      { label: "1 Water & 2 Plant", detail: "Water a seed to wake dormant bulbs and grow it toward Bloom, or drop a fresh thought straight into the soil." },
      { label: "3 Branch & 4 Storm", detail: "Ask Pip to grow a counter-branch or Bramble to run an honest weather pre-mortem — marked as provisional AI sprouts until you adopt them." },
      { label: "Private Greenhouse", detail: "Lock sensitive thoughts or bad-habit thorns inside glass cloches — external AI agents can never read them." },
    ],
    tryAction: { id: "sow", label: "Plant Your First Seed" },
  },
  {
    id: "mcp",
    stepNumber: 6,
    eyebrow: "Connect Your Own AI (MCP)",
    title: "Stay on track from Claude, Codex, or phone — even without opening the game",
    summary:
      "Tidegrove runs on an open 18-tool MCP spine. Mint a scoped Visitor Pass at the Garden Gate so your everyday AI assistant can surface your day, log workouts, capture thoughts, and check in gently.",
    visualKind: "mcp",
    highlights: [
      { label: "One-Call Daily Briefing", detail: "External agents call get_daily_surfacing to see your weather, due Morning Dew seeds, active Drift Spirits, and next Learning step." },
      { label: "Scoped Safety & 1-Click Undo", detail: "External agents can never silently delete notes or read Private Greenhouse items — sensitive actions wait at the Gate for your approval." },
      { label: "Replay Anytime", detail: "Press ? or tap Guide in the top-right HUD whenever you want to revisit controls, unlocks, or this tour." },
    ],
    tryAction: { id: "gate", label: "Open Garden Gate (MCP)" },
  },
];

export const KEYBOARD_CONTROLS: Array<{ keys: string[]; action: string }> = [
  { keys: ["W", "A", "S", "D"], action: "Walk across the island (Arrow keys also work)" },
  { keys: ["Shift"], action: "Hold while moving to breeze-sprint with cloak flare" },
  { keys: ["Space"], action: "Hop joyfully across cobblestones and footbridges" },
  { keys: ["E"], action: "Inspect the nearest plant, realm station, or Drift Spirit" },
  { keys: ["1", "2", "3", "4"], action: "Cast Water, Plant, Arcane Branch, or Storm Sight" },
  { keys: ["V"], action: "Play friendly Wave emote" },
  { keys: ["R"], action: "Recenter camera smoothly behind your Wayfarer" },
  { keys: ["?"], action: "Open or close this Visual Field Guide" },
];

export const POINTER_CONTROLS: Array<{ gesture: string; action: string }> = [
  { gesture: "Click ground", action: "Tap anywhere on the meadow to walk there automatically" },
  { gesture: "Drag canvas", action: "Orbit camera smoothly (auto-follow pauses for 4.5s)" },
  { gesture: "Scroll / Pinch", action: "Zoom smoothly in or out (normalized for Mac trackpads)" },
  { gesture: "Touch Pad (Mobile)", action: "Subtle thumb pad appears only on touch phones & tablets" },
];

export const ROOM_DIRECTORY: Array<{ name: string; href: string; summary: string }> = [
  { name: "3D World", href: "/world", summary: "Living Archipelago, Wayfarer Studio, Sky-Skiff voyages & Drift Spirits." },
  { name: "Meadow", href: "/", summary: "Fast 2D visual meadow, quick Seed Pouch capture, voice notes & filters." },
  { name: "Canopy", href: "/branches", summary: "Interactive Idea Branch lineage graph, stance shifts & cross-pollination grafts." },
  { name: "Sky Lab", href: "/forecast", summary: "Honest weather pre-mortems (tailwinds, storms, frost constraints) & comparisons." },
  { name: "Morning Dew", href: "/resurface", summary: "Capped anti-guilt daily revisit queue (1–5 seeds) & daily cross-pollination pair." },
  { name: "Conservatory", href: "/studio", summary: "Calm long-form essay & outline drafting grounded directly in your Idea Seeds." },
  { name: "Seed Stall", href: "/market", summary: "Spend earned Sunbeams & Dewdrops on lanterns, butterflies & portable seed packets." },
  { name: "Garden Gate", href: "/gate", summary: "Scoped MCP Visitor Passes, approval queue, 1-click Safe Undo & full JSON export." },
];

export const DRIFT_SPIRIT_GUIDE: Array<{ name: string; realm: string; appearsWhen: string; calmedBy: string }> = [
  {
    name: "Fog Wisp",
    realm: "Meadow Hearth",
    appearsWhen: "An active Idea Seed has sat untouched for days.",
    calmedBy: "Water it with a fresh note, question, or branch.",
  },
  {
    name: "Static Shade",
    realm: "Sunlit Spring & Tidemark Cove",
    appearsWhen: "Your 7-day Body Tide dips below 60%.",
    calmedBy: "Log one real Tidemark ritual (sleep, movement, hydration, or fuel).",
  },
  {
    name: "Briar Imp",
    realm: "Wildrose Hollow & Hedge",
    appearsWhen: "You are actively working through a private bad-habit thorn.",
    calmedBy: "Redirect the urge honestly into your calm replacement habit.",
  },
  {
    name: "Doubt Owl",
    realm: "Starlight Observatory & Atlas Spire",
    appearsWhen: "A Learning Atlas skill is still at explored or practiced.",
    calmedBy: "Ship a real artifact and record your build evidence.",
  },
];
