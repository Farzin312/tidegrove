# 06 · Connecting Your AI Agents (MCP), Daily Surfacing & Privacy

One of Tidegrove's most powerful ideas is simple: **you should never be forced to open the 3D game just to capture a thought, log a workout, or remember what matters today.**

Tidegrove speaks the open **Model Context Protocol (MCP)** natively, so you can bring your own AI assistant — Claude, Codex, ChatGPT, Antigravity, local Ollama, or iPhone Siri — *or* use Tidegrove completely manually with zero AI at all.

---

## Five Ways to Work With (or Without) AI

| Mode | Best For | Setup Time |
| :--- | :--- | :---: |
| **1. Remote HTTP MCP (`/api/mcp`)** | Claude Desktop / Web, ChatGPT Connectors, remote cloud agents | 2 min |
| **2. Local `stdio` MCP (`npm run mcp:stdio`)** | Codex CLI, Claude Code, Antigravity (`agy`), OpenCode in your terminal | 2 min |
| **3. 1-Second Intake Webhook (`POST /api/v1/intake`)** | iPhone Action Button / Siri Shortcuts, Tidemark sync, Learning Atlas webhooks | 2 min |
| **4. Built-In In-App Gardener (`Ask AI` drawer)** | Talking to Sproutling, Pip, Bramble, or Barnaby inside Tidegrove (Free deterministic mode, local Ollama, or ephemeral BYOK) | 0 sec |
| **5. 100% Zero-AI Manual Mode** | Total offline-mindfulness focus — every room, spell, graph, habit, and simulator works without any AI | 0 sec |

---

## Step-by-Step: Minting a Scoped Visitor Pass

Every external agent connects through a **Visitor Pass** minted by *you* in **Garden Gate (`/gate`)**:

1. Open **Garden Gate (`/gate`)** from the top bar.
2. Give the pass a clear name (for example, `Claude Desktop` or `iPhone Shortcut`).
3. Choose the **exact minimum scopes** you want to grant:
   - `capture_only` — can drop new seeds into your Meadow, cannot read existing ideas.
   - `read` — can search, inspect non-private ideas, read Body Tide, Learning Paths, and call `get_daily_surfacing`.
   - `cultivate` — can water ideas, propose dashed AI branches, log vitality/quests, and run Weather Lab pre-mortems.
   - `draft` — can assemble quote-linked drafts in the Conservatory.
   - *(Note: **`admin` is NEVER grantable to remote tokens** — destructive deletes and exports always stay under your human control at the Gate.)*
4. Copy the generated `ib_live_...` token once (Tidegrove stores only its SHA-256 hash; you can revoke any pass in 1 click).

### Quick Connection Examples

#### Claude Desktop / Remote MCP Client (`/api/mcp`)
Point your Streamable HTTP MCP client at your Tidegrove URL with your Bearer token:
```json
{
  "url": "https://tidegrove-red.vercel.app/api/mcp",
  "headers": {
    "Authorization": "Bearer ib_live_YOUR_VISITOR_PASS_TOKEN"
  }
}
```

#### Local Terminal (`Codex CLI`, `Claude Code`, `Antigravity`) via `stdio`
```json
{
  "mcpServers": {
    "tidegrove": {
      "command": "npm",
      "args": ["run", "mcp:stdio"],
      "env": {
        "IDEA_BRANCH_MCP_TOKEN": "ib_live_YOUR_VISITOR_PASS_TOKEN"
      }
    }
  }
}
```

#### iPhone Action Button / Siri Shortcut (`POST /api/v1/intake`)
Send a quick POST request with your `capture_only` token and an `Idempotency-Key` header (so double-taps never duplicate a thought):
```bash
curl -X POST https://tidegrove-red.vercel.app/api/v1/intake \
  -H "Authorization: Bearer ib_live_YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: siri-$(date +%s)" \
  -d '{"kind":"idea","title":"Walk voice spark","text":"What if our weekly review surfaced one surprising graft?"}'
```

---

## Zero-Login Daily Surfacing (`get_daily_surfacing`)

You don't even have to remember to check Tidegrove! Ask your connected AI assistant:
> *"Check my Tidegrove surfacing for today and suggest one small high-leverage step."*

Your assistant calls **`get_daily_surfacing`**, which returns one concise, privacy-safe briefing containing:
- Your current **Living Weather** and **Active Island**
- Your rolling 7-day **Body Tide**
- **Morning Dew** ideas gently ready for a fresh glance
- Active **non-private Drift Spirits** (excluding private Greenhouse seeds and private Thorns!)
- Your next unbuilt **Learning Atlas** step
- One calm, concrete **`suggestedNextStep`** tailored to today

---

## Complete Directory of All 18 MCP Tools

Tidegrove exposes **18 focused, scope-checked MCP tools** grouped by everyday purpose:

| Category | MCP Tools | What They Let Your Agent Do |
| :--- | :--- | :--- |
| **Ideas & Knowledge** | `capture_ideas`, `search_and_recall`, `inspect_idea`, `cultivate_idea`, `branch_and_link`, `water_idea` | Capture thoughts, search full-text, inspect lineage & rings, water ideas, and propose dashed AI branches or grafts |
| **Forecasts, Reviews & Writing** | `manage_goals_and_scenarios`, `manage_reviews`, `manage_draft` | Run Weather Lab pre-mortems, check Morning Dew reviews, and assemble quote-linked Conservatory drafts |
| **Body, Aims, Learning & Habits** | `get_life_sanctuary`, `log_vitality_ritual`, `manage_life_quests` | Check Body Tide & Daily Crossroads, log Sleep/Move/Fuel/Restore rituals, and update Life Aims, Learning Atlas nodes, or client-readable habits |
| **Atmosphere, Surfacing & Horizon** | `get_living_weather`, `simulate_life_trajectory`, `get_identity_portrait`, `get_daily_surfacing` | Read live weather, simulate 30/90/180-day trajectories, retrieve your privacy-safe growth portrait, and pull your daily check-in |
| **Safety & Human Control** | `request_sensitive_action`, `undo_changeset` | Politely queue destructive deletes, bulk exports, or merges at **Garden Gate** for your approval, and safely roll back reversible changesets |

---

## Privacy & Safety Guarantees (Built Into the Core)

Tidegrove assumes that even a helpful AI agent should **never** have blind trust over your inner life:

1. **Private Greenhouse Cloches Are Sealed at the Database Query Layer**
   Any idea marked **Private Greenhouse** (`clientReadable: false`) — plus any **Bad-Habit Thorn** kept private — is invisible to every external MCP client (`search_and_recall`, `inspect_idea`, `get_daily_surfacing`, `get_identity_portrait`, and even quote-linked drafts automatically inherit privacy if you later lock a cited idea!).
2. **Every AI Contribution Is Visually Marked**
   Branches created by an external agent or in-app companion appear as dashed **AI Provisional Sprouts** (`ai_provisional`) until *you* adopt them — never silently blending into your verbatim human words.
3. **Approval Queue at Garden Gate**
   External agents can never silently delete ideas, run bulk exports, or collapse merges. They must submit a request that waits peacefully at **Garden Gate (`/gate`)** until *you* approve or reject it.
4. **Full Audit Ledger & 1-Click Safe Undo**
   Every single mutation records an audit entry with revision checks so you can inspect exactly what changed and hit **Undo** with confidence.
5. **Prompt-Injection Defense**
   External reads wrap user-authored text inside an inert `UntrustedDataEnvelope` so pasted web clippings or stray notes can never trick your agent into executing rogue tool calls.

---

**Back to Start →** [Tidegrove Player Handbook Index](README.md)
