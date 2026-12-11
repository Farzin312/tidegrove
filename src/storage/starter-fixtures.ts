import type { DbClient } from "./db";
import { LOCAL_OWNER_USER_ID } from "./schema";

function isoDaysAgo(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

/**
 * Per-user fixture primary key. The local owner keeps the historical ids (`idea_curiosity`, ...)
 * so existing tests and docs stay valid; every other account gets `${userId.slice(-8)}_<id>` so
 * many accounts can each seed a starter Sanctuary into one shared Postgres database.
 */
export function fixtureId(userId: string, baseId: string): string {
  if (userId === LOCAL_OWNER_USER_ID) return baseId;
  return `${userId}_${baseId}`;
}

const DEFAULT_MARKET_ITEMS: Array<{
  id: string;
  kind: string;
  title: string;
  subtitle: string;
  description: string;
  species: string;
  currency: "sunbeams" | "dewdrops";
  price: number;
  sellerLabel: string;
  payloadSeedText: string | null;
  payloadTags: string[];
}> = [
  {
    id: "mkt_upgrade_brass_can",
    kind: "upgrade",
    title: "Heirloom Brass Watering Can",
    subtitle: "+5 bonus Dewdrops per watering & golden dew shower",
    description:
      "Upgrades your meadow watering can to warm heirloom brass so every watering ritual awards extra Dewdrops.",
    species: "venture_sunflower",
    currency: "dewdrops",
    price: 45,
    sellerLabel: "Conservatory Toolsmith",
    payloadSeedText: null,
    payloadTags: [],
  },
  {
    id: "mkt_upgrade_lanterns",
    kind: "upgrade",
    title: "Hanging Meadow Lanterns",
    subtitle: "Adds warm swaying brass lanterns to your living meadow",
    description:
      "Drape golden storybook lanterns across your living garden clearing for evening thinking sessions.",
    species: "spark_acorn",
    currency: "sunbeams",
    price: 40,
    sellerLabel: "Conservatory Toolsmith",
    payloadSeedText: null,
    payloadTags: [],
  },
  {
    id: "mkt_upgrade_butterflies",
    kind: "upgrade",
    title: "Meadow Butterfly Chorus",
    subtitle: "Welcomes animated fluttering butterflies across the clearing",
    description: "Attracts gentle animated butterflies that drift between blooming trees in your living meadow.",
    species: "story_moonpetal",
    currency: "sunbeams",
    price: 55,
    sellerLabel: "Conservatory Toolsmith",
    payloadSeedText: null,
    payloadTags: [],
  },
  {
    id: "mkt_pack_philosophy",
    kind: "seed_pack",
    title: "Pocket Philosophy Mystery Packet",
    subtitle: "Plants a provocative Sage Inquiry seed straight into your soil",
    description:
      "A curated inquiry about 'productive friction' ready to branch, argue with Bramble, and harvest into an essay.",
    species: "philosophy_sage",
    currency: "sunbeams",
    price: 20,
    sellerLabel: "Alder's Botanical Almanac",
    payloadSeedText:
      "What if the best creative tools feel slightly like musical instruments — easy to make a sound on day one, yet rewarding decades of subtle craft?",
    payloadTags: ["craft", "tools", "philosophy"],
  },
  {
    id: "mkt_pack_story",
    kind: "seed_pack",
    title: "Midnight Lantern Story Packet",
    subtitle: "Plants a Moonpetal Story seed ripe for cross-pollination",
    description: "A whimsical fiction spark about an archivist who collects sounds that disappeared from cities.",
    species: "story_moonpetal",
    currency: "dewdrops",
    price: 20,
    sellerLabel: "Moonpetal Press",
    payloadSeedText:
      "In a coastal town where every clock runs five minutes slow, an elderly clockmaker repairs lost afternoons inside tiny glass terrariums.",
    payloadTags: ["fiction", "time", "storytelling"],
  },
  {
    id: "mkt_comm_local_first",
    kind: "community_idea",
    title: "Blueprint: Local-First AI Tools With Glass Backs",
    subtitle: "Harvested venture seed from @maya_botanist · includes pre-mortem cues",
    description:
      "Adopts a shared community venture seed into your garden (tagged clearly as community_stall provenance so it never blurs with your own words).",
    species: "venture_sunflower",
    currency: "sunbeams",
    price: 30,
    sellerLabel: "@maya_botanist (Idea Bazaar)",
    payloadSeedText:
      "Build indie AI apps where SQLite stays on the user's machine, every AI mutation is reversible, and an open MCP port lets any future model tend the same workspace.",
    payloadTags: ["local-first", "mcp", "product"],
  },
];

export async function seedDefaultMarketItems(db: DbClient, userId: string): Promise<void> {
  const ts = isoDaysAgo(5);
  for (const m of DEFAULT_MARKET_ITEMS) {
    await db.execute(
      `INSERT INTO market_items (
        id, user_id, kind, title, subtitle, description, species, currency, price,
        seller_label, source_idea_id, owned, payload_seed_text, payload_tags_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 0, ?, ?, ?)
      ON CONFLICT (id) DO NOTHING`,
      [
        fixtureId(userId, m.id),
        userId,
        m.kind,
        m.title,
        m.subtitle,
        m.description,
        m.species,
        m.currency,
        m.price,
        m.sellerLabel,
        m.payloadSeedText,
        JSON.stringify(m.payloadTags),
        ts,
      ],
    );
  }
}

// ---------------------------------------------------------------------------
// Starter Life Aims, Learning constellations and Habit/Thorn systems
// (lazily planted by the quest domain the first time a user opens each realm)
// ---------------------------------------------------------------------------

export const STARTER_QUESTS = [
  {
    id: "quest_tidemark_workouts",
    title: "Monthly Strength & Zone-2 Sessions (Tidemark)",
    pillar: "body",
    unit: "sessions",
    startValue: 0,
    currentValue: 6,
    targetValue: 16,
    stepSize: 1,
  },
  {
    id: "quest_essays_shipped",
    title: "Publish Voice-Authentic Essays",
    pillar: "craft",
    unit: "essays",
    startValue: 0,
    currentValue: 2,
    targetValue: 6,
    stepSize: 1,
  },
  {
    id: "quest_sleep_rhythm",
    title: "Restorative 7.5h Sleep Nights",
    pillar: "calm",
    unit: "nights",
    startValue: 0,
    currentValue: 11,
    targetValue: 30,
    stepSize: 1,
  },
] as const;

export async function seedStarterQuests(db: DbClient, userId: string): Promise<void> {
  const ts = new Date().toISOString();
  for (const q of STARTER_QUESTS) {
    await db.execute(
      `INSERT INTO life_quests
       (id, user_id, title, pillar, unit, start_value, current_value, target_value, step_size, history_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO NOTHING`,
      [
        fixtureId(userId, q.id),
        userId,
        q.title,
        q.pillar,
        q.unit,
        q.startValue,
        q.currentValue,
        q.targetValue,
        q.stepSize,
        JSON.stringify([{ at: ts, value: q.currentValue, delta: q.currentValue, note: "Starting baseline", source: "manual" }]),
        ts,
        ts,
      ],
    );
  }
}

const STARTER_LEARNING = [
  {
    id: "learn_mcp_arch",
    domain: "AI Systems",
    topic: "Model-Agnostic MCP Architecture",
    level: "built",
    evidence: "Built 14-tool Streamable HTTP + stdio MCP server",
    url: "https://learning-atlas-kappa.vercel.app",
  },
  {
    id: "learn_threejs_craft",
    domain: "Creative 3D",
    topic: "Stylized Three.js Shaders & Touch Camera",
    level: "practiced",
    evidence: "Floating Sanctuary island & Wizard101 spell VFX",
    url: "https://learning-atlas-kappa.vercel.app",
  },
  {
    id: "learn_strength_science",
    domain: "Health & Tidemark",
    topic: "Progressive Overload & Protein Synthesis",
    level: "practiced",
    evidence: "Synced with Tidemark training trends",
    url: "https://tidemark-wheat.vercel.app",
  },
] as const;

const STARTER_HABITS = [
  { id: "hab_sunlight", title: "Morning Sunlight & Water (before screens)", polarity: "tend", pillar: "body", replacement: "", readable: 1, tended: 5, noticed: 0, composted: 0 },
  { id: "hab_deep_study", title: "25-Min Deep Learning Atlas Block", polarity: "tend", pillar: "mind", replacement: "", readable: 1, tended: 4, noticed: 0, composted: 0 },
  {
    id: "thorn_late_scroll",
    title: "Late-Night Doomscrolling past 11:30 PM",
    polarity: "thorn",
    pillar: "calm",
    replacement: "Phone charges outside the bedroom; read 10 paper pages instead",
    readable: 0,
    tended: 0,
    noticed: 1,
    composted: 3,
  },
  {
    id: "thorn_context_switch",
    title: "Reactive Tab-Hopping During Deep Work",
    polarity: "thorn",
    pillar: "craft",
    replacement: "Jot the urge on a paper parking-lot card and finish the 25-min block",
    readable: 0,
    tended: 0,
    noticed: 2,
    composted: 2,
  },
] as const;

export async function seedStarterLearningNodes(db: DbClient, userId: string): Promise<void> {
  const ts = new Date().toISOString();
  for (const l of STARTER_LEARNING) {
    await db.execute(
      `INSERT INTO learning_nodes (id, user_id, domain, topic, level, evidence_note, atlas_url, source_realm, external_node_id, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'sanctuary', NULL, ?)
       ON CONFLICT (id) DO NOTHING`,
      [fixtureId(userId, l.id), userId, l.domain, l.topic, l.level, l.evidence, l.url, ts],
    );
  }
}

export async function seedStarterHabits(db: DbClient, userId: string): Promise<void> {
  const ts = new Date().toISOString();
  for (const h of STARTER_HABITS) {
    await db.execute(
      `INSERT INTO habit_systems (id, user_id, title, polarity, pillar, replacement_habit, client_readable, tended_count, noticed_count, composted_count, last_logged_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO NOTHING`,
      [fixtureId(userId, h.id), userId, h.title, h.polarity, h.pillar, h.replacement, h.readable, h.tended, h.noticed, h.composted, ts],
    );
  }
}
