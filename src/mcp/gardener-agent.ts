import { GARDEN_COMPANIONS } from "@/contracts/companions";
import type { GardenerToolTrace, GardenerTurnResponse } from "@/contracts/garden-economy";
import type { TrajectoryProjection } from "@/contracts/trajectory";
import { HUMAN_ACTOR, type ActorContext, type GardenService } from "@/domain/garden-service";
import { invokeMcpToolOverTransport } from "./helpers";
import { isGeneralQuestion, parseLinkIntent, parseVitalityLog, runLinkIntent } from "./gardener-intents";
import { parsePracticeIntent, runPracticeIntent } from "./gardener-practice";

export type CompanionId = "sproutling" | "bramble" | "pip" | "barnaby";
export interface GardenerByokConfig { baseUrl?: string; apiKey?: string; model?: string }
export interface GardenerTurnInput {
  message: string;
  companionId?: CompanionId;
  focusedIdeaId?: string | null;
  byok?: GardenerByokConfig;
  /** Voice practice: id of the question the learner heard (from the last `practice_by_voice` trace). Stale ids are refused, never re-scored. */
  practiceTaskId?: string | null;
  /** Voice practice: caller retry id (8-64 of A-Z a-z 0-9 _ -). Defaults to a deterministic id per question and answer. */
  turnId?: string | null;
}

const VOICE: Record<CompanionId, { lead: string; closer: string }> = {
  sproutling: { lead: "Sproutling here!", closer: "Drop another raw thought anytime and I'll keep your exact words intact." },
  bramble: { lead: "Caw! Bramble checking the horizon.", closer: "Always better to spot storm clouds while the experiment is still cheap." },
  pip: { lead: "Buzz! Pip darting across the meadow.", closer: "Want me to bridge two distant seeds into a fresh branch?" },
  barnaby: { lead: "Barnaby dusting off the garden roots.", closer: "Old bulbs carry surprises when we revisit them without guilt." },
};

const REVERSIBLE = new Set([
  "update_idea", "adopt_sprout", "stance_changed_mind",
  "capture_idea", "capture_batch", "create_branch", "link_ideas", "schedule_review",
]);

function unwrap<T = Record<string, unknown>>(payload: unknown): T {
  return (payload && typeof payload === "object" && "data" in payload ? (payload as { data: T }).data : payload ?? {}) as T;
}

function resolveMcpActor(byok?: GardenerByokConfig): ActorContext {
  // Always use a dedicated, non-impersonating in-app Gardener identity with standard scoped MCP permissions
  // so actions are never misattributed to another external client (e.g. Claude Desktop) and Private Greenhouse
  // + Garden Gate rules remain enforced.
  return {
    type: "external_client",
    connectionId: "conn_in_app_gardener",
    label: "Sproutling In-App Gardener (MCP)",
    scopes: ["capture_only", "read", "cultivate", "draft"],
    claimedModelName: byok?.model ?? "Idea Branch In-App Gardener",
  };
}

function extractQuery(msg: string, strip: RegExp): string {
  return msg.replace(strip, "").replace(/^[\s:,\-–—"'?]+|[\s"'?]+$/g, "").replace(/\b(this|that|my|the|idea|seed|plant|sprout|thing|stuff|note|entry|item|about|on|for|me|please)\b/gi, " ").replace(/\s+/g, " ").trim();
}

function computeDueIso(msg: string): { iso: string; label: string } {
  const inDays = msg.match(/\bin\s+(\d+)\s+days?\b/i);
  if (inDays) {
    const d = Math.max(1, Math.min(365, Number(inDays[1])));
    return { iso: new Date(Date.now() + d * 86_400_000).toISOString(), label: `in ${d} day(s)` };
  }
  if (/\btomorrow\b/i.test(msg)) return { iso: new Date(Date.now() + 86_400_000).toISOString(), label: "tomorrow" };
  if (/\bnext\s+week\b/i.test(msg)) return { iso: new Date(Date.now() + 7 * 86_400_000).toISOString(), label: "next week" };
  return { iso: new Date(Date.now() + 3 * 86_400_000).toISOString(), label: "in 3 days" };
}

function isTrajectoryIntent(msg: string): boolean {
  if (/\b(trajectory|where\s+am\s+i\s+(heading|going)|where\s+are\s+we\s+heading|where\s+is\s+my\s+life\s+heading)\b/i.test(msg)) return true;
  return /\bsimulat(e|ion)\b.*\b(life|future|rhythm|heading|days?|weeks?|months?|workouts?|sleep|habits?)\b/i.test(msg);
}

function isLivingWeatherIntent(msg: string): boolean {
  if (!/\bweather\b/i.test(msg)) return false;
  // "weather pre-mortem" / "weather forecast on <seed>" stays on the scenario pre-mortem path.
  return !/\b(pre-?mortem|forecast|storm\s*clouds?|frost|risks?|fail\w*)\b/i.test(msg);
}

function parseTrajectoryArgs(msg: string): Record<string, number> {
  const args: Record<string, number> = { horizon_days: 90 };
  if (/\b(180\s*d(ays?)?|6\s+months?|six\s+months?|half\s+a\s+year)\b/i.test(msg)) args.horizon_days = 180;
  else if (/\b(30\s*d(ays?)?|1\s+month|one\s+month|a\s+month)\b/i.test(msg)) args.horizon_days = 30;
  const num = (re: RegExp, min: number, max: number) => {
    const m = msg.match(re);
    if (!m) return undefined;
    const v = Number(m[1]);
    return Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : undefined;
  };
  const workouts = num(/(\d+)\s+(?:workouts?|training\s+sessions?|gym\s+sessions?)/i, 0, 7);
  const sleep = num(/sleep(?:ing)?\s+(\d+(?:\.\d+)?)\s*h/i, 4, 10) ?? num(/(\d+(?:\.\d+)?)\s*h(?:ours?|rs?)?\s+(?:of\s+)?sleep/i, 4, 10);
  const study = num(/(\d+)\s+study\s+sessions?/i, 0, 14);
  const watered = num(/water(?:ing)?\s+(\d+)\s+(?:ideas?|seeds?)/i, 0, 14);
  if (workouts !== undefined) args.weekly_workouts = workouts;
  if (sleep !== undefined) args.sleep_hours_avg = sleep;
  if (study !== undefined) args.weekly_study_sessions = study;
  if (watered !== undefined) args.weekly_ideas_watered = watered;
  return args;
}

const LOCAL_OLLAMA_PORT = "11434";
const LOCAL_OLLAMA_HOSTS = new Set(["127.0.0.1", "localhost"]);

/**
 * True only for a local Ollama endpoint (http://127.0.0.1:11434 or http://localhost:11434) while
 * NOT running on Vercel. Lets self-hosters use a free local model without opening generic SSRF.
 */
export function isLocalOllamaUrl(rawUrl: string): boolean {
  if (process.env.VERCEL === "1") return false;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
    if (parsed.username || parsed.password) return false;
    return LOCAL_OLLAMA_HOSTS.has(parsed.hostname.toLowerCase()) && parsed.port === LOCAL_OLLAMA_PORT;
  } catch {
    return false;
  }
}

export function isSafeByokUrl(rawUrl: string): boolean {
  if (isLocalOllamaUrl(rawUrl)) return true;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host.endsWith(".localhost") ||
      host === "::1" ||
      host === "[::1]" ||
      host.startsWith("[") ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      host === "metadata.google.internal" ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(host) ||
      /^0\./.test(host) ||
      /^\d+$/.test(host) ||
      /^0x/i.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function tryByokNote(message: string, companionName: string, byok?: GardenerByokConfig): Promise<string> {
  const rawBase = byok?.baseUrl?.trim() || "https://api.openai.com/v1";
  const base = rawBase.replace(/\/+$/, "");
  const localOllama = isLocalOllamaUrl(base);
  const apiKey = byok?.apiKey?.trim() ?? "";
  // Hosted providers need a key; a local Ollama endpoint is free and keyless.
  if (!apiKey && !localOllama) return "";
  if (!isSafeByokUrl(base)) return "";
  try {
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (apiKey) headers.authorization = `Bearer ${apiKey}`;
    const res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(localOllama ? 20_000 : 10_000),
      headers,
      body: JSON.stringify({
        model: byok?.model?.trim() || (localOllama ? "llama3.2" : "gpt-4o-mini"),
        temperature: 0.3,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: `You are ${companionName}, an MCP Gardener for Asterweave. Reply with JSON {"note":"1 warm sentence of companion insight"}.` },
          { role: "user", content: message },
        ],
      }),
    });
    if (!res.ok) return "";
    const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const parsed = JSON.parse(json.choices?.[0]?.message?.content ?? "{}") as { note?: string };
    const tag = localOllama ? "local Ollama" : "BYOK";
    return parsed.note ? `\n\n_${companionName} (${tag}):_ ${parsed.note}` : "";
  } catch {
    return "";
  }
}

export async function runGardenerTurn(
  service: GardenService,
  input: GardenerTurnInput,
): Promise<GardenerTurnResponse> {
  const companionId: CompanionId = input.companionId ?? "sproutling";
  const companion = GARDEN_COMPANIONS.find((c) => c.id === companionId) ?? GARDEN_COMPANIONS[0];
  const voice = VOICE[companionId];
  const message = input.message.trim();
  const mcpActor = resolveMcpActor(input.byok);
  const mcpTraces: GardenerToolTrace[] = [];
  const affectedIdeaIds = new Set<string>();

  const callTool = async (toolName: string, args: Record<string, unknown>, summarize: (ok: boolean, data: unknown) => string, overrideActor?: ActorContext) => {
    const out = await invokeMcpToolOverTransport(service, overrideActor ?? mcpActor, toolName, args);
    mcpTraces.push({ toolName, arguments: args, ok: out.ok, summary: summarize(out.ok, out.data), rawResult: out.data });
    return out;
  };

  const resolveTarget = async (
    queryHint: string,
    authorship: "all" | "human" | "ai_provisional" | "ai_adopted" = "all",
  ): Promise<{ id: string; title: string; blockedPrivate?: boolean } | null> => {
    if (input.focusedIdeaId) {
      const ins = await callTool("inspect_idea", { idea_id: input.focusedIdeaId }, (ok, d) =>
        ok ? `Inspected focused seed '${unwrap<{ idea?: { title?: string } }>(d).idea?.title ?? input.focusedIdeaId}'` : "Focused seed is in Private Greenhouse or unavailable",
      );
      const idea = ins.ok ? unwrap<{ idea?: { id: string; title: string } }>(ins.data).idea : null;
      if (idea) return { id: idea.id, title: idea.title };
      // Never silently redirect a focused Private Greenhouse or missing seed to a different idea!
      return { id: input.focusedIdeaId, title: "", blockedPrivate: true };
    }
    if (!queryHint) return null;
    const found = await callTool("search_and_recall", { query: queryHint, authorship, limit: 5 }, (ok, d) =>
      ok ? `Searched garden (${unwrap<{ returnedCount?: number }>(d).returnedCount ?? 0} match(es))` : "Search failed",
    );
    const list = found.ok ? unwrap<{ ideas?: Array<{ id: string; title: string }> }>(found.data).ideas ?? [] : [];
    return list[0] ? { id: list[0].id, title: list[0].title } : null;
  };

  // Campaign and Atlas voice practice: deterministic, real MCP tools only, never sent to a BYOK model, never
  // falls through to capture, and never supplies an answer.
  const practiceIntent = parsePracticeIntent(message);
  if (practiceIntent) {
    const out = await runPracticeIntent(practiceIntent, { callTool, turnId: input.turnId, practiceTaskId: input.practiceTaskId });
    return { companionId, ...out, mcpTraces, affectedIdeaIds: [], wallet: await service.getWallet() };
  }

  if (/^(?:my study plan|what should i (?:study|practice|practise|learn) next)\??$/i.test(message)) {
    const result = await callTool("get_study_plan", {}, ok => ok ? "Read your next skill and review schedule" : "Study plan unavailable");
    const plan = unwrap<Awaited<ReturnType<GardenService["studyPlan"]>>>(result.data);
    const guidance = !result.ok ? "I couldn't read your study path. Please try again." : plan.nextSkill
      ? `${plan.nextSkill} is my pick. ${plan.recent.attempts ? `In your last ${plan.recent.attempts} attempts, ${plan.recent.misses} missed and ${plan.recent.guided} used a hint. ` : ""}${plan.suggestion}`
      : "You've cleared your current path. Show me one place you could use what you learned.";
    const insight = result.ok && input.byok
      ? await tryByokNote("Offer one short practice idea without solving it. " + guidance, companion.name, input.byok) : "";
    return { companionId, reply: guidance + insight, mcpTraces, affectedIdeaIds: [], suggestedFollowUps: result.ok && plan.practiceTopic ? ["Practise my next lesson"] : [], wallet: await service.getWallet() };
  }
  let reply = "";
  let suggestedFollowUps: string[] = [];
  // Sensitive turns (health logs, Gate/delete/export, undo) are never forwarded to a BYOK model.
  let allowByok = true;
  const vitalityLog = parseVitalityLog(message);
  const linkIntent = parseLinkIntent(message);
  const question = isGeneralQuestion(message);

  const isExplicitCapture = /^\s*(please\s+)?(plant|save|capture|jot\s+down|log|record|note\s+to\s+self|split|thought|idea)\b\s*[:\-–—]|^\s*(plant|save|capture|jot\s+down)\s+(this|these|a\s+new|an?\s+idea|a\s+seed|a\s+thought)\b/i.test(message);

  if (isExplicitCapture) {
    const cleaned = message.replace(/^(please\s+)?(plant|save|capture|jot\s+down|log|record|note\s+to\s+self|split|thought|idea)(\s+this|\s+these|\s+a\s+new|\s+idea|\s+seed|\s+thought)?\s*[:\-–—]?\s*/i, "").trim() || message;
    const autoSplit = /\bsplit\b/i.test(message) || /\n/.test(cleaned) || /(?:^|\s)[12]\.\s+/.test(cleaned);
    const res = await callTool("capture_ideas", { raw_text: cleaned, auto_split: autoSplit }, (ok, d) =>
      ok ? `Captured ${(d as { ideas?: unknown[] }).ideas?.length ?? 0} seed(s)${autoSplit ? " (auto-split)" : ""}` : "Capture failed",
    );
    const cd = res.data as { ideas?: Array<{ id: string; title: string }>; deduplicated?: boolean };
    const saved = cd.ideas ?? [];
    for (const s of saved) affectedIdeaIds.add(s.id);
    reply = `${voice.lead} ${cd.deduplicated ? "Already safely planted:" : `Planted ${saved.length} seed(s) verbatim:`} ${saved.map((s) => `**${s.title}** (\`${s.id}\`)`).join(", ")}. Next step: water it with a question or ask Bramble for a Weather Pre-Mortem!`;
    suggestedFollowUps = saved[0] ? [`Water ${saved[0].title}`, `Run a pre-mortem on ${saved[0].title}`] : ["What should I revisit today?"];
  } else if (linkIntent) {
    const out = await runLinkIntent(linkIntent, callTool, input.focusedIdeaId);
    for (const id of out.affectedIdeaIds) affectedIdeaIds.add(id);
    reply = `${voice.lead} ${out.reply}`;
    suggestedFollowUps = out.suggestedFollowUps;
  } else if (vitalityLog) {
    allowByok = false;
    const { category } = vitalityLog;
    const res = await callTool("log_vitality_ritual", { ...vitalityLog }, (ok, d) =>
      ok ? `Logged ${category} (${unwrap<{ auraCue?: string }>(d).auraCue ?? "Vitality boosted"})` : "Vitality log failed",
    );
    const vd = unwrap<{ auraCue?: string; vitalityAura?: number; log?: { sunbeamsAwarded: number; dewdropsAwarded: number } }>(res.data);
    reply = res.ok
      ? `${voice.lead} Logged **${vitalityLog.title}** as a **${category}** ritual via MCP (\`${vd.auraCue ?? "Vitality Surge"}\`) — +${vd.log?.sunbeamsAwarded ?? 0} Sunbeams & +${vd.log?.dewdropsAwarded ?? 0} Dewdrops. Vitality Aura is now **${Math.round((vd.vitalityAura ?? 0) * 100)}%**.`
      : `${voice.lead} I couldn't log that ritual: ${(res.data as { message?: string }).message ?? "unknown error"}. Nothing was saved.`;
    suggestedFollowUps = ["How is my vitality?", "What should I revisit today?"];
  } else if (isTrajectoryIntent(message)) {
    const args = parseTrajectoryArgs(message);
    const res = await callTool("simulate_life_trajectory", args, (ok, d) => {
      const p = d as Partial<TrajectoryProjection>;
      return ok
        ? `mcp://tidegrove/simulate_life_trajectory → ${p.horizonDays ?? args.horizon_days}d: ${p.projectedWeatherLabel ?? "projection"} (lever: ${p.biggestLever?.factor ?? "n/a"})`
        : "mcp://tidegrove/simulate_life_trajectory failed";
    });
    const p = res.data as Partial<TrajectoryProjection>;
    reply = res.ok
      ? `${voice.lead} If your current rhythm holds for **${p.horizonDays} days**, your Sanctuary heads toward **${p.projectedWeatherLabel}** — ${p.projectedBlooms ?? 0} bloom(s), ${p.projectedMasteredNodes ?? 0} mastered learning node(s), a **${p.projectedHabitTier}** habit tier, and Body Tide ${p.bodyTideScore ?? 0}.\n\n**Biggest lever:** ${p.biggestLever?.factor} — ${p.biggestLever?.why} (${p.biggestLever?.shiftLabel}).\n\n_${p.honestCaveat ?? "A deterministic projection, not a promise."}_`
      : `${voice.lead} I couldn't run the trajectory simulator just now: ${(res.data as { message?: string }).message ?? "unknown error"}.`;
    suggestedFollowUps = ["Simulate 180 days with 4 workouts a week", "What's the weather in my Sanctuary?", "How is my vitality?"];
  } else if (isLivingWeatherIntent(message)) {
    const res = await callTool("get_living_weather", {}, (ok, d) => {
      const w = d as { label?: string; reason?: string };
      return ok ? `mcp://tidegrove/get_living_weather → ${w.label ?? "weather"} (${w.reason ?? ""})` : "mcp://tidegrove/get_living_weather failed";
    });
    const w = res.data as { label?: string; poeticLine?: string; reason?: string };
    reply = res.ok
      ? `${voice.lead} Today's Sanctuary weather is **${w.label}** — *${w.poeticLine}*\n\nWhy: ${w.reason}`
      : `${voice.lead} The weather vane is stuck: ${(res.data as { message?: string }).message ?? "unknown error"}.`;
    suggestedFollowUps = ["Where am I heading?", "How is my vitality?", "What should I revisit today?"];
  } else if (/\b(workout|trained|lifted|cardio|ran\b|protein|meal|ate\b|calories|tidemark|hydrat\w*|drank\s+water|slept|sleep\b|vitality|life\s+stats)\b/i.test(message)) {
    // General questions ("How did I sleep?") read status instead of logging anything.
    if (question || /\b(how\s+is|status|check|show|my\s+vitality|life\s+stats)\b/i.test(message)) {
      const res = await callTool("get_life_sanctuary", {}, (ok, d) => {
        const s = unwrap<{ vitalityAura?: number }>(d);
        return ok ? `Loaded Life Sanctuary (Vitality Aura ${Math.round((s.vitalityAura ?? 0) * 100)}%)` : "Sanctuary read failed";
      });
      const st = unwrap<{ attributes?: { vitality: number; clarity: number; craft: number; calm: number }; vitalityAura?: number; dailyChoice?: { title: string; chosenOptionId: string | null } }>(res.data);
      const a = st.attributes;
      reply = `${voice.lead} Your **3D Living Sanctuary** aura is shining at **${Math.round((st.vitalityAura ?? 0) * 100)}%** — Vitality **${a?.vitality ?? 0}**, Clarity **${a?.clarity ?? 0}**, Craft **${a?.craft ?? 0}**, Calm **${a?.calm ?? 0}**.${st.dailyChoice && !st.dailyChoice.chosenOptionId ? `\n\nToday's **Daily Crossroads** (*${st.dailyChoice.title}*) is still waiting at the compass stone!` : ""}`;
      suggestedFollowUps = ["Log 45g protein meal", "Log 40 min strength workout", "Drank 500ml water"];
    } else {
      allowByok = false;
      const category = /\b(workout|trained|lifted|cardio|ran\b|gym|run\b)\b/i.test(message)
        ? "training"
        : /\b(protein|meal|ate\b|calories|breakfast|lunch|dinner|food)\b/i.test(message)
          ? "fuel"
          : /\b(hydrat\w*|water\b)\b/i.test(message)
            ? "hydration"
            : /\b(slept|sleep\b)\b/i.test(message)
              ? "sleep"
              : "mindfulness";
      const res = await callTool(
        "log_vitality_ritual",
        { category, title: message.slice(0, 120), amount_label: category === "training" ? "Tidemark session" : category === "fuel" ? "Tidemark fuel" : "Daily ritual" },
        (ok, d) => (ok ? `Logged ${category} (${unwrap<{ auraCue?: string }>(d).auraCue ?? "Vitality boosted"})` : "Vitality log failed"),
      );
      const vd = unwrap<{ auraCue?: string; vitalityAura?: number; log?: { sunbeamsAwarded: number; dewdropsAwarded: number } }>(res.data);
      reply = `${voice.lead} Logged your **${category}** ritual via MCP (\`${vd.auraCue ?? "Vitality Surge"}\`)! Awarded **+${vd.log?.sunbeamsAwarded ?? 15} Sunbeams** & **+${vd.log?.dewdropsAwarded ?? 10} Dewdrops** — your 3D Sanctuary Vitality Aura is now **${Math.round((vd.vitalityAura ?? 0) * 100)}%**.`;
      suggestedFollowUps = ["How is my vitality?", "What should I revisit today?", "Plant a new thought"];
    }
  } else if (/^\s*undo\b/i.test(message) || /\bundo\s+(that|last|latest|change|edit|action)\b/i.test(message)) {
    allowByok = false;
    const ops = (await service.listOperations(25)).filter((o) => !o.undoneByOperationId && REVERSIBLE.has(o.action));
    const owned = ops.find((o) => o.attestedConnectionId === mcpActor.connectionId);
    if (!owned) {
      reply = `${voice.lead} No recent Gardener operation is waiting to be undone. To undo manual edits or actions from another AI client, open **/gate → Approvals & Undo**.`;
      suggestedFollowUps = ["What should I revisit today?", "Search my recent seeds"];
    } else {
      const res = await callTool(
        "undo_changeset",
        { operation_id: owned.id },
        (ok, d) => (d as { message?: string }).message ?? (ok ? `Undid ${owned.id}` : "Undo blocked"),
      );
      const msg = (res.data as { message?: string }).message;
      reply = res.ok
        ? `${voice.lead} Safely reversed "${owned.summary}" via a compensating operation (${msg ?? owned.id}).`
        : `${voice.lead} Safe undo stopped to protect newer edits: ${msg ?? "conflict detected"}.`;
      suggestedFollowUps = ["Show my recent ideas", "What should I revisit today?"];
    }
  } else if (/\b(delete|remove|erase|purge|destroy|wipe|export|dump)\b/i.test(message)) {
    allowByok = false;
    const isExport = /\b(export|dump)\b/i.test(message);
    const q = extractQuery(message, /\b(delete|remove|erase|purge|destroy|wipe|export|dump|all|ideas|seeds)\b/gi);
    const target = !isExport ? await resolveTarget(q) : null;
    if (!isExport && (!target || target.blockedPrivate)) {
      reply = target?.blockedPrivate
        ? `${voice.lead} That focused plant is locked inside your **Private Greenhouse**, so MCP Gardener cannot touch or queue deletion for it.`
        : `${voice.lead} I couldn't find a matching open seed${q ? ` for "${q}"` : ""} — nothing was deleted or queued at the Gate.`;
      suggestedFollowUps = ["Search my garden", "What should I revisit today?"];
    } else {
      if (target) affectedIdeaIds.add(target.id);
      const res = await callTool(
        "request_sensitive_action",
        {
          action_type: isExport ? "export_ideas" : "delete_idea",
          idea_id: target?.id,
          tag: isExport && q ? q.split(/\s+/)[0] : undefined,
          rationale: `Requested in Gardener chat: "${message.slice(0, 140)}"`,
        },
        (ok, d) => (ok ? `Held at Garden Gate (${(d as { approvalId?: string }).approvalId ?? "pending"})` : "Gate request failed"),
      );
      const apprId = (res.data as { approvalId?: string }).approvalId ?? "pending";
      reply = res.ok
        ? `${voice.lead} Garden Gate protection triggered! I did **not** ${isExport ? "export your meadow" : `delete '${target!.title}'`}. MCP tool \`request_sensitive_action\` queued approval \`${apprId}\` at **/gate** for your explicit confirmation.`
        : `${voice.lead} The Garden Gate rejected that request: ${(res.data as { message?: string }).message ?? "missing target"}.`;
      suggestedFollowUps = ["What did I think about curiosity?", "What should I revisit today?"];
    }
  } else if (/\b(pre-?mortem|weather|storm\s*clouds?|frost|where\s+could\b.*\bfail|failure\s+modes?|risks?)\b/i.test(message)) {
    const q = extractQuery(message, /\b(run|do|a|pre-?mortem|weather|forecast|check|storm\s*clouds?|frost|where\s+could|fail|failure\s+modes?|risks?)\b/gi);
    const target = await resolveTarget(q);
    if (!target || target.blockedPrivate) {
      reply = target?.blockedPrivate
        ? `${voice.lead} That focused seed is sealed in your **Private Greenhouse**, so I cannot read or run a forecast on it over MCP.`
        : `${voice.lead} I couldn't find a matching seed to forecast${q ? ` for "${q}"` : ""} — name a seed or focus a plant in the meadow first!`;
      suggestedFollowUps = ["Plant a new idea", "Search my garden"];
    } else {
      affectedIdeaIds.add(target.id);
      if (!input.focusedIdeaId) await callTool("inspect_idea", { idea_id: target.id }, (ok) => (ok ? `Inspected '${target.title}'` : "Inspect failed"));
      const saved = await callTool(
        "manage_goals_and_scenarios",
        {
          action: "save_scenario",
          idea_id: target.id,
          profile_id: "product",
          title: `Weather Forecast: ${target.title.slice(0, 48)}`,
          assumptions: ["Core motivation holds past initial novelty", "A lightweight first test stays reversible"],
          tailwinds: [`Anchored in your living seed '${target.title}'`, "Cheap reversible iteration keeps downside bounded"],
          storm_clouds: [
            { title: "Scope Drift Squall", mechanism: "Polishing secondary extras before testing the core thesis stalls momentum.", early_warning: "Two sessions spent on polish without testing the main assumption.", mitigation: "Timebox one tiny prototype focused solely on the sharpest claim." },
            { title: "Hidden Counter-Example Fog", mechanism: "An unexamined counter-case quietly undercuts the premise in real life.", early_warning: "Skeptical readers immediately ask when the idea backfires.", mitigation: "Grow a contradicting branch and test its strongest objection directly." },
          ],
          frost_constraints: ["Must remain reversible and testable in under 48 hours", "Never fabricate confidence percentages — keep unknowns explicit"],
          experiments: [{ hypothesis: `Testing '${target.title}' with one concrete example surfaces flaws quickly`, reversible_step: "Share a 5-sentence concrete test with 2 honest peers", timebox: "48 hours" }],
          ratings: [
            { dimension: "Goal alignment", band: "mixed", weight: 2, rationale: "Draft starting assessment — refine against your goals in Sky Lab.", evidence_tag: "speculation" },
            { dimension: "Feasibility", band: "mixed", weight: 2, rationale: "Needs a small 48h test.", evidence_tag: "speculation" },
            { dimension: "Evidence grounding", band: "unknown", weight: 1.5, rationale: "Unverified until experiment runs.", evidence_tag: "speculation" },
          ],
        },
        (ok, d) => (ok ? `Saved Weather Forecast (${(d as { scenarioId?: string }).scenarioId ?? "ok"})` : "Forecast save failed"),
      );
      const sid = (saved.data as { scenarioId?: string }).scenarioId ?? "forecast";
      reply = `${voice.lead} Saved a structured Weather Forecast (\`${sid}\`) for **${target.title}** — Tailwinds, 2 named Storm Clouds (*Scope Drift Squall* & *Hidden Counter-Example Fog*), Frost Constraints, a 48h Reversible Experiment, and honest ordinal ratings (all tagged \`speculation\` until verified).`;
      suggestedFollowUps = [`Create a counterargument branch for ${target.title}`, `Turn ${target.title} into an essay draft`];
    }
  } else if (/\b(branch|counter-?argument|counter-?branch|argue\s+against|challenge|steelman|devil'?s?\s+advocate|tension)\b/i.test(message)) {
    const isCounter = /\b(counter|argue\s+against|challenge|devil'?s?\s+advocate|tension)/i.test(message);
    const q = extractQuery(message, /\b(branch|create|grow|add|a|counter-?argument|counter-?branch|argue\s+against|challenge|steelman|devil'?s?\s+advocate|tension|from|off)\b/gi);
    const target = await resolveTarget(q);
    if (!target || target.blockedPrivate) {
      reply = target?.blockedPrivate
        ? `${voice.lead} That focused plant is in your **Private Greenhouse**, so I won't read or branch off it via MCP.`
        : `${voice.lead} I couldn't tell which seed to branch from${q ? ` matching "${q}"` : ""} — name a topic or select an open plant first!`;
      suggestedFollowUps = ["Search my garden", "Plant a new thought"];
    } else {
      affectedIdeaIds.add(target.id);
      if (!input.focusedIdeaId) await callTool("inspect_idea", { idea_id: target.id }, (ok) => (ok ? `Inspected '${target.title}'` : "Inspect failed"));
      const branchTitle = isCounter ? `Counter-branch: When '${target.title.slice(0, 42)}' breaks down` : `Offshoot: Practical extension of '${target.title.slice(0, 42)}'`;
      const res = await callTool(
        "branch_and_link",
        {
          mode: "branch",
          parent_or_from_id: target.id,
          title: branchTitle,
          verbatim_text: isCounter
            ? `What if the opposite holds true for '${target.title}'? Testing the strongest counter-case clarifies where the original seed truly holds.`
            : `Extending '${target.title}' into a concrete next experiment: what small artifact or ritual makes it tangible this week?`,
          relation_type: isCounter ? "contradicts" : "derived_from",
          rationale: isCounter ? "Provisional counterargument grown via in-app MCP Gardener" : "Provisional offshoot grown via in-app MCP Gardener",
        },
        (ok, d) => (ok ? `Grew ${(d as { authorship?: string }).authorship ?? "ai_provisional"} branch ${(d as { branchId?: string }).branchId}` : "Branch failed"),
      );
      const bid = (res.data as { branchId?: string }).branchId;
      if (bid) affectedIdeaIds.add(bid);
      reply = `${voice.lead} Grew a **provisional AI sprout** (\`${bid ?? "branch"}\`, \`ai_provisional\`) linked to **${target.title}** via \`${isCounter ? "contradicts" : "derived_from"}\`: *"${branchTitle}"*. Adopt or water it whenever you're ready!`;
      suggestedFollowUps = ["Adopt that provisional sprout", `Run a pre-mortem on ${target.title}`];
    }
  } else if (/\b(turn\b.*\binto\b.*\b(essay|draft|article|post)|draft\b|write\s+(an?\s+)?(essay|draft|about|piece))\b/i.test(message)) {
    const q = extractQuery(message, /\b(turn|into|an?|essay|draft|article|post|write|piece|from)\b/gi);
    const found = await callTool("search_and_recall", { query: q || undefined, limit: 4 }, (ok, d) =>
      ok ? `Gathered ${unwrap<{ returnedCount?: number }>(d).returnedCount ?? 0} source seed(s)` : "Search failed",
    );
    const matches = unwrap<{ ideas?: Array<{ id: string; title: string }> }>(found.data).ideas ?? [];
    const linkedIds = Array.from(new Set([...(input.focusedIdeaId ? [input.focusedIdeaId] : []), ...matches.map((m) => m.id)])).slice(0, 4);
    for (const id of linkedIds) affectedIdeaIds.add(id);
    const draftTitle = matches[0] ? `Essay Draft: ${matches[0].title.slice(0, 48)}` : q ? `Essay Draft: ${q}` : "Garden Essay Draft";
    const created = await callTool(
      "manage_draft",
      { action: "create", title: draftTitle, purpose: "Synthesize living garden seeds", audience: "Curious readers", tone: "Warm & grounded", form: "Essay", linked_idea_ids: linkedIds },
      (ok, d) => (ok ? `Created draft ${(d as { draftId?: string }).draftId} (${(d as { blockCount?: number }).blockCount ?? 0} blocks)` : "Draft failed"),
    );
    const dd = created.data as { draftId?: string; blockCount?: number };
    reply = `${voice.lead} Assembled a block-provenance draft **${draftTitle}** (\`${dd.draftId ?? "draft"}\`, ${dd.blockCount ?? 0} blocks) anchored to ${linkedIds.length} living seed(s).`;
    suggestedFollowUps = ["What did I think about curiosity?", "What should I revisit today?"];
  } else if (/\b(remind\s+me|schedule\s+(a\s+)?reminder|what\s+should\s+i\s+revisit|daily\s+dew|morning\s+dew|review\s+queue|revisit)\b/i.test(message)) {
    if (/\b(remind\s+me|schedule\s+(a\s+)?reminder)\b/i.test(message)) {
      const q = extractQuery(message, /\b(remind|schedule|reminder|tomorrow|next\s+week|in\s+\d+\s+days?|to|revisit|check)\b/gi);
      const target = await resolveTarget(q);
      if (!target || target.blockedPrivate) {
        reply = target?.blockedPrivate
          ? `${voice.lead} That focused plant is in your **Private Greenhouse**, so I cannot read or schedule reminders for it over MCP.`
          : `${voice.lead} Which seed should I remind you about? Focus an open plant or mention a keyword from its title.`;
      } else {
        affectedIdeaIds.add(target.id);
        const due = computeDueIso(message);
        const sched = await callTool(
          "manage_reviews",
          { action: "schedule_reminder", idea_id: target.id, due_at: due.iso, timezone: "America/New_York", reason: `Gardener reminder (${due.label}): revisit '${target.title}'` },
          (ok, d) => (ok ? `Scheduled reminder ${(d as { reviewId?: string }).reviewId} (${due.label})` : "Schedule failed"),
        );
        reply = `${voice.lead} Scheduled a gentle Morning Dew reminder (\`${(sched.data as { reviewId?: string }).reviewId ?? "review"}\`) for **${target.title}** ${due.label} — zero guilt badges.`;
      }
      suggestedFollowUps = ["What should I revisit today?", "Water this idea"];
    } else {
      const qRes = await callTool("manage_reviews", { action: "get_queue" }, (ok, d) =>
        ok ? `Loaded Daily Dew queue (${unwrap<{ candidates?: unknown[] }>(d).candidates?.length ?? 0} candidate(s))` : "Queue failed",
      );
      const qData = unwrap<{
        candidates?: Array<{ idea: { id: string; title: string }; reasonWhisper: string }>;
        crossPollination?: { leftIdea: { title: string }; rightIdea: { title: string }; bridgePrompt: string } | null;
      }>(qRes.data);
      const cands = qData.candidates ?? [];
      for (const c of cands) affectedIdeaIds.add(c.idea.id);
      const lines = cands.map((c, idx) => `${idx + 1}. **${c.idea.title}** — ${c.reasonWhisper}`);
      const cp = qData.crossPollination ? `\n\n**Cross-Pollination Spark:** *${qData.crossPollination.leftIdea.title}* × *${qData.crossPollination.rightIdea.title}* — ${qData.crossPollination.bridgePrompt}` : "";
      reply = cands.length ? `${voice.lead} Today's capped anti-guilt Daily Dew queue:\n${lines.join("\n")}${cp}` : `${voice.lead} Your Daily Dew queue is calm — no overdue guilt here!${cp}`;
      suggestedFollowUps = cands[0] ? [`Water ${cands[0].idea.title}`, `Run a pre-mortem on ${cands[0].idea.title}`] : ["Plant a new thought"];
    }
  } else if (/\b(water|tend|adopt|nourish|hydrate)\b/i.test(message) && question && !/^(?:please\s+)?(?:can|could|would|will)\s+you\b/i.test(message)) {
    // "Should I drink more water?" is a question, not a request to water a seed.
    reply = `${voice.lead} That sounds like a question, so I didn't water or change anything. To tend a seed, say "Water <seed name>"; to log a drink, say "Drank 500ml water".`;
    suggestedFollowUps = ["How is my vitality?", "What should I revisit today?"];
  } else if (/\b(water|tend|adopt|nourish|hydrate)\b/i.test(message)) {
    const wantsAdopt = /\badopt\b/i.test(message);
    const q = extractQuery(message, /\b(water|tend|adopt|nourish|hydrate|provisional|ai|sprout|branch)\b/gi);
    const target = await resolveTarget(q, wantsAdopt ? "ai_provisional" : "all");
    if (!target || target.blockedPrivate) {
      reply = target?.blockedPrivate
        ? `${voice.lead} That focused plant lives inside your **Private Greenhouse**, so I won't touch it over MCP — water it directly on the meadow!`
        : `${voice.lead} I couldn't find a matching plant to ${wantsAdopt ? "adopt" : "water"}. Name a keyword or focus an open plant!`;
      suggestedFollowUps = ["Search my garden", "Plant a new seed"];
    } else {
      affectedIdeaIds.add(target.id);
      const res = await callTool(
        "water_idea",
        { idea_id: target.id, tending_note: wantsAdopt ? "Adopted into solid ink via Gardener" : undefined },
        (ok, d) => (ok ? unwrap<{ reward?: { celebrationText?: string } }>(d).reward?.celebrationText ?? `Watered '${target.title}'` : "Watering failed"),
        wantsAdopt ? HUMAN_ACTOR : mcpActor,
      );
      const wd = unwrap<{ previousStage?: string; newStage?: string; leveledUp?: boolean; adoptedProvisional?: boolean; reward?: { celebrationText?: string } }>(res.data);
      const milestone = wd.adoptedProvisional
        ? `✨ Adopted provisional AI sprout **${target.title}** into solid ink!`
        : wd.leveledUp
          ? `🌱 **${target.title}** leveled up from **${wd.previousStage}** → **${wd.newStage}**!`
          : `💧 Watered and refreshed **${target.title}** (flourishing at **${wd.newStage ?? "sprout"}**).`;
      reply = `${voice.lead} ${milestone}${wd.reward?.celebrationText ? ` (${wd.reward.celebrationText})` : ""}`;
      suggestedFollowUps = [`Create a counterargument for ${target.title}`, `Run a pre-mortem on ${target.title}`];
    }
  } else if (/\b(what\s+did\s+i\s+think|what\s+do\s+i\s+have|find\b|search\b|recall\b|show\s+me\b|look\s+up\b|remember\b)\b/i.test(message)) {
    const humanOnly = /\b(what\s+did\s+i\s+think|my\s+own|i\s+wrote|i\s+said)\b/i.test(message);
    const q = extractQuery(message, /\b(what\s+did\s+i\s+think|what\s+do\s+i\s+have|find|search|recall|show|look\s+up|remember|my\s+own|ideas|seeds|notes)\b/gi);
    const res = await callTool("search_and_recall", { query: q || undefined, authorship: humanOnly ? "human" : "all", limit: 6 }, (ok, d) =>
      ok ? `Recalled ${unwrap<{ returnedCount?: number }>(d).returnedCount ?? 0} ${humanOnly ? "human-authored " : ""}seed(s)` : "Recall failed",
    );
    const list = unwrap<{ ideas?: Array<{ id: string; title: string; verbatimExcerpt: string; growthStage: string; authorship: string }> }>(res.data).ideas ?? [];
    for (const item of list) affectedIdeaIds.add(item.id);
    if (list.length === 0) {
      reply = `${voice.lead} I searched your authorized garden${humanOnly ? " (human-authored seeds only)" : ""}${q ? ` for "${q}"` : ""} and found **0 stored matches**. I won't invent memories that aren't planted — want to save this thought?`;
      suggestedFollowUps = [q ? `Plant: ${q}` : "Plant a new thought", "What should I revisit today?"];
    } else {
      const bullets = list.slice(0, 4).map((i) => `- **${i.title}** (\`${i.growthStage}\`, \`${i.authorship}\`): "${i.verbatimExcerpt.slice(0, 120)}${i.verbatimExcerpt.length > 120 ? "…" : ""}"`);
      reply = `${voice.lead} Found **${list.length}** stored ${humanOnly ? "human-authored " : ""}seed(s)${q ? ` matching "${q}"` : ""}:\n${bullets.join("\n")}`;
      suggestedFollowUps = [`Water ${list[0].title}`, `Run a pre-mortem on ${list[0].title}`];
    }
  } else if (!question && (/\b(plant|save|capture|jot|log|note|record|split)\b/i.test(message) || /^(i\s+was\s+thinking|thought:|idea:|what\s+if\b)/i.test(message))) {
    const cleaned = message.replace(/^(please\s+)?(plant|save|capture|jot\s+down|log|record|split)(\s+this|\s+these|\s+idea|\s+seed|\s+thought)?\s*[:\-–—]?\s*/i, "").trim() || message;
    const autoSplit = /\bsplit\b/i.test(message) || /\n/.test(cleaned) || /(?:^|\s)[12]\.\s+/.test(cleaned);
    const res = await callTool("capture_ideas", { raw_text: cleaned, auto_split: autoSplit }, (ok, d) =>
      ok ? `Captured ${(d as { ideas?: unknown[] }).ideas?.length ?? 0} seed(s)${autoSplit ? " (auto-split)" : ""}` : "Capture failed",
    );
    const cd = res.data as { ideas?: Array<{ id: string; title: string }>; deduplicated?: boolean };
    const saved = cd.ideas ?? [];
    for (const s of saved) affectedIdeaIds.add(s.id);
    reply = `${voice.lead} ${cd.deduplicated ? "Already safely planted:" : `Planted ${saved.length} seed(s) verbatim:`} ${saved.map((s) => `**${s.title}** (\`${s.id}\`)`).join(", ")}. Next step: water it with a question or ask Bramble for a Weather Pre-Mortem!`;
    suggestedFollowUps = saved[0] ? [`Water ${saved[0].title}`, `Run a pre-mortem on ${saved[0].title}`] : ["What should I revisit today?"];
  } else {
    const res = await callTool("search_and_recall", { limit: 5 }, (ok, d) =>
      ok ? `Surveyed garden (${unwrap<{ totalMatches?: number }>(d).totalMatches ?? 0} authorized seed(s))` : "Survey failed",
    );
    const sd = unwrap<{ totalMatches?: number; ideas?: Array<{ id: string; title: string; growthStage: string }> }>(res.data);
    const recent = (sd.ideas ?? []).slice(0, 3).map((i) => `**${i.title}** (\`${i.growthStage}\`)`).join(" · ");
    reply = `${voice.lead} ${companion.tagline}\n\nYour authorized meadow holds **${sd.totalMatches ?? 0} living seed(s)**${recent ? ` — including ${recent}` : ""}. Ask me to **plant**, **water**, **search**, grow a **counterargument**, run a **pre-mortem**, check **Daily Dew**, read the Sanctuary **weather**, **simulate** where you are heading, **draft** an essay, **link** two notes, **log** a meal, **practise Lantern Pier** by voice, or test **Garden Gate** protection. ${voice.closer}`;
    suggestedFollowUps = ["What did I think about curiosity?", "What should I revisit today?", "Run a pre-mortem on my curiosity seed", "Delete my curiosity seed (test Garden Gate)"];
  }

  const byokSuffix = allowByok ? await tryByokNote(message, companion.name, input.byok) : "";
  return { companionId, reply: `${reply}${byokSuffix}`, mcpTraces, affectedIdeaIds: Array.from(affectedIdeaIds), suggestedFollowUps, wallet: await service.getWallet() };
}
