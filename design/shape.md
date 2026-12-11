# Idea Branch — Shape & Cardinality (`design/shape.md`)

Stage 0 contract for the Waypost UI loop.

## 1. User Jobs (Priority Order)

1. **Zero-Friction Seed Capture (Voice / Text / Multi-Thought Split / Offline Queue)**
   Drop a raw thought in under 5 seconds without mandatory folders or tags; optionally split a rambling note into multiple seeds sharing one immutable source record, or capture while offline.
2. **Tend the Garden (Browse, Filter, Search, Adopt AI Sprouts, Guard Private Greenhouse)**
   Scan active thoughts, distinguish at a glance between *your solid-ink seeds*, *dashed provisional AI sprouts*, *changed-mind tree rings*, and *frosted-glass private greenhouse thoughts*; filter by stage, authorship, theme, or search query; inspect full detail, revisions, and lineage.
3. **Branch & Connect Visually (Focused Branch Tree + Accessible Outline)**
   Explore one idea's alternative branches, counterarguments (`contradicts`), derivations (`derived_from`), and bridges (`relates_to`) in a playful organic tree canvas OR a keyboard-friendly non-graph tree outline.
4. **Stress-Test with Forecast Pre-Mortems (Weather Lab + Outcome Check-Back)**
   Explore Tailwinds, Named Storm Clouds, Frost Hard-Constraints, Reversible Micro-Experiments, honest rubric coverage (`X of Y rated`), cross-idea comparison, and "What actually happened?" check-backs.
5. **Revisit & Cross-Pollinate Without Guilt (Capped Daily Queue + Serendipity Card)**
   Review at most 1–5 resurfaced ideas/day with transparent "Why today?" explanations, schedule timezone-aware reminders, or spark a hybrid from two unrelated themes.
6. **Grow Cohesive Writing with Provenance (Writing Studio)**
   Combine pinned seeds & branches into a block-attributed draft where every paragraph clearly shows whether it is yours, quoted, AI-suggested, or co-written; inspect revisions and export clean Markdown or full JSON backup.
7. **Control External AI Clients & Undo Safely (Garden Gate & MCP Hub)**
   Mint/revoke scoped MCP tokens (`capture_only`, `read`, `cultivate`, `draft`), approve or reject queued destructive MCP requests (`delete`/`export`), test live MCP tool calls, inspect client access logs, and safely undo changesets.

## 2. Navigation Model

One owned top-level app shell (`src/components/shell/GardenShell.tsx` rendered inside `src/app/layout.tsx`) providing:
- **Primary Navigation (5 clear destinations, ≤5 top-level tabs on desktop + compact bottom/drawer nav on mobile):**
  1. `/` — **Garden** (Nominated Hard Screen: Inbox/Seeds, Active Garden, Quick Capture Bar, Detail & Branch Drawer, Greenhouse Private Filter)
  2. `/branches` — **Branch Tree** (Focused neighborhood React Flow graph + Accessible Outline toggle + Timeline / Stance Rings)
  3. `/forecast` — **Weather Lab** (Pre-Mortem Weather Forecasts, Frost Constraints, Goals & Honest Coverage Comparison, Outcome Check-Backs)
  4. `/resurface` — **Daily Dew** (Capped Anti-Guilt Review Queue, Explicit Reminders, Cross-Pollination Serendipity Mixer)
  5. `/studio` — **Writing Studio** (Block-Provenance Editor, Pinned Source Seeds, Tone/Form Controls, Markdown & JSON Export/Restore)
- **Utility Controls in Shell Header (compact, never crowded):**
  - `+ Plant Seed` quick-capture trigger (opens zero-friction Voice + Multi-Seed Capture modal/drawer from anywhere)
  - `Garden Gate` link (`/gate` — MCP Clients, Scoped Tokens, Pending Approvals badge, Live MCP Playground, Undo Journal)
  - `Quiet Mode` toggle (calms mascot chatter & extra playful animations for reflective/sensitive writing)
  - `Fixture Switcher` (dev/demo switcher in `/gate` and query param `?fixture=empty|first-run|typical|dense|hostile` for deterministic Stage 1/5 testing)

## 3. Entity Cardinality Table (Typical vs. N-Scale Worst Case)

| Entity | Empty | First-Run | Typical | Dense (N-Scale) | Hostile Edge Cases |
|---|---:|---:|---:|---:|---|
| `ideas` (seeds + branches) | 0 | 3 | 18 | 120 | 220-char unbroken title, RTL + emoji + `<script>` injection payload, empty summary |
| `idea_edges` | 0 | 2 | 24 | 180 | Multi-parent DAG cycles prevented, 200-char edge rationale |
| `provisional AI sprouts` | 0 | 1 | 4 | 25 | Relayed by external client, awaits user adopt/dismiss |
| `private greenhouse seeds` | 0 | 0 | 2 | 12 | `clientReadable=false`, `embeddable=false`, `resurfaceable=false` |
| `scenario_runs` (weather) | 0 | 1 | 4 | 20 | 0 of 6 dimensions rated (`Unscored`), 3 frost hard-constraints |
| `reviews` (daily dew) | 0 | 1 | 3 (capped) | 3 shown (of 45 eligible) | Quiet hours active, overdue items silently returned to soil |
| `drafts` & `draft_blocks` | 0 | 0 | 2 drafts (8 blocks) | 12 drafts (30 blocks/draft) | Unsupported AI claim flag, deleted source seed reference |
| `client_connections` | 0 | 1 | 3 | 10 | Revoked client, expired token, capture-only client |
| `pending_approvals` | 0 | 0 | 1 | 8 | Prompt-injected delete request from external assistant |
| `operations` (undo log) | 0 | 3 | 22 | 150 | Conflicting undo blocked because human edited after AI |

## 4. Nominated Hard Screen & Directed Garden UX Contract

**`/` — The Garden Sanctuary** is the nominated hard screen (densest, highest-frequency screen; NOT a cluttered SaaS dashboard).

### Anti-Clutter Directed UX Rules (Hard Requirements)
- **Actual Living Illustrated Garden First:** Open directly into an animated, bespoke-illustrated sunlit botanical clearing (`public/art/garden-meadow-hero.png`) with floating fireflies, drifting clouds, interactive clickable plant plots, and an airy floating Seed Drop pill (advanced toggles like Multi-Seed Split & Private Greenhouse appear only on focus/click).
- **Whisper-Quiet Single-Row Chrome:** Header holds only brand mark, 5 destinations (`Garden`, `Branches`, `Weather`, `Dew`, `Studio`), compact `Gate` pill, and `+ Plant`. NO stat strips, NO permanent Daily Dew banners above the garden, and NO permanent right-hand inspector wall crushing cards.
- **Max 3–4 Elements Per Plant Card:** Each card shows its bespoke illustrated plant portrait (`stage-seed`..`bloom`/`bulb`/`greenhouse-glass`), meaningful provenance border (Solid ink = Yours, Dashed sky = Provisional AI Sprout, Frosted glass = Private Greenhouse), crisp title + 2-line excerpt, and a single whisper footer.
- **Progressive Disclosure Drawer:** Selecting any plant opens a serene slide-over Botanist's Journal Drawer with full verbatim quote, Tree Rings, quick branching, privacy switches, and cross-workspace links.
- **Connected Storytelling Motion:** Gently swaying plants, planting sprout bursts, watering-adoption ripples, flowing vine edges, drifting weather clouds, and golden pollen paths — all calmed by Quiet Mode and `prefers-reduced-motion`.
- **Resilience:** Zero horizontal overflow or contrast defects across `1440×900` desktop and `390×844` mobile on both `dense` (112 items) and `hostile` (117-char unbroken title, RTL, deep URL) fixtures.
