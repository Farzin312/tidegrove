# Idea Branch — Blind-Spot Audit & Expanded Scope (v0.2)

Synthesized from dual-family analysis (`Gemini 4 Neon` + independent cross-family review by `Claude Opus 5.5`) of `Idea-Branch-Product-and-Technical-Vision.md`.

---

## 1. Critical Blind Spots Found & Concrete Fixes

| # | Blind Spot in Vision v0.1 | Failure Mode | Concrete v0.2 Fix Built Into Idea Branch |
|---|---|---|---|
| 1 | **False "Original Text" Over MCP** | External assistants summarize or polish spoken ideas before calling `capture_idea`, corrupting the user's true voice while labeling it "original." | First-class `sourceFidelity` (`typed` \| `app_transcript` \| `assistant_relayed`), separate `verbatimText` vs `assistantSummary`, and visible `"Relayed by <client>"` vs `"Your words"` visual stamps. |
| 2 | **No In-App Brain / Manual Parity Gap** | In-app explore, pre-mortem, resurfacing, and writing buttons stall without an external MCP host or an uncommitted built-in LLM. | Full 100%-local deterministic manual workflows + cartoon Companion Prompt Presets (**Sproutling**, **Bramble the Crow**, **Pip the Bee**, **Barnaby the Mole**) that work offline as structured interactive scaffolds AND export/execute cleanly with any MCP client or optional BYOK adapter. |
| 3 | **Prompt Injection & Self-Confirming Clients** | A poisoned note read via `search_ideas` tricks an external assistant into calling `delete_idea` or `export_ideas` and confirming on its own behalf; persists across clients. | (a) Inert-data envelope + untrusted-data framing on every MCP text return; (b) scoped client tokens (`capture_only`, `read`, `cultivate`, `draft`); (c) destructive/sensitive requests (`delete_idea`, `export_ideas`) NEVER execute directly over MCP — they queue at the **Garden Gate** for explicit first-party human approval. |
| 4 | **Unattested Provenance & Broad Client Access** | Model identity is self-reported and a capture-only voice shortcut gets full read access to the entire garden. | Separate `attestedConnectionId` (derived from server-verified bearer token) from `claimedActorLabel`. Support write-only `capture_only` tokens, per-client audit logs, and instant revocation. |
| 5 | **Fragile Undo & Multi-Client Race Conditions** | Only `ideas` had revisions — edges, splits, merges, stances, and reviews couldn't be undone; retrying models invent fresh idempotency keys; naive undo clobbers later human edits. | Append-only `operations` changeset journal covering all mutations; `undo_changeset` writes a compensating forward changeset after checking for conflicting newer edits; dual dedup (`idempotencyKey` + server-side content-hash/window check); strict `expectedRevision` optimistic locking (`409 REVISION_CONFLICT`). |
| 6 | **AI Branches Polluting Human Memory & Leaking Private Ideas** | External AI counterarguments look identical to the user's own thoughts in search; a single `visibility` field leaks private seeds through summaries, edges, drafts, or notifications. | Authorship is a first-class filter (`human` vs `ai_provisional` vs `ai_adopted`). AI branches stay dashed/provisional until the user explicitly adopts ("waters") them. Split privacy flags (`clientReadable`, `embeddable`, `resurfaceable`) that derived branches, edges, and drafts inherit automatically. |
| 7 | **Numeric Simulation Flattery & Cross-Rater Distortion** | Averaging LLM-invented `0..1` rubric ratings creates fake precision, hides unknowns, and compares incompatible runs across different models. | Replace opaque numeric averages with a **Forecast Weather Pre-Mortem Lab**: Named Storm Clouds, Frost Warnings (hard constraints that never average away), Tailwinds, Reversible Micro-Experiments, ordinal alignment bands (`Strong` \| `Mixed` \| `Stretch` \| `Unknown`) with explicit **Rubric Coverage (`X of Y rated`)** and **Evidence Source tags** (`From Your Notes` \| `General Knowledge` \| `Speculation`), optional user-controlled sensitivity sliders, AND a **Check-Back Outcome Log** ("What actually happened?"). |
| 8 | **Resurfacing Fatigue & Backlog Guilt** | Uncapped queues pile up into 200 overdue items; reading an idea over MCP looks like human engagement; lock-screen alerts leak private text. | Hard daily resurfacing budget (default `3/day`, configurable `1–5`), zero overdue badge counts, zero wilting/guilt mechanics. Overdue seeds silently return to the dormant soil pool. Engagement counts ONLY from first-party UI actions or explicit feedback. Daily **Cross-Pollination Card** pairs two unrelated seeds for serendipity. |
| 9 | **Writing Provenance Erased on First Edit** | Draft-level metadata disappears as soon as `update_draft` overwrites prose, losing track of human ideas vs AI-generated claims. | **Block-level provenance** (`human`, `ai_suggested`, `human_edited_ai`, `quoted_seed`) with per-block `sourceIdeaIds`, visual ink stamps, unsupported-claim flags (`Not from your notes`), block-patch MCP updates with concurrency checks, revision history, and clean Markdown + round-trip JSON export/restore. |
| 10 | **Offline Driving Capture & Data Ownership Gap** | The headline driving capture breaks when offline; "user owns source of truth" lacks round-trip restore verification. | Browser **Offline Capture Queue** with client-generated idempotency keys that auto-flush on reconnect; multi-thought batch capture with reversible **Split / Re-Merge Siblings** using `sourceSpan` offsets; local-first SQLite + FTS5 + deterministic hybrid semantic search; verified one-click **Full JSON Backup & Round-Trip Restore**. |
| 11 | **Tonal & Aesthetic Blind Spot** | A philosophical spec invites sterile grey SaaS UI, while an always-chatty cartoon mascot feels tone-deaf on heavy/personal reflections. | Warm, expressive **cartoonish botanical design** where visual style carries real meaning (solid ink = your words, dashed pencil = provisional AI sprout, grafting tape = merged/cross-pollinated, tree-ring scar = changed mind, frosted glass = private greenhouse) PLUS a first-class **Quiet Mode** toggle & `prefers-reduced-motion` support. |

---

## 2. Expanded Scope Delivered in v1

1. **Visual Provenance Language**: Cartoonish botanical aesthetics that encode truth at a glance — solid dark ink outlines for human thoughts, dashed pencil borders & translucent badges for provisional AI sprouts, grafting tape for cross-pollinated/merged ideas, frosted greenhouse glass for AI-restricted seeds, and tree-ring scar markers for stance shifts ("Changed My Mind").
2. **Event-Driven Organic Growth Stages**: `Seed` → `Sprout` → `Sapling` → `Tree` → `Bloom` (and `Dormant Bulb` under soil) derived purely from real thinking events (branches, revisits, experiments, drafts) — never fake XP, streaks, or wilting punishment.
3. **4 Playful Companion Prompt Presets (Zero Fixed Agents)**: **Sproutling** (quick capture & voice), **Bramble the Crow** (pre-mortem storm spotter & devil's advocate), **Pip the Bee** (serendipity cross-pollinator), **Barnaby the Mole** (digs up forgotten dormant bulbs & clarifying questions) — usable manually offline or copied/run through any MCP client.
4. **Real Dual-Transport MCP Server (10 Coarse-Grained Annotated Tools + 2 Resources)**:
   - Shared single source of truth over `src/domain/*` (zero business-logic duplication between UI API and MCP).
   - Both **Streamable HTTP MCP** (`/api/mcp` with scoped bearer tokens) and **Stdio MCP** (`npm run mcp:stdio`).
   - Built-in **Garden Gate & Live MCP Playground** in the UI to mint/revoke client tokens, approve/reject pending destructive actions, test live MCP calls, and inspect/undo changesets.
5. **Focused Branch Tree + Accessible Non-Graph Outline**: React Flow organic botanical tree/neighborhood graph centered on the active idea (with depth limits, filters, zoom, keyboard navigation) paired with a first-class non-graph **Tree Outline & Timeline** view.
6. **Weather Pre-Mortem Lab + Check-Back Calibration**: Named storm clouds, frost hard-constraints, reversible experiments, honest coverage meter, interactive user-tuned comparison matrix, and outcome check-back journal.
7. **Anti-Guilt Review Queue & Daily Cross-Pollination Mixer**: Daily capped queue with explainable resurfacing chips, quiet hours, timezone-aware reminders, and one-click hybrid grafting between unrelated themes.
8. **Block-Provenance Writing Studio**: Side-by-side Source Seed Tray + block-attributed editor (`MY SEED`, `AI DRAFT`, `CO-WRITTEN`, `QUOTED`), tone/audience/form controls, draft revision history, Markdown export (with optional provenance footnotes), and full JSON backup/restore.

---

## 3. Explicit v1 Anti-Traps (Deliberately Excluded)

- No guilt mechanics (streaks, XP, wilting plants, red overdue counters).
- No cartoon metaphor leaked into database table/column names or MCP tool schemas.
- No unbounded whole-corpus hairball graph by default (always neighborhood-centered + non-graph outline).
- No mandatory external LLM API key or fixed multi-agent pipeline (works 100% locally offline + connects to any MCP client).
- No invented LLM probabilities or fake Monte Carlo forecasts.
- No continuous ambient audio recording.
