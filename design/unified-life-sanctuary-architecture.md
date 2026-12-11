# Unified Life Sanctuary Architecture — Idea Branch + Tidemark + Custom Aims

## 1. Architectural Judgment: Modular Realms Over Monolith Copying

Putting **Mind (Idea Branch)**, **Body (Tidemark)**, **Daily Habits/Choices**, and **Custom Life Aims** into one cohesive mobile lifestyle game should **not** mean copy-pasting Tidemark's entire Next.js codebase into Idea Branch. Copy-pasting creates two drifting copies of Tidemark's deterministic math (`@cadence/domain`), two auth stacks, and painful migrations.

Instead, compose **one Sanctuary Shell + 3D World** over **pluggable Domain Realms + MCP**:

```
┌─────────────────────────────────────────────────────────────────────────┐
│             LAYER 1 — PLAYABLE SANCTUARY & DIRECT-MODE SHELL            │
│  • 3D Wizard101 Sanctuary (/world) — Playable Character, Spells, Island │
│  • Fast Direct Mode (/, /branches, /forecast, /resurface, /studio, etc.)│
│  • Universal Growth Engine: Rank/XP, Power Pips, Sunbeams & Dewdrops    │
│  • Custom "Aim For" Goal-Quests (any user target + numeric metrics)     │
│  • Native iOS App (WKWebView + Haptics + Mic/Camera + Share Sheet)      │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ Shared Domain Contracts + All-MCP Bus
       ┌────────────────────────┼────────────────────────┐
       ▼                        ▼                        ▼
┌──────────────┐       ┌────────────────┐       ┌────────────────────┐
│  MIND REALM  │       │   BODY REALM   │       │  CUSTOM REALMS     │
│ Idea Branch  │       │ Tidemark       │       │ (Future Plug-ins)  │
│ (Built-in)   │       │ (Hybrid Split) │       │ • Learning Atlas   │
│ • Seeds/FTS5 │       │ • Lite Rituals │       │ • Finance / Craft  │
│ • Canopy DAG │       │   in-app now   │       │ • Any Custom Aim   │
│ • Pre-Mortem │       │ • Deep Clinical│       │   + Numeric Metric │
│ • Dew/Studio │       │   via Tidemark │       │ • External MCP     │
│ • 13 MCP     │       │   24-tool MCP  │       │   Connectors       │
└──────────────┘       └────────────────┘       └────────────────────┘
```

### How Tidemark Breaks Down Cleanly
Split Tidemark into **two tiers** rather than duplicating the whole app:
1. **Tier A — Sanctuary-Native Daily Rituals (Already Live Inside Idea Branch):**
   - Lightweight, 1-tap, zero-friction daily actions (**Fuel / Protein**, **Training**, **Hydration**, **Sleep**, **Sunlight Walk**) stored locally + exposed via `mcp://log_vitality_ritual` & `mcp://get_life_sanctuary`.
   - Immediately feeds the 3D Island's **Vitality Aura**, Wizard Power Pips, Life Attributes (`Vitality`, `Clarity`, `Craft`, `Calm`), and Sunbeam/Dewdrop economy.
2. **Tier B — Deep Tidemark Clinical Engine (Inherited via MCP + Shared Package):**
   - Tidemark (`https://tidemark-wheat.vercel.app`) already owns deep food search, recipe yield math, Kalman TDEE trend modeling, progressive-overload lift logs, and OAuth 2.1 **24-tool MCP**.
   - Rather than re-implementing Tidemark's Postgres schema inside Idea Branch, Idea Branch connects to Tidemark as an **MCP Realm Provider** (or later imports `@cadence/domain` as a shared package in a monorepo). Logging a meal or workout in **either** app — or telling Claude/ChatGPT/Voice Shortcut once — updates both Tidemark's clinical analytics AND your 3D Sanctuary Island!

---

## 2. The Universal Growth Engine ("Things You Aim For & Get Closer To")

Gardening works as a **universal real-life metaphor** because every human goal follows the same anti-guilt physics:

| Game Concept | Real-Life Meaning | How It Moves (Zero Friction) |
| --- | --- | --- |
| **Living Plant / Monument** | An **Idea** OR a **Custom Aim / Life Quest** (e.g., *"Bench 225 lb"*, *"Publish 6 Essays"*, *"Save $20k"*, *"Meditate 30 days"*) | Progresses visibly across 5 stages (`Seed → Sprout → Sapling → Tree → Bloom`) as real metric check-ins land |
| **Metric Readings** | Concrete numbers (`currentValue / targetValue`, unit, delta log) | 1-tap manual check-in in Direct Mode, 3D spell cast in Open World, or **MCP tool** (`log_quest_metric`) from Claude / ChatGPT / Apple Shortcuts / Tidemark |
| **Vitality Aura (Tidemark)** | Physical energy (Fuel, Training, Hydration, Sleep) | Brightens the 3D island sky, charges Power Pips, and boosts Sunbeam/Dewdrop yields — never punishes missed days |
| **Daily Crossroads** | Micro-decisions that organize your day | 1 playful character choice per day linking intention → concrete habit or reflection seed |
| **Dual-Mode Parity** | **Never trap productivity behind walking!** | Every action works in **1 tap** in Direct Mode (`/` or HUD quick pills) OR via **MCP voice/chat**, AND manifests visually in the **3D Open World (`/world`)** |

---

## 3. Inheriting Learning Atlas — The Expanding "Atlas of Who You're Becoming"

Combining **Idea Branch (Mind)** + **Tidemark (Body)** + **Learning Atlas (`https://learning-atlas-kappa.vercel.app`, Mastery)** works best as **three zoom levels over one shared Realm Protocol**:

1. **Zoom 1 — Today's Living Sanctuary (`/world`):** Your playable Wizard Apprentice tending active ideas, Tidemark Vitality rituals, and Daily Crossroads choices on your main floating island.
2. **Zoom 2 — The Expanding Sky Archipelago (Visual Expansion Over Months):** Like Wizard101's Spiral Worlds, every **Life System / Learning Atlas Domain** you cultivate (e.g., *Strength & Longevity*, *AI Systems*, *Essay Craft*, *Finance*) spawns a **connected floating sky-islet & mastery constellation** bridged to your Sanctuary. Each system tracks:
   - **Aim / Identity** (*what you're becoming*, backed by measurable `LifeQuestRecord` targets),
   - **Little Repeatable Systems** (tiny habits that feed it without guilt),
   - **Mastery Nodes** (`Explored → Practiced → Built → Mastered`, pulled from Learning Atlas via MCP or logged manually).
3. **Zoom 3 — Universal 3-Tool Realm Contract (Zero Monolith Bloat):** Instead of copy-pasting Tidemark and Learning Atlas into one giant repo, each app stays focused on its deep domain while speaking 3 simple MCP/HTTP primitives to the Sanctuary:
   - `get_realm_snapshot()` — returns current vitality/mastery score, active aims, and today's gentlest next step.
   - `record_system_pulse(realm, metric, delta, evidence)` — any workout in Tidemark, concept mastered in Learning Atlas, or seed watered in Idea Branch feeds the same anti-guilt growth engine.
   - `get_expansion_graph()` — returns typed nodes & edges so one unified visual Atlas shows everything you are building and becoming.

---

## 4. Two-Project Ecosystem & 5-Mode "Bring Your Own Agent" Connectivity

Because no single AI vendor allows every connector everywhere (for example, consumer Claude restricts raw local MCP / BYOK in some surfaces, whereas Codex CLI, Claude Code, Antigravity `agy`, ChatGPT Connectors, Apple Shortcuts, and local Ollama each prefer different transports), the ecosystem is intentionally **two decoupled layers**:

1. **Project A — The Sanctuary Core (Web + Mobile PWA + 3D World + Direct Mode):**
   - Owns the visual representation of the user (3D Sanctuary, Life Attributes, Custom Aims/Metrics, Good Habits & Bad-Habit Thorns, Daily Crossroads, Ideas, and the unified MCP/Webhook Hub).
   - Works **100% manually** in 1–2 taps with zero AI required.
2. **Project B — Connected Specialist Apps & External Agents:**
   - **Specialist Realms** (`Tidemark` at `tidemark-wheat.vercel.app`, `Learning Atlas` at `learning-atlas-kappa.vercel.app`) stay standalone apps that connect directly into the Sanctuary via scoped Bearer/OAuth tokens & webhooks—never copy-pasted into a fragile monolith.
   - **5 First-Class Agent Intake Modes (Zero Vendor Lock-In):**
     1. **Remote Streamable HTTP MCP (`/api/mcp`)** — OAuth 2.1 + scoped Bearer passes for Claude Web/Desktop, ChatGPT Connectors, Codex, Antigravity, Cursor.
     2. **Local `stdio` MCP (`npm run mcp:stdio`)** — zero-latency local agent bridge for **Codex CLI**, **Claude Code**, **Antigravity (`agy`)**, and **OpenCode**.
     3. **Universal HTTP / iOS Shortcut Webhook (`/api/v1/intake`)** — 1-tap iPhone Action Button / Siri voice logging with a write-only `capture_only` scope token.
     4. **In-App Bring-Your-Own-Agent (BYOK / OpenAI-compat / Ollama)** — plug your own key or local endpoint into the Gardener drawer; every action still routes transparently through real `mcp://` tools with inspectable traces and Garden Gate approvals.
     5. **Full Manual Parity** — every feature works natively with 1–2 clicks, no agent needed.

---

## 5. Scalability Path (Local → Single-User Cloud → Multi-User Mobile)

1. **Now (Local-First + Single-User Vercel + Free iOS Personal Team):**
   - Local SQLite/FTS5 + 13+ MCP tools + live Tidemark Vercel bridge (`https://tidemark-wheat.vercel.app`) + native iOS SwiftUI `WKWebView` apps (`Tidemark.app` & `IdeaBranch.app`).
2. **Next (Persistent Cloud Sync on Vercel + Supabase Postgres):**
   - Reuse your existing Supabase Postgres pattern from Tidemark (RLS per user, `pgvector` semantic search, OAuth 2.1 remote MCP) so Idea Branch + Tidemark share one durable cloud identity across iPhone, Mac, and external AI clients.
3. **Future (Native Swift/Expo + Apple HealthKit & Widgets):**
   - Add Apple HealthKit read bridge (steps, sleep hours, workouts auto-feed `log_vitality_ritual`), iOS Lock Screen Quick-Capture widget, and paid `$99/yr` Apple Developer Program for TestFlight + App Store distribution without 7-day re-signing.
