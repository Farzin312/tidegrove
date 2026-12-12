import type { WayfarerFamiliar } from "@/contracts/avatar";
import { viewerScope } from "@/components/shell/garden-session";

/** Four stops in one short walk. Every stop stays open, so nobody has to repeat one to reach another. */
export const STOPS = ["explore", "why", "example", "turn"] as const;
export type Stop = typeof STOPS[number];
export const stopLabels: Record<Stop, string> = { explore: "Explore", why: "Why", example: "Example", turn: "Your turn" };

export const voices: Record<WayfarerFamiliar, Record<Stop, string>> = {
  barnaby: {
    explore: "Try it first. I’d like to hear what you notice.",
    why: "This is the part I wish somebody had told me sooner.",
    example: "Watch me do one. Stop me whenever you like.",
    turn: "Your hands on the rope now. I’m right beside you.",
  },
  pip: {
    explore: "Go on, touch it. Nothing here can break.",
    why: "Here’s why it grows that way.",
    example: "I’ll show you the first step. Watch my hands.",
    turn: "Now you finish this one. Muddy attempts are welcome.",
  },
  bramble: {
    explore: "Try it before I explain. I’d like to know what you see.",
    why: "I trust a rule more once I know the reason.",
    example: "I’ll show my working. Check it for me.",
    turn: "The last step is yours. Take as long as you want.",
  },
  sproutling: {
    explore: "Let’s poke it and see what happens.",
    why: "Oh! So that’s why.",
    example: "Let’s walk through one together.",
    turn: "You try. I’ll hold the light.",
  },
};

const memoryKey = "asterweave.lessons.v1";

function recall(): string[] {
  try {
    const state = JSON.parse(sessionStorage.getItem(memoryKey) ?? "null");
    const saved: unknown = state?.scope === viewerScope() ? state?.folded : null;
    return Array.isArray(saved) ? saved.filter(item => typeof item === "string") : [];
  } catch { return []; }
}

/** A finished or skipped lesson stays folded on the next visit. It can always be opened by hand. */
export const lessonSeen = (id: string) => recall().includes(id);

export function rememberLesson(id: string) {
  const seen = recall();
  if (seen.includes(id)) return;
  try { sessionStorage.setItem(memoryKey, JSON.stringify({ scope: viewerScope(), folded: [...seen, id].slice(-600) })); } catch { /* This visit only. */ }
}
