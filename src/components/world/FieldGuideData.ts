/**
 * Structured content for Asterweave's interactive visual player tutorial and Field Guide.
 * Pure data — zero React or Three.js dependencies.
 */

export type GuideTabId = "tour" | "controls" | "world" | "unlocks";

export interface TutorialTourStep {
  id: string;
  stepNumber: number;
  eyebrow: string;
  title: string;
  summary: string;
  visualKind: "pier" | "controls" | "wayfarer" | "archipelago" | "spells" | "mcp";
  artSrc?: string;
  artAlt?: string;
  highlights: Array<{ label: string; detail: string }>;
  tryAction?: {
    id: "wave" | "character" | "archipelago" | "quests" | "sow" | "gate" | "starfall";
    label: string;
  };
}

export const TUTORIAL_TOUR_STEPS: TutorialTourStep[] = [
  {
    id: "welcome",
    stepNumber: 1,
    eyebrow: "Lantern Pier",
    title: "Who rang the bell?",
    summary: "Every evening Barnaby rings once for each boat that comes home. Last night, after he put the rope away, someone rang back.",
    visualKind: "pier",
    artSrc: "/art/starfall/pier.webp",
    artAlt: "A single lantern beside the ferry bell, facing the far shore across a moonlit lake",
    highlights: [
      { label: "Count the lights", detail: "Try Learn first, then help Barnaby find the dark lanterns. Choose a spell or practise without combat. Both routes open the next chapter." },
      { label: "Keep a seat by the window", detail: "The Bellkeeper remembers your first count. Break three seals to learn who the empty seat belongs to." },
      { label: "Come back to the tree", detail: "A win opens a leaf. Return when the tree asks and solve from memory to grow a flower. Take both pier lessons into the Ferry Works to grow your first pear." },
    ],
    tryAction: { id: "starfall", label: "Begin adventure" },
  },
  {
    id: "controls",
    stepNumber: 2,
    eyebrow: "Finding your way",
    title: "From the pier to the cottage",
    summary: "Tap the meadow to walk, or use the arrow keys. Press E or tap the nearby prompt to meet someone or inspect a plant.",
    visualKind: "controls",
    highlights: [
      { label: "Map · M", detail: "Pick a destination to walk there. Steer to change course. Drag to look around, pinch or scroll to zoom, and press R to recenter." },
      { label: "Journal · J", detail: "Play holds your adventures. Island holds the Field guide and Paths & Aims. Choose Fast Direct Mode there to visit places without walking." },
      { label: "Back to the story", detail: "Tap the golden key for your next task. In Adventure, the crest opens a menu. Back to world keeps your place, though a timer keeps running." },
    ],
    tryAction: { id: "wave", label: "Try a wave" },
  },
  {
    id: "wayfarer",
    stepNumber: 3,
    eyebrow: "Wayfarer Studio",
    title: "Who travels with you?",
    summary: "Why did you come to the lake? Choose your origin in Wayfarer. Barnaby will remember it when he tells you his own story.",
    visualKind: "wayfarer",
    highlights: [
      { label: "Choose a companion", detail: "Sproutling helps with health, Pip with Ward, Bramble with Nova and Barnaby with focus. Solve together to build your bond." },
      { label: "Gear & badges", detail: "Compare relics before equipping one. Pair a bonded familiar with its favourite relic to start a trial with extra focus." },
      { label: "Play with a friend", detail: "Choose Together in the journal. Send a private code, pick a target and combine your findings. Try Peaceful to repair three stations together." },
    ],
    tryAction: { id: "character", label: "Open Wayfarer Studio" },
  },
  {
    id: "archipelago",
    stepNumber: 4,
    eyebrow: "The archipelago",
    title: "Follow a question across the lake",
    summary: "Sail from the map to visit other islands. For a journey through a subject, open Learning Atlas under Play and choose a story or make a path of your own.",
    visualKind: "archipelago",
    artSrc: "/art/guide-archipelago-map.webp",
    artAlt: "Sea chart of Tidegrove, Tidemark Cove, Atlas Sky-Spire and Wildrose Hollow",
    highlights: [
      { label: "The Remembering Tree", detail: "Select a bud to begin. A leaf leads back to its lesson. Explore connections to find out where else that idea can help." },
      { label: "Fruit for the cottage", detail: "Clear a dungeon, gather the pear from its branch and invite a guest to tea at Root Cottage. Look on the shelf after they leave." },
      { label: "A spirit on the path", detail: "A Drift Spirit points to something in your own garden that could use attention. Inspect it to see what you can do." },
    ],
    tryAction: { id: "archipelago", label: "Open sea chart" },
  },
  {
    id: "spells",
    stepNumber: 5,
    eyebrow: "Your garden",
    title: "Plant something you noticed",
    summary: "An idea can start as a single question. Open Tend on the island to plant it or select a plant you already have.",
    visualKind: "spells",
    highlights: [
      { label: "Water and Plant · 1 and 2", detail: "Water adds a note to an existing thought. Plant starts a new one. A question from your studies makes a good seed." },
      { label: "Branch and Storm · 3 and 4", detail: "Ask Pip for another angle or Bramble for a risk you may have missed. Review the suggestion before adopting it." },
      { label: "Journal → Garden", detail: "Open Meadow to write, Canopy to connect ideas or Dew to revisit one. Keep sensitive thoughts in the Private Greenhouse." },
    ],
    tryAction: { id: "sow", label: "Plant an idea" },
  },
  {
    id: "mcp",
    stepNumber: 6,
    eyebrow: "The Garden Gate",
    title: "Carry a lesson with you",
    summary: "Open Ask the Gardener in the journal. Try “Practise Lantern Pier” or “Find Atlas sound”. You can ask for a hint or repeat a question.",
    visualKind: "mcp",
    highlights: [
      { label: "Up to four questions", detail: "Say “Resume my lesson” to continue. After an Atlas set, look for your study desk in the journal. Return to Adventure to earn stars." },
      { label: "Speaking aloud", detail: "A trusted voice assistant can use a Visitor Pass with read and cultivate access. It also has access to shared garden data. Pause while driving." },
      { label: "Find this guide again", detail: "Open Journal → Island → Field guide for the tour, or press ? on the island for controls." },
    ],
    tryAction: { id: "gate", label: "Open Garden Gate" },
  },
];

export const KEYBOARD_CONTROLS: Array<{ keys: string[]; action: string }> = [
  { keys: ["J"], action: "Open the journal for Play, Island, Garden and Settings" },
  { keys: ["M"], action: "Open the map for places, voyages and the tree" },
  { keys: ["W", "A", "S", "D"], action: "W and S walk. A and D turn in Follow and sidestep in other views. The arrow keys work too." },
  { keys: ["Shift"], action: "Hold while walking to sprint" },
  { keys: ["Space"], action: "Hop" },
  { keys: ["E"], action: "Use the action in the nearby prompt" },
  { keys: ["1", "2", "3", "4"], action: "Water, Plant, Branch or Storm" },
  { keys: ["V"], action: "Wave" },
  { keys: ["C"], action: "Switch between Follow, Free and Overhead" },
  { keys: ["R"], action: "Recenter the camera" },
  { keys: ["?"], action: "Open or close the Field guide" },
];

export const POINTER_CONTROLS: Array<{ gesture: string; action: string }> = [
  { gesture: "Tap the meadow", action: "Walk there automatically. Use the thumb pad on a touch screen to steer." },
  { gesture: "Drag, scroll or pinch", action: "Drag to orbit. Scroll or pinch to change the distance." },
  { gesture: "Tap a leaf or flower", action: "Open the matching lesson on the Remembering Tree." },
  { gesture: "Tap a pear", action: "On the island, find its branch. On the illustrated tree, tap the fruit to gather it." },
  { gesture: "Tap the cottage door", action: "Open the basket and invite a guest to tea." },
];

export const ROOM_DIRECTORY: Array<{ name: string; href: string; summary: string }> = [
  { name: "3D World", href: "/world", summary: "Living Archipelago, Wayfarer Studio, Sky-Skiff voyages & Drift Spirits." },
  { name: "Meadow", href: "/", summary: "Fast 2D visual meadow, quick Seed Pouch capture, voice notes & filters." },
  { name: "Canopy", href: "/branches", summary: "Interactive Idea Branch lineage graph, stance shifts & cross-pollination grafts." },
  { name: "Sky Lab", href: "/forecast", summary: "Honest weather pre-mortems (tailwinds, storms, frost constraints) & comparisons." },
  { name: "Dew", href: "/resurface", summary: "Capped anti-guilt daily revisit queue (1–5 seeds) & daily cross-pollination pair." },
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
