# 05 · All 8 Rooms & Core Features Guide

Every screen in Tidegrove shares the same live database — whether you tend a plant in 3D, draft an essay in the Conservatory, or log via MCP from Claude. Use the top navigation bar anytime to jump directly to the room that matches what you need right now.

---

## Quick Directory of All 8 Rooms

| Room | URL | What You Do Here |
| :--- | :---: | :--- |
| **1. 3D World** | `/world` | Playable Living Archipelago, Wayfarer Studio, Sea Chart, Drift Spirits, 4 Garden Spells, Vitality Shrine, Daily Crossroads, Horizon Simulator, and Field Guide (`?`) |
| **2. Meadow** | `/` | Fastest place to capture thoughts (typing, voice-to-seed, multi-thought batch split), filter by tag/species/stage, and browse your Idea Deck |
| **3. Canopy** | `/branches` | Visual Idea Branch graph — see how ideas parent, contradict, evolve, or cross-pollinate into braided hybrid grafts |
| **4. Sky Lab** | `/forecast` | Weather Lab Pre-Mortems — stress-test ventures, essays, or big decisions with Tailwinds, Storm Clouds, Frost constraints, and 48-hour micro-experiments |
| **5. Dew** | `/resurface` | Morning Dew reflection queue — gently brings back promising older seeds without red overdue guilt |
| **6. Conservatory** | `/studio` | Turn living ideas into essays, plans, or memos using quote-linked citations that stay connected to their source seeds |
| **7. Stall** | `/market` | Seed Stall — spend earned Sunbeams & Dewdrops to upgrade your Watering Can (`Tin → Brass → Moon-Copper`) and unlock garden accents |
| **8. Garden Gate** | `/gate` | AI Harbor & Security — mint scoped Visitor Passes, approve or reject sensitive AI actions, inspect the audit ledger, run 1-click Undo, and export JSON/Markdown backups |

---

## Deep Dive: Idea Branch Mechanics

Idea Branch is the beating heart of Tidegrove. Unlike flat note apps where thoughts pile up and rot, every idea is a living plant with **strict honesty about who wrote what and how your thinking changed**:

### 1. Growth Stages
Every thought starts as a **Seed** and grows across genuine multi-day attention:
- **Seed** → freshly captured raw spark
- **Sprout** → revisited with your first follow-up note or question
- **Sapling** → branched, linked, or tested with counterarguments
- **Tree** → deeply cultivated with real structure or experiments
- **Bloom** → shipped, synthesized into a Conservatory draft, or matured into lasting insight
- **Dormant Bulb** → peacefully archived underground (never deleted harshly, always recoverable)

### 2. Six Botanical Species
Tidegrove automatically gives ideas distinct visual silhouettes based on their nature:
- **Acorn Spark** — everyday insights & seeds
- **Sunburst Venture** — ambitious products, startups, or life projects
- **Moonpetal Story** — creative writing, essays, and reflections
- **Sage Inquiry** — deep questions, research, and mental models
- **Crystal Cloche** — sealed **Private Greenhouse** notes (`clientReadable: false`)
- **Wild Graft** — braided hybrid born from merging two different branches

### 3. Honest Provenance & Thinking History
- **Your Words Stay Sacred (`human`):** Your original verbatim thought is preserved cleanly — AI never silently rewrites it.
- **AI Provisional Sprouts (`ai_provisional`):** Branches proposed by Pip, Bramble, or external MCP agents appear with a clear **dashed outline** until *you* explicitly adopt or dismiss them.
- **Golden Stance-Shift Rings (`changed_mind`):** When your opinion evolves, record a stance shift — Tidegrove adds a permanent golden growth ring to the tree instead of erasing what you used to think.
- **Honest Counterarguments (`contradicts`):** Fork a steelman objection directly off any idea to keep your thinking sharp.
- **Cross-Pollination Grafting:** Link two distant ideas (for example, a cooking insight and a team-management thought) to grow a braided hybrid branch.
- **Private Greenhouse Cloche:** Tick **Private Greenhouse** on any seed to seal it behind frosted glass. External MCP agents literally cannot see it, search it, or export it — and even drafts that quote a private seed automatically inherit private protection!

---

## Deep Dive: Life Aims, Learning Atlas Paths & Daily Habits

Open **Paths & Aims** in `/world` (top-right toolbar) to manage your structured real-life growth alongside your freeform ideas:

### 1. Life Aims (Quantitative Personal Goals)
Create measurable goals across any pillar (*Mind*, *Body*, *Mastery*, *Calm*, or *Custom*) — such as *"Run 100 km this season"*, *"Publish 12 essays"*, or *"Complete 30 mobility sessions"*.
- Set your starting value, target value, unit, and default step size.
- Log progress in 1 click (or via MCP `manage_life_quests`) and watch the Aim grow from `Seed → Bloom` while updating your Horizon baseline.

### 2. Learning Atlas Paths (Evidence-Backed Mastery)
Group topics into structured domains (for example, *Systems Architecture*, *Watercolor & Color Theory*, *Spanish Conversation*) and track genuine capability:
- **Explored** → read, watched, or took first notes
- **Practiced** → worked through drills or exercises
- **Built** → *requires real build evidence (`>= 6` chars describing what you shipped or created)*
- **Mastered** → *requires real evidence of teaching, shipping, or sustained mastery*
- Connects seamlessly to **[Learning Atlas](https://learning-atlas-kappa.vercel.app)** (`atlasUrl`) and illuminates permanent floating sky-islets above your Starlight Observatory.

### 3. Good Habits & Bad-Habit Thorns
- **Positive Habits (`tend`):** Log once per calendar day to deepen permanent roots and earn gentle Sunbeams & Dewdrops.
- **Bad-Habit Thorns (`thorn`):** Default to **Private (`clientReadable: false`)** so external AI tools never peek at sensitive personal struggles unless you opt in.
  - **Noticed** = honest check-in when an urge happened (`0` guilt, `0` currency farming).
  - **Composted** = you successfully redirected the urge into your chosen replacement habit (blooms a wildrose, counts toward your **Wildrose Crown** real-life unlock!).

---

## Deep Dive: Daily Crossroads & Horizon Trajectory Simulator

### Daily Crossroads (`/world` → `Crossroads`)
Once a day, choose a gentle focus posture (*Deep Focus*, *Bold Branch*, or *Quiet Restore*) with an optional 1-line note. It rewards a calm intention pulse and can optionally plant a fresh Daily Seed on Hearth Isle.

### Horizon Trajectory Simulator (`/world` → `Horizon`)
Ever wondered *"Where will I actually be in 30, 90, or 180 days if I keep this rhythm — or change just one habit?"*
- Tune five honest levers: weekly movement sessions, sleep rhythm, idea waterings, Learning Atlas sessions, and thorn redirects.
- Tidegrove computes a **100% deterministic projection** showing your likely **Living Weather**, **Orchard Blooms**, **Constellations Built**, **Habit Root Tier**, and your **Single Biggest Lever** — always paired with transparent, humble caveats (never fake fortune-telling).

---

**Next Guide →** [06 · Connecting Your AI Agents (MCP), Daily Surfacing & Privacy](06-ai-agents-mcp-and-privacy.md)
