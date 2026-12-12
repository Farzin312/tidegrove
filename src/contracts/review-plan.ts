import type { Pace, ReviewPreference, Skill, StarProfile } from "./starfall";

export type { ReviewPreference } from "./starfall";

function suggestion(skill: Skill | undefined, preference: ReviewPreference): { pace: Pace; reason: string } {
  if (preference === "rest") return { pace: "adaptive", reason: "Reminders are off. You can still play and earn XP on schedule." };
  if (preference === "support") return { pace: "foundation", reason: "Start with the basics. Future reviews stay one or two days apart." };
  const last = skill?.recent?.at(-1);
  if (last === "miss") return { pace: "adaptive", reason: "Try a smaller step after the last miss." };
  if (last === "guided") return { pace: "adaptive", reason: "Try the same level again without the hint." };
  if (preference === "stretch") return { pace: "synthesis", reason: "Try a harder problem. You can step back at any time." };
  if (skill && skill.interval >= 4) return { pace: "adaptive", reason: "You’ve remembered this over several days. Try it from memory." };
  return { pace: "adaptive", reason: "Two solves in a row without hints move you up when possible." };
}

/** Ready means a reminder is due. Rest hides reminders without changing the reward clock. */
export function reviewPlan(profile: StarProfile, topic: string, now: number) {
  const skill = profile.skills[topic];
  const preference = profile.reviewPreferences?.[topic] ?? "adaptive";
  const nextAt = skill?.due ?? null;
  const due = nextAt !== null && nextAt <= now;
  const scheduled = due && !!skill?.wins && skill.interval > 0;
  const bonus = !skill?.wins ? 100 : scheduled ? 25 : 0;
  const nextInterval = skill?.interval ? Math.min(preference === "support" ? 2 : 30, skill.interval * 2) : 1;
  return { preference, ...suggestion(skill, preference), ready: due && preference !== "rest", nextAt, bonus, scheduled, nextInterval };
}

/** Give recent difficulties a head start, bounded so older reviews always get a turn. */
export function reviewQueue(profile: StarProfile, itinerary: string[], now: number) {
  const queue: Array<{ topic: string; priority: number }> = [];
  for (const topic of itinerary) {
    const skill = profile.skills[topic];
    if (!skill || !reviewPlan(profile, topic, now).ready) continue;
    const recent = skill.recent?.slice(-3);
    const days = recent?.includes("miss") ? 3 : recent?.includes("guided") ? 2 : skill.interval < 4 ? 1 : 0;
    queue.push({ topic, priority: skill.due - days * 86_400_000 });
  }
  return queue.sort((a, b) => a.priority - b.priority).map(item => item.topic);
}
