# Master Sanctuary Blueprint — Concrete Architecture, Growth Physics, Multiplayer, UX & Delivery Plan

> Synthesized from a 4-track cross-family Architecture War-Room (`Claude Opus 5.5 XHigh` on Multiplayer & Growth Physics, `Gemini 4 Neon XHigh` on Multi-Realm Schema & 5-Mode BYOA/MCP, `Gemini 4 Neon XHigh` on In-App Companions & Tactile Game-Feel, and `Claude Opus 5.5 High` on Human UX/UI & Behavioral Psychology) plus a direct audit of the current codebase.

---

## 0. Executive Summary & The Two Product Decisions to Lock Before v1 Refactor

### What This Product Actually Is
A **local-first, MCP-native personal life sanctuary** where four distinct realms of your real life—**Body** (Tidemark), **Learning** (Learning Atlas), **Mind/Ideas** (Idea Branch), and **Habits & Life Aims**—converge into **one living 3D island** and **one fast 2D companion app**.

- **Direct Mode (2D) is for speed (5–15 seconds).** You never walk in 3D just to log a workout, drop a thought, or tap a habit.
- **The 3D Island is for reflection, wonder, and continuity (3-minute Dusk Walk & 5-minute Weekly Tide Turn).** Your real-life growth transforms the island's architecture, sky islets, light, and wizard regalia without numbers or guilt.
- **Privacy is the measuring instrument, not a toggle.** Truthful self-observation collapses the moment bad habits, raw thoughts, or missed workouts risk social judgment or AI leakage.
- **Anti-Rewrite Spine:** Store only an **append-only immutable event log (`life_events`)** using neutral schema nouns (the "space-station test"). All visual progression, rollups, and correlations are pure deterministic projections (`state = project(events, now, rulesVersion)`). Rebalancing rules = recompute, never a migration nightmare.

### Better Name Candidates (Replacing "Idea Branch")
Now that the sanctuary unifies Body, Mind, Learning, Habits, and a living island, "Idea Branch" undersells the product. Five strong candidates:

1. **Tidegrove** — Naturally bridges Tidemark (Tide = living equilibrium) + Idea Branch / Habits (Grove = living island & kinship groves). Warm, grounded, unmistakable.
2. **Wayisle** — Captures the floating island, personal paths/aims, and Learning Atlas navigation. Short, cozy, magical without sounding juvenile.
3. **Hearthmere** — Evokes the Vitality Hearth, calm waters, and Studio Ghibli sanctuary warmth.
4. **Solisle** — Bright, compact, evokes sunbeams, seasons, and a floating island archipelago.
5. **Rootspire** — Balances deep habit roots + soaring learning/idea constellations + subtle Wizard101 spire energy.

### Two Open Taste Calls to Confirm Before Building v1.0
All four architects agreed unanimously on multiplayer, append-only event architecture, two-project realm boundaries, honest thorns, 5-mode BYOA/MCP, and PWA-first mobile distribution. They surfaced **two crisp UX calls** that depend on your personal preference:

| Decision | Option A — Calm-First Milestone Sanctuary *(War-Room Strong Consensus)* | Option B — Hybrid Dual-Flavor Toggle |
| :--- | :--- | :--- |
| **1. Rewards & Economy** | **Cut XP, Rank, Power Pips, Sunbeams/Dewdrops, and `/market` in v1.** Keep Wizard101 *spell animations, sky-islets, wizard robes/sigils, landmarks, and chimes/haptics*, but unlock cosmetics strictly from **real Ratchet milestones** (Rhythm Weeks, Blooms, Built nodes, Rooted habits). Export Seed Packets & Habit Blueprints for free. *(Easy to add currency later; painful to rip out.)* | Default to Calm Milestones, plus an opt-in **"RPG Flavor"** switch showing Wizard Rank/Pips as a read-only cosmetic projection (still **zero** currency payout for bad habits, publishing, or spam clicks). |
| **2. Mobile Navigation & Onboarding** | Collapse 8 routes into **3 mobile tabs (`Today · Garden · Island`)** (+ Desktop `Studio`). Branches/Weather/Studio become contextual actions on items; Gate moves to Settings → Connections. **Progressive disclosure** (Day 1 = 1 island + 1 aim + 1 drop + Sproutling; Day 7 = Tide Turn + Thorns; Month 2 = Islets + Pressed Page) + a 1-tap **"Show me everything"** toggle. | Keep the 3-tab mobile spine (`Today · Garden · Island`) with a fast command drawer for Weather/Branches/Studio/Gate, defaulting to **"Show me everything"** for your personal build and progressive disclosure for new users. |

---

## 1. Multiplayer Verdict & Zero-Leak Privacy Boundary

### 1.1 Verdict: Solo Core Forever — Thin, Late, Opt-In Kinship Layer

| Tier | Model | Real Value | Privacy / Ops / Frame Risk | Roadmap Verdict |
| :--- | :--- | :--- | :--- | :--- |
| **A. Pure Solo + File Exports** | Local-first sanctuary + PNG Postcard & JSON Blueprints/Seed Packets via AirDrop/Messages | 100% honest self-observation; zero cold start; zero moderation | None | **v1 Core (and the core forever)** |
| **B. Kinship (Async Cozy Islands)** | Invite-only **Groves of 2–6 friends**, curated frozen **Showcase Dioramas** (Animal Crossing Dream Address model), gifted templates, positive **Grove Pacts**, 6 fixed Lantern glyphs | Trusted accountability & generosity; works with 1 friend across time zones | Medium — mitigated by copy-on-publish snapshots + zero live-state sharing + block/report Day 1 | **v2 (Gated)** |
| **C. Tending Hours (Co-op Presence)** | Scheduled 25/50-min Focusmate-style focus/study circles around a shared lantern diorama (seated avatars, timer, optional 1-line intention, no voice/chat) | Proven body-doubling motivation; **leaving never harms anyone else's tree** (anti-Forest rule) | Medium — uses Supabase Realtime Presence (no game server) | **v3 (Gated)** |
| **D. Wizard101 MMO Commons** | Persistent open world, stranger chat, shared economy, leaderboards | Spectacle driven by comparison & obligation | **Fatal for v1:** locks schema early, ends local-first, invites fake logs, looks dead <1k CCU, triggers App Store Guideline 1.2 safety moderation on body/mental health chat, doubles iPhone WebGL frame cost | **NEVER on this roadmap** |

### 1.2 Hard Gates Between Social Phases
- **v1 → v2 Gate (ALL must hold):** 8 consecutive weeks with zero breaking event-schema changes; Farzin completes ≥6 of 8 weekly Tide Turns; ≥25 testers with ≥35% completing Tide Turns in weeks 4–5; ≥30% ask unprompted to share.
- **v2 → v3 Gate:** ≥40% of Grove members weekly active at week 8, AND ≥25% of Groves have ≥2 members active inside the same 2-hour window ≥2×/week.

### 1.3 Privacy Classes (Enforced by TypeScript Union + Automated Tests)
- **Class 0 — NEVER Leaves Account (No Code Path Exists):** All **Thorns** (names, counts, notices, trigger maps), **Private Greenhouse** seeds (`clientReadable=false`), raw body metrics (weight, calories, body fat, sleep hours), derived activity state (**Tide, Aura, Fog**, timestamps, "last active", counts), journal notes, pre-mortems, and MCP agent traces.
- **Class 1 — Private by Default (Explicit Per-Item Copy-on-Publish with Preview):** Seed Packets (verbatim words **unchecked by default** — structure & questions only unless ticked), Habit Blueprints (definition + if-then cue, zero history), Harvested artifacts, and **curated frozen Showcase Dioramas** (never the live island!).
- **Class 2 — Opt-In Per Grove (Off by Default):** Positive milestones only (Bloom, Built, Mastered, Rooted habit, "new personal best" without raw numbers). Absence is NEVER shown ("who missed" does not exist).
- **Hard Social Invariants:**
  1. `ShareablePayload` TypeScript union structurally excludes all Class 0 entities; automated tests fail CI if any Class 0 field appears in Postcard/Showcase serialization.
  2. **MCP agents can NEVER publish** social data; any imported friend packet read by MCP is wrapped in `UntrustedDataEnvelope` with `origin: friend:<id>` to block cross-user prompt injection.
  3. **Zero reward for disclosure** — never pay currency/XP/badges for sharing or publishing.

---

## 2. Unified Growth Physics: Ratchet, Tide & Fog

### 2.1 Nine Prototype Bugs Fixed Up Front
Auditing our current prototype caught 9 structural traps that this physics model eliminates immediately:
1. `vitality-ops.ts:168,202`: Attributes pull from a shared `LIMIT 40` across all categories → logging hydration pushes out training logs and **lowers Vitality**, and Vitality caps at 100 in 5 logs.
2. `vitality-ops.ts:209`: Daily aura resets at midnight (UTC!) → built-in morning guilt pulse and 9 PM EST day-shifting.
3. `world-types.ts:71`: Rank XP derives from `ideas.length` and `recentLogs.length` (max 15) → archiving/pruning an idea **lowers rank**, rewarding hoarding.
4. `quest-ops.ts:310`: Composting a bad habit pays more (`15 Sunbeams + 20 Dewdrops`) than tending a good habit (`15 + 10`), and `noticed` increments `tended_count`.
5. `quest-ops.ts:262`: One click advances Learning Atlas mastery to `mastered` with zero evidence.
6. `vitality-ops.ts:268` / `capture-ops.ts:231`: External MCP clients earn rewards on every write (farmable).
7. `market-ops.ts:128,185`: Listing an idea pays 30 Sunbeams and exports full `verbatimText` by default (paying for disclosure).
8. `quests.ts:69`: Regressing metrics (weight, pace) shrink a plant backward from Tree to Sapling (world-delivered guilt).
9. `quest-ops.ts:241` & `history_json.slice(-30)`: `upsertLearningNode` inserts duplicates on every sync; aim histories truncate silently at 30 entries; `habit_systems` loses timestamps needed for correlations.

### 2.2 The Universal Three-Layer Model (All 4 Domains)

```text
state = project(events[], now, rulesVersion)   // Pure & deterministic; only events are stored
Ratchet R : R(E ∪ {e}) ≥ R(E); time alone NEVER lowers R         → drives SHAPE, LANDMARKS, REGALIA
Tide    T ∈ [0.35, 1.0]: changes ONLY on logged events; recovers fast → drives LIGHT, WATER, BREEZE
Fog     F ∈ [0, 1]: rises gently on missing data; NEVER touches T → drives ATMOSPHERE / SEA MIST
```

- **Agent Provenance Rule:** Only **human-confirmed** events move the **Ratchet**. Synced telemetry (Tidemark/HealthKit) may move the **Tide**. Agent-proposed achievements land visually **dashed (`ai_provisional`)** until confirmed in 1 tap.
- **Zero Numbers in the 3D World:** Hue = Domain, Value/Saturation = Tide, Form/Material = Ratchet, Haze = Fog. Exact metrics live 1 tap deep in Direct Mode drawers.

### 2.3 Exact Per-Domain Rules

| Domain (Zone & Hue) | Ratchet (Permanent Structure) | Tide (Equilibrium / Light) | Evidence & Anti-Gaming Rules |
| :--- | :--- | :--- | :--- |
| **1. Body — Tidemark** *(Shore · Teal → Sunrise Gold)* | **Rhythm Weeks** (weeks hitting Move target) build the **Lighthouse** at `1, 4, 12, 24` weeks. Tidemark PRs (est. 1RM, longest run) etch permanent dated **Tide Marks** on the cliff. | **4 signals:** `Sleep = clamp((h-5)/(h*-5),0,1)`, `Move = min(1, Σ7d(mod + 2·vig)/150)` *(WHO guideline; rest days invisible!)*, `Fuel = protein/P*` (or manual `1.0/0.6/0.3`), `Restore = 1` (walk/mindfulness/rest day; else no event). EMA `α ≈ 0.13` (5d half-life); confidence `C` decays with 3d half-life → Fog `1-mean(C)`. **Comeback boost:** when `C < 0.35`, `α` doubles for next 3 logs ("Tide Returns" wave). Aura floor = `0.35` (dusk, never dark). | Hydration folded into Fuel (kills spam taps). Weight, body fat & calories stay in Tidemark charts—**never** rendered in 3D or mapped to shrinking plants. |
| **2. Learning — Learning Atlas** *(Sky Archipelago · Indigo & Starlight)* | **4 evidence-gated tiers (never decay):** `Explored` (1 logged source/session → mag 1) → `Practiced` (≥3 sessions across ≥2 days OR Atlas ≥70% retrieval → mag 2) → `Built` (attached artifact/repo/essay → mag 3 + islet landmark) → `Mastered` (Built + ≥30d + taught/80% delayed retrieval/2nd artifact → mag 4 + named constellation). **Islets** spawn at ≥3 Practiced+ nodes (`6–14` S, `15–39` M, `40+` L). | **Freshness Lanterns** on each islet glow gently with 14-day study minutes vs. your 8-week median. Stars themselves never dim. | **Max 7 near-orbit islets** (rest drift softly to far orbit, still lit). `>12` Explored nodes in one domain condense into a single **Nebula** (kills bookmark hoarding). |
| **3. Ideas — Idea Branch** *(Meadow Plots · Leaf Greens + Species)* | **Milestone stages (never count-farmed):** `Seed` (captured) → `Sprout` (revisited on a later calendar day OR 1 branch) → `Sapling` (≥2 branches incl. 1 `contradicts`) → `Tree` (Weather pre-mortem + micro-experiment check-back) → **`Bloom`** (shipped/drafted/decided) OR **`Seedhead`** (deliberately let go with reason — honoured!). `Changed My Mind` adds permanent tree rings. | First-party touches within 45 days keep plots above ground; at 45d untouched, plots tuck gently underground as glowing **Dormant Bulbs** (revivable with full history). | **Hard WIP Cap: 9 active plots** (extras wait in Seed Pouch). Only 1st human touch per idea per calendar day counts. AI branches stay dashed until adopted. |
| **4. Good Habits vs. Bad-Habit Thorns** *(Hedge · Earth Greens; Thorns in Private Lens Mauve)* | **Tend Habits:** Weekly target `k/7` (default 3, no streaks). **Rooted Weeks** (`≥k` hits) grow permanent roots: `0–2` Seedling, `3–8` Rooted, `9–25` Deep *(~66-day automaticity)*, `26+` Ancient. **Thorns** require a **mandatory paired Tend replacement** (`If <trigger>, then <replacement>`). | **Tend Leaves:** `L = min(1, hits_14d / 2k)`. **Thorn Hedge:** flowering % equals private redirect ratio `ρ = redirects/(notices+redirects)` (shown only when `n ≥ 5`). | **Max 5 Tend habits, max 3 Thorns.** Offered **Day 7+**, never Day 1. Three equal buttons: **Noticed the pull** / **Went with it** (zero penalty, zero payout; feeds private Thorn Map at 5/10/20 notices) / **Rode it out** (credits paired Tend habit + blooms rose!). **Only the replacement grows; the drain never pays.** |

### 2.4 How the 4 Domains Unify Without XP
1. **One Character & One Island:** Regalia = union of all 4 Ratchets (cloak dye, stitched Tide/Ring/Star/Root sigils, crafted staff ornament); Sky/Water Aura = Body Tide; Sea Mist = Fog.
2. **Confluences:** One real artifact can legitimately credit two domains (e.g., an essay that **Blooms** an idea also serves as the **Built** artifact for a Learning Atlas node) — zero artificial exchange rates.
3. **Weekly Tide Turn (≤5 min) & Monthly Pressed Page / Season Chronicle:** The single unified ritual where all 4 realms sit side-by-side. **North-star metric = Weekly Reflective Users**, not DAU.
4. **Day 1 → Day 180 Visual Density Cap:** **≤ 20 hero objects** in the default camera frame on *any* day (`9` plots, `5` habits, `3` thorns, `12` orchard trees, `7` near-orbit islets). Beyond caps, older Blooms consolidate into an ornate **Elder Tree** (one ring per Bloom/Seedhead), Explored nodes into a **Nebula**, and artifacts onto an **Archive shelf** — Day 180 looks *richer*, never *busier*.

---

## 3. Two-Project Ecosystem, Canonical Schema & Honest Correlations

### 3.1 Multi-Realm Responsibility Split (Single Authoritative Writer)
Tidemark (`tidemark-wheat.vercel.app`) and Learning Atlas (`learning-atlas-kappa.vercel.app`) stay **independent specialist Vercel deployments** — zero code copy-pasting, zero cross-schema SQL joins. Communication runs strictly over **`realm-protocol/v1`**:
1. `GET /api/realm/v1/snapshot?since=<cursor>&tz=<iana_tz>` (MCP: `get_realm_snapshot`)
2. `POST /api/v1/intake` (Inbound push to Sanctuary via HMAC-SHA256 `X-Sanctuary-Signature` or write-only `capture_only` Bearer token + mandatory `Idempotency-Key`)
3. `GET /api/realm/v1/expansion-graph?since=<cursor>` (MCP: `get_expansion_graph` → populates Zoom-2 Sky Archipelago islets)

**Zero Split-Brain & Zero Double-Counting:**
- **Authority Precedence per `(user_id, local_date, metric_key)`:** `tidemark (100) > healthkit (60) > manual/mcp (50) > sanctuary_lite (20)`. If you log a quick workout in Sanctuary Lite (`20`) and later log the full lift in Tidemark (`100`), Sanctuary marks the Lite event `superseded_by_event_id = <tidemark_evt_id>` — preserving the audit trail while counting **1** workout in rollups.
- **Read-Only Remote Projections:** Rows synced from `learning_atlas` cannot be edited locally in Sanctuary; clicking "Study" deep-links to Learning Atlas or calls its authenticated write tool. Standalone users without Tidemark/Atlas use full manual/Lite modes seamlessly.
- **Auth SSO:** Share one **Supabase Auth** project for seamless login across all 3 Vercel apps with isolated Postgres schemas (`sanctuary.*`, `tidemark.*`, `atlas.*`) — or separate projects linked via OAuth 2.1.

### 3.2 Dual-Dialect Storage Contract (SQLite Local Dev === Supabase Postgres Prod)
- Replace synchronous `DatabaseSync` coupling (`src/domain/base.ts`) and ephemeral Vercel `/tmp/idea-branch.db` with an **async `SanctuaryRepository` port** (Drizzle ORM dual-dialect `pg-core` + `sqlite-core`).
- Every table has `user_id TEXT NOT NULL` + Postgres **Row Level Security** (`auth.uid()::text = user_id`), prefixed ULIDs (`evt_...`, `aim_...`), ISO-8601 UTC timestamps + write-time IANA `local_date`, and standard `ON CONFLICT DO UPDATE`.
- **Seven Core Production Tables** (plus `user_id` added to existing `ideas`, `sources`, `idea_edges`, `scenario_runs`, `drafts`, `reviews`, `daily_choices`, `client_connections`, `pending_approvals`, `operations`):
  1. `realm_connections` (encrypted credentials & HMAC webhook secrets, opaque `sync_cursor`, health status)
  2. `life_aims` (unifies `goals` + `life_quests`, supports `manual` or `realm_bound`, `increase`/`decrease`/`maintain_band`, `hard_constraint` for Weather Frost, cap **3 active aims** + Someday shelf)
  3. `habit_systems` (`tend` vs `thorn`, mandatory `compost_replacement`, separate cached counters `total_tended_count` / `total_noticed_count` / `total_composted_count`, `client_readable = FALSE` default on thorns)
  4. `mastery_nodes` (`UNIQUE(user_id, source_realm, external_node_id)` fixing duplicate sync inserts, `domain_slug`, evidence-gated `level`)
  5. **`life_events`** (immutable canonical append-only ledger: `occurred_at`, `local_date`, `timezone`, `realm`, `event_type`, `entity_type/id`, `metric_key`, `numeric_value`, `polarity`, `source_realm`, `external_event_id`, `idempotency_key`, `authority_rank`, `superseded_by_event_id`, `actor_type`, `attested_connection_id`)
  6. `daily_life_rollups` (disposable derived per-day cache with explicit `NULL` for unlogged biometrics and `observed_domains_mask` bitmask so unlogged days NEVER skew zeros)
  7. `social_snapshots` & `social_blessings` *(Phase 2 only; strict allowlist JSON, zero Class 0 data)*

### 3.3 Deterministic Cross-Domain Correlation Engine (Zero Hallucinated Advice)
- **100% deterministic TypeScript statistics; 0% LLM pattern invention.**
- **Strict `NULL` vs `0` Hygiene:** Unlogged biometrics (`sleep_hours`, `protein_g`) stay `NULL` and are dropped from pairs; unlogged vacation days (`observed_domains_mask == 0`) are excluded cleanly and disclosed in `excludedMissingDays`.
- **10 Pre-Registered Hypothesis Pairs** (mixing `lag=0` same-day and `lag=1` overnight, preventing $N^2$ data dredging): sleep→mind clarity, sleep→study depth, sleep→thorn resilience, training→next-night sleep, training→creative output, protein→energy/thorns, evening thorn→sleep, evening thorn→morning habits, deep study→synthesis, mindfulness→thorn redirects.
- **Window Gates:**
  - **7-day (`descriptive_7d`):** Never claims statistical significance; descriptive co-occurrence counts only when both groups have `≥2` active days.
  - **30-day (`emerging_30d`):** Requires `matchedDays ≥ 14`, `min(nA, nB) ≥ 5` for threshold splits, outlier-resistant **Spearman $\rho$** + seeded 200-resample Bootstrap 90% CI or **Cliff's $\delta$** + Mann-Whitney U, **Benjamini-Hochberg FDR (`q ≤ 0.15`)**, practical effect floor (`|ρ| ≥ 0.35` or `|δ| ≥ 0.33`), observational phrasing only ("co-occurred with", NEVER "causes"), and clickable `provenanceDates[]`.
  - **90-day (`replicated_90d`):** Same direction replicated across two non-overlapping 30d windows.

---

## 4. 5-Mode Bring-Your-Own-Agent (BYOA) & Mobile Distribution

### 4.1 All 5 Access Paths (Zero Lock-In)
1. **Remote OAuth 2.1 Streamable HTTP MCP (`/api/mcp` — Claude Web/iOS/Desktop, ChatGPT Connectors):** Stateless `WebStandardStreamableHTTPServerTransport` + RFC 9728 `/.well-known/oauth-protected-resource` + RFC 8414 `/.well-known/oauth-authorization-server` + RFC 7591 `/api/oauth/register` (DCR) + PKCE S256 + RFC 8707 `resource` binding + rotating refresh tokens + scoped PATs. `admin` is NEVER OAuth-grantable; Private Greenhouse returns `404`; destructive/export actions queue at Garden Gate; prose wrapped in `UntrustedDataEnvelope`.
2. **Local `stdio` MCP (`codex`, `claude`, `agy`, `opencode`):** Single binary with **Cloud-Proxy prod default** (`SANCTUARY_REMOTE_URL` + PAT/OAuth loopback → eliminates Mac↔iPhone split-brain!) plus `SANCTUARY_STORAGE=sqlite` offline dev mode.
3. **iPhone Action Button / Siri Shortcut & Realm Webhooks (`POST /api/v1/intake`):** True write-only **`capture_only`** Bearer token (`ib_cap_...`) returning a minimal write receipt only (zero vault reads; `403` on `GET /api/ideas`) + mandatory `Idempotency-Key` + deterministic zero-friction prefix routing (`"Workout:"`, `"Thorn:"`, default verbatim `"Idea"`).
4. **In-App Client-Direct Ollama / Allowlisted BYOK Gardener:** Local Ollama runs **directly from browser → `http://127.0.0.1:11434/v1/chat/completions`** (works on Vercel with zero SSRF!) executing returned `tool_calls` against `/api/mcp` as `conn_in_app_gardener` (never `HUMAN_ACTOR`). Server-proxied BYOK strictly allowlists `api.anthropic.com`, `api.openai.com`, `generativelanguage.googleapis.com`, `openrouter.ai` with ephemeral `X-BYOK-Key` headers.
5. **100% Zero-AI Manual Direct Mode:** Full 1–2 tap parity for every action, PWA offline IndexedDB outbox with client `idempotency_key`s, and deterministic correlations/resurfacing/Weekly Mirror.

### 4.2 Mobile Distribution Verdict (Skip Capacitor!)
- **Phase 1–2 (`$0/yr`, Immediate):** **Production Vercel + Supabase Postgres + iOS Safari "Add to Home Screen" PWA + iPhone Action Button Siri Shortcut.** Zero 7-day Personal Team expiry, instant deploys on `git push`, full WebGL2 on `/world`, `<120 KB` gzipped JS on Direct Mode (Three.js strictly lazy-loaded on `/world`), offline IndexedDB outbox, iOS Web Push.
- **Skip Capacitor completely:** Everything that genuinely justifies leaving PWA on iOS (`HealthKit` background observers, `WidgetKit`, `AppIntents`, Share Extension, WatchKit) requires writing Swift/SwiftUI code anyway.
- **Phase 3 (`$99/yr` Apple Developer Account — Gated on ≥30d daily PWA retention + HealthKit need):** Ship a **thin native SwiftUI shell** (already scaffolded in `~/idea-branch-ios`) containing only 4 native modules: `WKWebView` + Core Haptics bridge, `HealthKitSyncEngine` (`HKObserverQuery` posting `authority_rank=60` events to `/api/v1/intake`), interactive `WidgetKit` Lock Screen widgets, and native `AppIntents` / Share Extension — zero duplicated domain logic!

---

## 5. Human UX/UI, Day-in-the-Life & Comeback Psychology

### 5.1 The 4-Minute Daily Time Budget
- **7:30 AM (Groggy · ≤15s · One Thumb):** Static 2D island postcard (3-day rolling sky, never WebGL) + **one** calm primary card (*"Today's one small thing"* sized to yesterday's energy: `[I'm in]` / `swap` / `not today`) + **one** verbatim echo of your own words from yesterday + thumb-zone Drop bar. Zero numbers, rings, streaks, or mascot chatter.
- **2:15 PM (Busy · ≤5s · Never 3D):** One universal Drop inbox (Action Button Shortcut, Lock Screen widget, Share sheet, in-app Drop bar, or MCP). User never picks a category before typing; unsure drops stay safely Unsorted forever. Crisp haptic tick + *"Caught."* toast (zero reward spam at 2 PM). Max 4 quick ritual chips (`Fuel / Move / Restore / Water-or-Sleep`).
- **9:30 PM (Optional Dusk Walk · 3 min · Why the 3D Island Exists):**
  1. **Arrive (10s):** Island at golden dusk; today's catches drift in as fireflies (idea→seed, workout→lantern, study→stepping stone, meal→water jar).
  2. **Place (60s, optional):** Tap to place, or skip to auto-place (*watching counts fully*).
  3. **One Question (30s, optional):** *"One thing you're glad you did?"* → becomes tomorrow's morning echo.
  4. **Clear Ending ("Goodnight"):** Lanterns dim gently and the session closes. A ritual needs an ending, or it turns into a feed. Full 2D **Dusk Card** parity for low battery / Quiet Mode.
- **After 11 Days Away (The Comeback Cliff):**
  1. **Relief first:** Zero day count, zero "you missed 11 days", zero wilted plants. Island rests in cozy **Ghibli Morning Mist / Fallow Season** (warm earth band in history, never red/empty).
  2. **Credit invisible effort:** *"You kept catching thoughts while away — 6 Shortcut/Claude drops are waiting."*
  3. **Curiosity:** One forgotten seed sprouted on its own.
  4. **First tap triggers "First Sunbeam Clears the Mist" wave (2.2s)** + 3-day gentle re-entry ramp (`smallest version` of habits) + `2×` Tide recovery boost.
- **Monthly Emotional High Point — The Pressed Page (Day 30 & Monthly):** Side-by-side automatic snapshots of **Day 1 Island vs. Day 30 Island**, revealing the sealed line you wrote to your future self on Day 1, plus 3 verbatim quotes from your month (best idea, hard-day resilience, thorn ridden out — private only) and plain counts (*"Showed up 19 of 30 days · 1 fallow season, then back"*).

---

## 6. In-App Companions & Mesmerizing Game-Feel

### 6.1 Companions Are Specialized Garden Hands, Never Chatbots
Demote freeform chat to a secondary tab. Companions surface via **Diegetic World Cues** (a subtle gesture at their post in `/world` or a single dismissible quiet line in Direct Mode) opening **1-Tap Structured Job Cards** with clickable `ev:` evidence chips, visible `mcp://` tool calls, and 1-tap Undo.

- **Hard Global Anti-Nagging Budget:** Max **2 proactive whispers/day** across all 4 companions (`0–3` user setting); **1/24h** per companion (Barnaby's Weekly Mirror is `1/7d`); dismissing mutes that trigger class for **7 days**; strict Quiet Hours (`21:00–08:00`); Private Greenhouse excluded at SQL layer before triggers run.
- **The 4 Roles:**
  1. **Sproutling (`Capture Helper`):** Multi-realm voice/paste splitter (`capture_ideas` + `log_vitality_ritual` + `log_habit_or_thorn`) verifying byte-exact `verbatim_span` matches so AI never paraphrases you.
  2. **Bramble the Crow (`Pre-Mortem Critic`):** 2-min Weather Pre-Mortems on ambitious Aims/Ventures + honest **Thorn Pattern Spotter** (only when `n ≥ 8` events & `≥ 1.5×` rate ratio, never right after a slip, never on low-energy days!).
  3. **Pip the Bee (`Connection Scout`):** Cross-pollinates distant human seeds (FTS5 BM25 + graph distance) and bridges `Built/Mastered` Learning Atlas nodes to active Ideas/Aims/Conservatory outlines — always dashed `ai_provisional` until adopted.
  4. **Barnaby the Mole (`Memory Steward & Gatekeeper`):** Guards pending MCP Garden Gate approvals, caps Daily Dew resurfacings, tracks `Changed My Mind` tree rings, and compiles the 5-card **Weekly Mirror / Tide Turn** where every sentence must carry a verified `refId` citation (validator strips uncited claims!).
- **4 Thin MCP Additions to Close Prototype Gaps:** `log_habit_or_thorn`, `manage_learning_atlas`, `resolve_daily_crossroads`, and `get_weekly_mirror` (`ideabranch://mirror/weekly`).

### 6.2 Tactile Game-Feel & 60 FPS Mobile WebGL2 Budget
- **Aesthetic Alchemy:** Wizard101 spell cadence & floating Spiral Sky-Islets × Studio Ghibli sunlit calm & wind waves × Animal Crossing chunky `easeOutBack` bounce & zero-asset Web Audio pentatonic chimes + native Core Haptics bridge (`window.webkit.messageHandlers.haptics` + `navigator.vibrate`).
- **Non-Blocking 3-Beat Choreography (`0–180ms` Anticipation → `180–900ms` Impact → `900–2200ms` Settle; player regains movement at `250ms`):** Distinct signatures for (1) Water/Tend (raincloud + squash-stretch + 75ms micro-hold on level-up), (2) Tidemark Training/Fuel/Sleep (radial grass gust wave + hearth flare), (3) Learning Atlas Mastery (constellation beam up to orbiting Sky-Islet + glass celesta), (4) Thorn Notice (calm indigo mist, zero penalty) vs. Redirect (crisp twig snap → golden-rose wildflowers + ascending major-6th chime), (5) Life Aim Bloom (Oak runes ignite + petal shower + permanent root keepsake stone), (6) Daily Crossroads (brass compass snap + cardinal light beam).
- **Hard Mobile WebGL2 Performance Caps:**
  - `DPR ≤ 1.5` mobile (`2.0` desktop); shadow map `1024×1024` mobile (`2048` desktop).
  - **Pre-allocated Spell FX Object Pool** (`max 3` concurrent spells, shared `InstancedMesh` particles — zero runtime `BufferGeometry` allocation/GC stutter!).
  - `≤ 55–120` draw calls (instanced grass `1,400` mobile / `2,600` desktop, instanced stars/wildflowers), `≤ 2` dynamic `PointLight`s (fake distant warmth via additive glow sprites), **0 post-processing passes**, `cancelAnimationFrame` immediately on `visibilitychange` or full-screen drawer open.
  - **Direct Mode Micro-Juice:** `< 120ms` optimistic commit, `130ms` CSS spring pop, inline ink-stamp sparkle, and a **`pendingWorldCelebrations[]` queue** (max 3, 24h TTL) so off-screen Direct Mode / MCP logs bloom cleanly the next time you visit `/world`.

---

## 7. Phased Roadmap, Acceptance Tests & 16 Anti-Rewrite Kill-Rules

### Phase 1 — Durable Sanctuary Core, Unified Event Spine, 5-Mode BYOA & Honest UX *(v1.0)*
- Async `SanctuaryRepository` (Drizzle SQLite dev + Supabase Postgres prod with RLS + `user_id` on every table).
- Append-only `life_events` + pure `project(events, now, rulesVersion)` Ratchet/Tide/Fog engine + WIP caps (`9` plots, `5` habits, `3` thorns, `7` islets, `12` orchard trees) + neutral schema nouns.
- Deterministic 7d/30d Correlation Engine + Weekly Tide Turn / Mirror + Monthly Pressed Page + Comeback Fallow Season flow.
- RFC 9728/8414/7591 OAuth 2.1 `/api/mcp` + Cloud-Proxy `mcp:stdio` + fixed write-only `capture_only` `/api/v1/intake` + client-direct Ollama / allowlisted BYOK Gardener + 4 new MCP tools.
- Production iOS Home Screen PWA (offline IndexedDB outbox, `<120 KB` Direct Mode JS, Action Button Siri Shortcut, export-only Postcard PNG & JSON packets, mobile WebGL2 60 FPS pool).
- **Acceptance Proof:** Cold Vercel redeploy retains 100% data; RLS test proves `0` cross-tenant rows; Vitest suite runs green on **both** SQLite and Postgres; property tests verify Ratchet monotonicity, Tide floor `0.35`, zero agent Ratchet mutation, correlation `n≥14` & `NULL` hygiene; all 5 BYOA modes verified end-to-end; 3-week diary validation including an intentional 10-day absence.

### Phase 2 — Live Specialist Realm Bridges (Tidemark + Learning Atlas) & Opt-In Kinship *(v2.0 — Gated)*
- Shared Supabase Auth SSO + `/gate` Realm Connections manager.
- Tidemark & Learning Atlas `realm-protocol/v1` push webhooks + cursor pull + `authority_rank` supersession (`100 > 60 > 50 > 20`) + `realm_bound` Life Aims + idempotent Zoom-2 Sky Archipelago sync.
- Opt-in **Kinship Groves (2–6 friends)**, curated frozen **Showcase Dioramas**, gifted templates, positive **Grove Pacts**, 6 Lantern glyphs, block/report.
- **Acceptance Proof:** Lite + Tidemark same-day workout counts `1` with non-destructive supersession; 5× webhook replay is a no-op; mocked Tidemark `503` degrades gracefully in `<500ms`; automated Class 0 privacy test asserts `0` thorns, greenhouse notes, or body metrics in any `social_snapshots` payload.

### Phase 3 — Native SwiftUI Shell, Apple HealthKit & Co-op Tending Hours *(v3.0 — Gated on ≥30d Daily PWA Retention)*
- `$99/yr` Apple Developer Program + TestFlight; thin SwiftUI shell (`WKWebView` + Core Haptics + `HealthKitSyncEngine` at `authority_rank=60` + `WidgetKit` Lock Screen widgets + `AppIntents` + Share Extension).
- Scheduled 25/50-min **Tending Hours** presence circles (Supabase Realtime Presence; leaving never harms anyone else's island).

### The 16 Anti-Rewrite Kill-Rules (Enforced in Tests & Waypost Governance)
1. **No universal XP/currency scalar** corrupting across domains (or strict read-only cosmetic projection if Opt-In RPG Flavor is kept; zero `awardWallet` on bad habits/disclosure).
2. **Event log is the sole truth:** deleting any rollup/cache table and recomputing produces byte-identical state.
3. **Zero absence punishment:** property tests prove time alone never lowers Ratchet, Tide changes only on logged events, and Tide never drops below `0.35`.
4. **Space-station schema test:** zero game-fiction nouns (`watering_can_tier`, `garden_wallet`) in core event tables; full re-theme touches zero tables.
5. **Direct Mode first:** new mechanics validate 14 days in Direct Mode before commissioning bespoke 3D assets.
6. **4-domain v1 cap:** no Finance/Relationships realms until 8 stable weeks + ADR.
7. **WIP caps enforced in domain validation** (`9` plots, `5` habits, `3` thorns, `7` near islets, `12` orchard trees).
8. **Zero agent Ratchet farming:** `external_client` actors cannot advance any Ratchet; proposals stay dashed `ai_provisional`.
9. **Zero pay-for-disclosure:** publishing or sharing never awards points or unlocks.
10. **Onboarding ≤ 4 minutes** (≤ 3 Day-1 objects).
11. **North star = Weekly Tide Turns** (≤ 1 content-free user-scheduled notification/day; ≤ 2 companion whispers/day).
12. **Sensory & 60 FPS budgets enforced in CI** (`waypost-ui probe` + WebGL scene stats + celebration cap).
13. **Zero Tidemark/Atlas logic duplication:** consume `realm-protocol/v1` only.
14. **No social server code before v1→v2 gate passes.**
15. **Never map regressible metrics (weight/pace) to shrinking plants.**
16. **Zero dashboard numbers inside the 3D frame.**
