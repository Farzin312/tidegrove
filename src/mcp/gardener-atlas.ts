import type { AtlasVoiceTopic, PracticeTopic } from "@/contracts/spoken-study";
import type { GardenerCallTool, PracticeIntent, PracticeOutcome } from "./gardener-practice";

export type AtlasIntent =
  | { kind: "atlas"; search: string; mode: "find" | "start" | "restart" }
  | { kind: "next" };

/** Require an explicit study request. A note mentioning an Atlas topic is still a note. */
export function parseAtlasIntent(text: string): AtlasIntent | null {
  if (/^(?:start|practi[cs]e) (?:my |the )?next (?:skill|lesson|review)$/.test(text)) return { kind: "next" };
  const request = text.match(/^(find|search|practi[cs]e|start|restart(?: practice)?(?: on)?) (?:the )?(?:learning )?atlas\b(?: lessons?(?= |$))?(?: (?:for|on)\b|:)?\s*(.*)$/);
  if (!request) return null;
  const action = request[1];
  const mode = action === "search" || action === "find" ? "find" : action.startsWith("restart") ? "restart" : "start";
  return { kind: "atlas", mode, search: request[2].trim() };
}

interface Search {
  matches: { topic: AtlasVoiceTopic; title: string }[];
  say: string;
}

type Start = Extract<PracticeIntent, { kind: "start" }>;
type Result = { start: Start } | { response: PracticeOutcome };

export async function resolveAtlasIntent(intent: AtlasIntent, call: GardenerCallTool): Promise<Result> {
  const response = (reply: string, suggestedFollowUps: string[] = []): Result => ({ response: { reply, suggestedFollowUps } });
  if (intent.kind === "next") {
    const plan = await call("get_study_plan", {}, ok => ok ? "Read your next skill" : "Study plan unavailable");
    if (!plan.ok) return response("I couldn’t open your study plan.");
    const { practiceTopic } = (plan.data as { data: { practiceTopic?: PracticeTopic } }).data;
    if (!practiceTopic) return response("Your path is clear. Pick a skill or ask me to find a lesson.", ["Find Atlas light"]);
    return { start: { kind: "start", topic: practiceTopic, restart: false } };
  }
  if (!intent.search) {
    return response("Which subject would you like to explore? You can also ask for a few words from a lesson title.",
      ["Find Atlas sound", "Find Atlas energy", "Find Atlas computers", "Practise my next lesson"]);
  }
  if (intent.search.length > 140) {
    return response("Name a topic with a few words, for example “Find Atlas sound”.", ["Find Atlas sound", "Practise my next lesson"]);
  }
  const result = await call("get_spoken_lesson", { search: intent.search },
    ok => ok ? "Searched Atlas lesson titles" : "Atlas search unavailable");
  if (!result.ok) return response("I couldn’t search the Atlas. Please try again.");
  const { matches, say } = result.data as Search;
  if (matches.length !== 1 || intent.mode === "find") {
    const verb = intent.mode === "restart" ? "Restart Atlas " : "Practise Atlas ";
    return response(matches.length === 1 ? "I found this lesson. " + matches[0].title : say,
      matches.map(match => verb + match.title));
  }
  return { start: { kind: "start", topic: matches[0].topic, restart: intent.mode === "restart" } };
}
