export interface GardenCompanionPreset {
  id: "sproutling" | "bramble" | "pip" | "barnaby";
  name: string;
  quietName: string;
  roleTitle: string;
  tagline: string;
  quietTagline: string;
  specialty: "capture" | "premortem" | "connect" | "excavate";
  accentToken: string;
  artAsset: string;
  starterQuestions: string[];
  mcpPromptTemplate: string;
}

export const GARDEN_COMPANIONS: GardenCompanionPreset[] = [
  {
    id: "sproutling",
    name: "Sproutling",
    quietName: "Capture Helper",
    roleTitle: "Seed Catcher & Splitter",
    tagline: "Drop messy half-thoughts fast — I'll keep your exact words intact!",
    quietTagline: "Preserve verbatim thoughts and split multi-idea captures cleanly.",
    specialty: "capture",
    accentToken: "var(--color-accent-leaf)",
    artAsset: "/art/sproutling-mascot.png",
    starterQuestions: [
      "What sparked this thought right now?",
      "Is there a second separate idea tucked inside this?",
      "Should this stay open to assistants or go into the private greenhouse?",
    ],
    mcpPromptTemplate:
      "Save my exact thought verbatim using capture_ideas. Keep verbatim_text faithful to my words, put any summary only in assistant_summary, and split separate ideas into siblings sharing one source.",
  },
  {
    id: "bramble",
    name: "Bramble the Crow",
    quietName: "Pre-Mortem Critic",
    roleTitle: "Storm-Cloud Spotter",
    tagline: "Caw! Let's spot the sneaky frost and storm clouds before you plant the whole orchard.",
    quietTagline: "Surface assumptions, failure modes, hard constraints, and reversible tests.",
    specialty: "premortem",
    accentToken: "var(--color-accent-berry)",
    artAsset: "/art/bramble-crow.png",
    starterQuestions: [
      "Imagine it's 6 months from now and this fizzled out — what most plausibly caused it?",
      "Which single assumption hurts most if it turns out false?",
      "What 48-hour reversible experiment could test that assumption cheaply?",
    ],
    mcpPromptTemplate:
      "Run an honest pre-mortem on this idea via inspect_idea + manage_goals_and_scenarios. Name plausible storm clouds, early warning signs, frost hard-constraints, and a small reversible experiment. Do not invent percentages.",
  },
  {
    id: "pip",
    name: "Pip the Bee",
    quietName: "Connection Scout",
    roleTitle: "Cross-Pollinator",
    tagline: "Buzz! Two totally different seeds in your garden might secretly belong together.",
    quietTagline: "Find surprising analogies, tensions, and bridges across distant themes.",
    specialty: "connect",
    accentToken: "var(--color-accent-sun)",
    artAsset: "/art/pip-bee.png",
    starterQuestions: [
      "What unexpected analogy links this to an older theme in your garden?",
      "Does another idea you wrote directly contradict this one?",
      "What hybrid appears if both ideas are true at the same time?",
    ],
    mcpPromptTemplate:
      "Search my human-authored ideas with search_and_recall, explain 2 non-obvious connections or tensions, and propose provisional branches or relates_to links via branch_and_link with clear rationales.",
  },
  {
    id: "barnaby",
    name: "Barnaby the Mole",
    quietName: "Deep Revisitor",
    roleTitle: "Dormant Bulb Excavator",
    tagline: "Dug up an old bulb from last month — still believe it, or ready for a new tree ring?",
    quietTagline: "Revisit dormant thoughts, surface unresolved questions, and track stance shifts.",
    specialty: "excavate",
    accentToken: "var(--color-accent-sky)",
    artAsset: "/art/barnaby-mole.png",
    starterQuestions: [
      "What has changed in your life or work since you first planted this?",
      "Which open question here still feels alive today?",
      "Do you still agree with your past self, or is it time for a 'Changed My Mind' ring?",
    ],
    mcpPromptTemplate:
      "Check my Daily Dew queue with manage_reviews, inspect the top dormant idea, ask me one focused question at a time, and record any stance update or new branch without overwriting my original seed.",
  },
];

export const EVALUATION_PROFILES = {
  product: {
    id: "product" as const,
    label: "Product / Venture",
    dimensions: [
      "Goal alignment",
      "Personal excitement",
      "Feasibility",
      "Potential value",
      "Reversibility",
      "Learning value",
    ],
  },
  philosophical: {
    id: "philosophical" as const,
    label: "Essay / Philosophical",
    dimensions: [
      "Explanatory power",
      "Internal coherence",
      "Resilience to counterexamples",
      "Original perspective",
      "Evidence grounding",
      "Personal resonance",
    ],
  },
  story: {
    id: "story" as const,
    label: "Story / Creative",
    dimensions: [
      "Character motivation",
      "Emotional resonance",
      "Plot consequence richness",
      "Thematic consistency",
      "World-rule plausibility",
      "Joy to write",
    ],
  },
  life_decision: {
    id: "life_decision" as const,
    label: "Life Decision",
    dimensions: [
      "Goal alignment",
      "Energy & wellbeing",
      "Opportunity cost",
      "Reversibility",
      "Downside safety",
      "Long-term regret check",
    ],
  },
};
