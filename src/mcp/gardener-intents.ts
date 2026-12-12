/**
 * Deterministic intent helpers for the first-party Gardener: explicit vitality logging (meals,
 * water, sleep, training), a general-question guard that keeps questions from becoming captures
 * or logs, and explicit note linking resolved through real MCP tools (never guessed).
 */
import type { GardenerCallTool } from "./gardener-practice";

export type VitalityCategory = "fuel" | "training" | "hydration" | "sleep" | "mindfulness";

export interface VitalityLogIntent {
  category: VitalityCategory;
  title: string;
  amount_label: string;
  metric_value?: number;
  metric_unit?: string;
}

const MEAL = "(breakfast|brunch|lunch|dinner|supper|snack|meal|dessert)";
const MEAL_MOD = "(?:(?:morning|afternoon|evening|late|quick|big|small|light|post-workout|pre-workout)\\s+)?";
const DET = "(?:(?:my|a|an|the|today's|this|some)\\s+)?";
const LOG_VERB = "(?:log|record|track|add)";
const AMOUNT_LABEL: Record<VitalityCategory, string> = {
  fuel: "Tidemark fuel", training: "Tidemark session", hydration: "Daily ritual", sleep: "Daily ritual", mindfulness: "Daily ritual",
};
const CATEGORY_WORDS: Array<[VitalityCategory, RegExp]> = [
  ["hydration", /\b(water|hydrat\w*|drank|drinks?|\d+\s*ml|litres?|liters?)\b/],
  ["sleep", /\b(slept|sleep|nap)\b/],
  ["training", /\b(workout|trained|training|lifted|lifting|cardio|run|ran|jog\w*|walk(?:ed)?|gym|strength|yoga|swim\w*|cycl\w*|ride|rode|steps|stretch\w*|pilates|hike|hiked)\b/],
  ["fuel", /\b(protein|meal|calories|kcal|food|fuel|ate|snack|breakfast|brunch|lunch|dinner|supper|dessert|salad|soup)\b/],
  ["mindfulness", /\b(meditat\w*|breath\w*|journal\w*|mindful\w*|gratitude)\b/],
];
const NOT_A_RITUAL = /\b(idea|ideas|thought|thoughts|seed|seeds|note|notes|insight|reminder)\b/;

function politeStrip(message: string): string {
  let text = message.replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
  for (let pass = 0; pass < 3; pass++) {
    text = text
      .replace(/^(?:hey|hi|ok|okay)\s+(?:sproutling|bramble|pip|barnaby)\b[\s,]*/i, "")
      .replace(/^(?:please|can\s+you|could\s+you|would\s+you|will\s+you|i'd\s+like\s+to|i\s+want\s+to)\s+/i, "")
      .replace(/[\s,]*please$/i, "")
      .replace(/[\s.!?]+$/, "")
      .trim();
  }
  return text;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function parseMetric(text: string): Pick<VitalityLogIntent, "metric_value" | "metric_unit"> {
  const m = text.match(/(\d+(?:\.\d+)?)\s*(g|grams?|kcal|cal(?:ories)?|ml|l|litres?|liters?|min(?:ute)?s?|h(?:ours?|rs?)?|km|mi(?:les)?|steps|glass(?:es)?|cups?)\b/i);
  if (!m) return {};
  const value = Number(m[1]);
  if (!Number.isFinite(value)) return {};
  const raw = m[2].toLowerCase();
  const unit = /^g|^gram/.test(raw) ? "g" : /^(kcal|cal)/.test(raw) ? "kcal" : raw === "ml" ? "ml" : /^(l|litre|liter)/.test(raw) ? "l"
    : /^min/.test(raw) ? "min" : /^h/.test(raw) ? "h" : raw === "km" ? "km" : /^mi/.test(raw) ? "mi" : /^glass/.test(raw) ? "glasses" : /^cup/.test(raw) ? "cups" : raw;
  return { metric_value: value, metric_unit: unit };
}

function meal(mealWord: string, food: string | undefined): VitalityLogIntent {
  const what = (food ?? "").replace(/^(?:of|was|with|:|-|—|–)\s*/i, "").trim();
  const title = (what ? `${cap(mealWord.toLowerCase())}: ${what}` : cap(mealWord.toLowerCase())).slice(0, 160);
  return { category: "fuel", title, amount_label: AMOUNT_LABEL.fuel, ...parseMetric(what) };
}

/**
 * Explicit ritual logs only: "Log my lunch of lentil soup", "I had lentil soup for lunch",
 * "Log 45g protein meal", "Drank 500ml water", "Log 40 min strength workout". Questions,
 * "Log: …" capture syntax and ideas/notes return null so they never become a vitality log.
 */
export function parseVitalityLog(message: string): VitalityLogIntent | null {
  if (/^\s*(?:log|record|track)\s*[:\-–—]/i.test(message)) return null; // explicit capture syntax
  const text = politeStrip(message);
  if (!text || text.length > 200) return null;
  const lower = text.toLowerCase();
  if (NOT_A_RITUAL.test(lower)) return null;

  const rx = (source: string) => text.match(new RegExp(source, "i"));
  let m = rx(`^${LOG_VERB}\\s+${DET}(.+?)\\s+(?:for|at|as)\\s+(?:my\\s+|a\\s+)?${MEAL}$`);
  if (m) return meal(m[2], m[1]);
  m = rx(`^${LOG_VERB}\\s+${DET}${MEAL_MOD}${MEAL}\\b\\s*(.*)$`);
  if (m) return meal(m[1], m[2]);
  m = rx(`^(?:i\\s+)?(?:just\\s+)?(?:had|ate)\\s+(?:a\\s+|an\\s+|some\\s+|my\\s+)?(.+?)\\s+for\\s+(?:my\\s+|a\\s+)?${MEAL}$`);
  if (m) return meal(m[2], m[1]);
  m = rx(`^(?:i\\s+)?(?:just\\s+)?(?:had|ate|finished)\\s+(?:my\\s+|a\\s+|an\\s+)?${MEAL_MOD}${MEAL}\\b\\s*(.*)$`);
  if (m) return meal(m[1], m[2]);

  m = rx(`^(?:i\\s+)?(?:just\\s+)?drank\\s+(.+)$`);
  if (m) return { category: "hydration", title: cap(text).slice(0, 160), amount_label: AMOUNT_LABEL.hydration, ...parseMetric(m[1]) };

  m = rx(`^${LOG_VERB}\\s+${DET}(.+)$`);
  if (m) {
    const rest = m[1];
    const category = CATEGORY_WORDS.find(([, re]) => re.test(rest.toLowerCase()))?.[0];
    if (!category) return null;
    return { category, title: cap(rest).slice(0, 160), amount_label: AMOUNT_LABEL[category], ...parseMetric(rest) };
  }
  return null;
}

/**
 * True for general questions ("How much protein is in lentil soup?", "Should I log my sleep?") that
 * must not create a capture or a ritual log. Polite commands ("Can you save this: …") and the
 * capture openers "What if…", "I was thinking…" stay capturable.
 */
export function isGeneralQuestion(message: string): boolean {
  const m = message.replace(/[’‘]/g, "'").trim().toLowerCase();
  if (/^(?:what\s+if\b|i\s+was\s+thinking|thought:|idea:)/.test(m)) return false;
  if (/^(?:please\s+)?(?:can|could|would|will)\s+you\s+(?:please\s+)?(?:plant|save|capture|jot|note|record|log|track|add|remember)\b/.test(m)) return false;
  return /\?\s*$/.test(m)
    || /^(?:how|what|what's|whats|why|when|where|which|who|whom|whose|should|shall|can|could|would|will|is|are|am|was|were|do|does|did|have|has)\b/.test(m);
}

// ---------------------------------------------------------------------------
// Explicit linking of known notes
// ---------------------------------------------------------------------------

export type LinkRelation = "relates_to" | "contradicts" | "derived_from";
export interface LinkIntent { from: string; to: string; relation: LinkRelation }

const QUOTED_LINK = /^(?:please\s+)?(?:link|connect)\s+["“'‘]([^"”'’]+)["”'’]\s+(?:to|with|and)\s+["“'‘]([^"”'’]+)["”'’](?:\s+as\s+(.+))?$/i;
const PLAIN_LINK = /^(?:please\s+)?(?:link|connect)\s+(.+?)\s+(?:to|with|and)\s+(.+?)(?:\s+as\s+(related|relates?\s+to|contradict\w*|counter\w*|derived(?:\s+from)?|builds?\s+on|an?\s+\w+))?$/i;

function relationOf(word: string | undefined): LinkRelation {
  if (!word) return "relates_to";
  if (/contradict|counter|against|opposite/i.test(word)) return "contradicts";
  if (/derived|builds?\s+on|offshoot|follow/i.test(word)) return "derived_from";
  return "relates_to";
}

/** "Link <A> to <B>", "Connect \"A\" with \"B\" as contradicting", "Link this to idea_x". */
export function parseLinkIntent(message: string): LinkIntent | null {
  const text = message.replace(/\s+/g, " ").trim().replace(/[.!]+$/, "");
  const m = text.match(QUOTED_LINK) ?? text.match(PLAIN_LINK);
  if (!m) return null;
  const from = m[1].trim();
  const to = m[2].trim();
  if (!from || !to || from.length > 160 || to.length > 160) return null;
  return { from, to, relation: relationOf(m[3]) };
}

type Resolved =
  | { ok: true; id: string; title: string }
  | { ok: false; reason: "private_or_missing" | "missing" | "ambiguous" | "no_focus"; ref: string; candidates?: Array<{ id: string; title: string }> };

const THIS_REF = /^(?:this|it|this\s+(?:one|note|seed|idea|plant|thought)|the\s+(?:focused|selected)\s+(?:note|seed|idea|plant))$/i;
const ID_REF = /^idea_[A-Za-z0-9_-]{2,80}$/;

function unwrap<T>(payload: unknown): T {
  return (payload && typeof payload === "object" && "data" in payload ? (payload as { data: T }).data : payload ?? {}) as T;
}

const norm = (s: string) => s.toLowerCase().replace(/^(?:my|the|a|an)\s+/, "").replace(/\s+(?:note|seed|idea|thought)$/, "").replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();

async function resolveNote(ref: string, callTool: GardenerCallTool, focusedIdeaId: string | null | undefined): Promise<Resolved> {
  const inspect = async (id: string): Promise<Resolved> => {
    const res = await callTool("inspect_idea", { idea_id: id }, (ok) => (ok ? `Inspected ${id}` : `${id} unavailable (missing or Private Greenhouse)`));
    const idea = res.ok ? unwrap<{ idea?: { id: string; title: string } }>(res.data).idea : undefined;
    return idea ? { ok: true, id: idea.id, title: idea.title } : { ok: false, reason: "private_or_missing", ref: id };
  };
  if (THIS_REF.test(ref)) return focusedIdeaId ? inspect(focusedIdeaId) : { ok: false, reason: "no_focus", ref };
  if (ID_REF.test(ref)) return inspect(ref);

  const wanted = norm(ref);
  const res = await callTool("search_and_recall", { query: ref, limit: 5 }, (ok, d) =>
    ok ? `Looked up "${ref}" (${unwrap<{ returnedCount?: number }>(d).returnedCount ?? 0} match(es))` : "Lookup failed",
  );
  const list = res.ok ? unwrap<{ ideas?: Array<{ id: string; title: string; verbatimExcerpt?: string }> }>(res.data).ideas ?? [] : [];
  const pick = (hits: typeof list): Resolved | null => (hits.length === 1 ? { ok: true, id: hits[0].id, title: hits[0].title } : null);
  const exact = list.filter((i) => norm(i.title) === wanted);
  if (exact.length) return pick(exact) ?? { ok: false, reason: "ambiguous", ref, candidates: exact.slice(0, 3) };
  const contains = wanted ? list.filter((i) => norm(i.title).includes(wanted)) : [];
  if (contains.length) return pick(contains) ?? { ok: false, reason: "ambiguous", ref, candidates: contains.slice(0, 3) };
  // A single loose hit counts only when every meaningful word of the reference appears in it.
  const terms = wanted.split(" ").filter((t) => t.length >= 3);
  if (list.length === 1 && terms.length && terms.every((t) => norm(`${list[0].title} ${list[0].verbatimExcerpt ?? ""}`).includes(t))) {
    return { ok: true, id: list[0].id, title: list[0].title };
  }
  return list.length ? { ok: false, reason: "ambiguous", ref, candidates: list.slice(0, 3) } : { ok: false, reason: "missing", ref };
}

function explainUnresolved(r: Extract<Resolved, { ok: false }>): string {
  if (r.reason === "no_focus") return `I don't know which note "${r.ref}" means — focus a plant in the meadow first, or name it.`;
  if (r.reason === "private_or_missing") return `\`${r.ref}\` isn't available to the Gardener (missing, or sealed in your Private Greenhouse).`;
  if (r.reason === "missing") return `I couldn't find a note matching "${r.ref}".`;
  const options = (r.candidates ?? []).map((c) => `**${c.title}** (\`${c.id}\`)`).join(", ");
  return `"${r.ref}" could mean several notes: ${options}. Use the exact title in quotes or its id.`;
}

export interface LinkOutcome { reply: string; suggestedFollowUps: string[]; affectedIdeaIds: string[] }

/** Links two known notes via `branch_and_link` (mode "link") only when both resolve unambiguously. */
export async function runLinkIntent(intent: LinkIntent, callTool: GardenerCallTool, focusedIdeaId?: string | null): Promise<LinkOutcome> {
  const from = await resolveNote(intent.from, callTool, focusedIdeaId);
  const to = await resolveNote(intent.to, callTool, focusedIdeaId);
  const problems = [from, to].filter((r): r is Extract<Resolved, { ok: false }> => !r.ok);
  if (problems.length || !from.ok || !to.ok) {
    return {
      reply: `Nothing was linked. ${problems.map(explainUnresolved).join(" ")} Try: Link "First note title" to "Second note title".`,
      suggestedFollowUps: ["Search my garden"],
      affectedIdeaIds: [],
    };
  }
  if (from.id === to.id) {
    return { reply: `Nothing was linked — "${intent.from}" and "${intent.to}" are the same note.`, suggestedFollowUps: ["Search my garden"], affectedIdeaIds: [from.id] };
  }
  const res = await callTool(
    "branch_and_link",
    { mode: "link", parent_or_from_id: from.id, to_idea_id: to.id, relation_type: intent.relation, rationale: "Linked on explicit request in Gardener chat" },
    (ok, d) => (ok ? `Linked ${from.id} → ${to.id} (${intent.relation})` : `Link refused (${(d as { error?: string }).error ?? "error"})`),
  );
  if (!res.ok) {
    return { reply: `The link was refused: ${(res.data as { message?: string }).message ?? "unknown error"}.`, suggestedFollowUps: ["Search my garden"], affectedIdeaIds: [] };
  }
  const edge = unwrap<{ edge?: { status?: string } }>(res.data).edge;
  const pending = edge?.status === "suggested" ? " It's marked *suggested* until you confirm it in the meadow." : "";
  return {
    reply: `Linked **${from.title}** → **${to.title}** as \`${intent.relation}\`.${pending}`,
    suggestedFollowUps: [`Water ${from.title}`, `Run a pre-mortem on ${to.title}`],
    affectedIdeaIds: [from.id, to.id],
  };
}
