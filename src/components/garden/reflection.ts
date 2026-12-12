/**
 * Reflections are ordinary private plants: tagged so they can be found again, always under the greenhouse
 * cloche, and prompted only by open questions about ideas and attention.
 */
import type { IdeaSummaryView } from "@/contracts/types";

/** The tag that lets reflections be found again from the beds. */
export const REFLECTION_TAG = "reflection";
export const isReflection = (idea: Pick<IdeaSummaryView, "tags">) => idea.tags.includes(REFLECTION_TAG);

/** The same private flags the Seed Pouch cloche uses: kept from AI clients, embeddings and daily resurfacing. */
export const REFLECTION_PRIVACY = { clientReadable: false, embeddable: false, resurfaceable: false } as const;

/** Open questions about ideas and attention: never about mood scores, bodies, food or performance. */
export const REFLECTION_QUESTIONS = [
  "Which thought kept coming back to you lately?",
  "What are you curious about right now?",
  "Which two ideas might belong together?",
  "What would you like to give more time to?",
  "What surprised you recently?",
  "What idea are you ready to let rest for a while?",
  "What changed your mind, even a little?",
] as const;

/** The capture body for one reflection (the idempotency key is added by the seed receipt). */
export function reflectionPayload(words: string, question: string) {
  return {
    items: [{ verbatimText: words.trim(), tags: [REFLECTION_TAG], openQuestions: [question], privacy: REFLECTION_PRIVACY }],
    autoSplit: false,
    fidelity: "typed" as const,
    privacy: REFLECTION_PRIVACY,
  };
}
