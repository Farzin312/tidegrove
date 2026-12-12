import type { WayfarerProfile } from "./avatar";
import type { StarProfile } from "./starfall";

/** One place, two checkpoints. Outcomes and abilities derive from wins, never page visits. */
export const LANTERN_PIER = [
  {
    id: "pier", title: "One bell too many", skill: "Addition and subtraction", npc: "barnaby", foe: "wisp", enemy: "Lantern Wisp",
    art: "pier",
    story: "At dusk I ring once for every boat that comes home. Last night, after I’d put the rope away, somebody rang back. A leaf opened on the Remembering Tree. Count the lanterns with me. I daren’t do it alone.",
    outcome: "A light moves against the tide. Barnaby opens the ferry ledger. For eleven winters somebody has paid for the same empty seat. The passenger’s name is Nell.",
    lesson: "Join two groups by adding. Count what is missing by subtracting. If 9 lights belong on the pier and 4 shine, 9 − 4 = 5 need light. Check by putting the pieces back together. 4 + 5 = 9.",
  },
  {
    id: "keeper", title: "The seat by the window", skill: "Missing numbers and checking a rule", npc: "barnaby", foe: "keeper", enemy: "The Bellkeeper",
    art: "ledger",
    story: "It was me. I’ve bought my sister a ticket every winter. Last night I couldn’t bear to do it again. Now the old bell won’t let the boat leave. Will you help me keep her seat?",
    outcome: "The Bellkeeper opens a little brass hand. In it lies a ticket, warm as a cup of tea. Far out on the lake a lantern answers, once. Barnaby lets himself cry.",
    lesson: "A ferry needs a seat for every traveller and one for Nell. For 8 seats and 5 travellers, 8 − 5 − 1 leaves 2 places to offer. Check the count backwards. 2 + 1 + 5 fills all 8 seats.",
  },
] as const;

export const PIER_REPLIES = [
  { label: "Ring for her", response: "Barnaby puts your hand on the rope. His paw stays over yours for the whole of the first note.",
    ending: "The answering note is a little flat. He laughs through his tears. “She always did that to annoy me.”" },
  { label: "Sit beside him", response: "You sit on the cold boards. After a while he leans against your shoulder. Together you hear the tiny click of a latch inside the bell.",
    ending: "You stay until your sleeves are damp. At last he says, “I was so afraid you’d tell me to let her go.”" },
] as const;

export const PIER_ORIGINS = {
  promise: "On the back of your brother’s drawing, Barnaby sketches a bench wide enough for two.",
  repair: "The nick on the ticket matches the notch in your teacher’s key. She kept a seat for Nell too.",
  wonder: "Barnaby signs his name under the last entry in your notebook. Now there are two witnesses.",
} satisfies Record<NonNullable<WayfarerProfile["origin"]>, string>;

export function pierEnding(profile: StarProfile, origin: WayfarerProfile["origin"]) {
  const choice = profile.choices?.keeper;
  return [choice === undefined ? "" : PIER_REPLIES[choice].ending, PIER_ORIGINS[origin ?? "wonder"]].filter(Boolean).join(" ");
}

export type { SpokenSummary, SpokenTopic, SpokenTopicSummary } from "./spoken-study";

export type FerryBoard = {
  kind: "ferry";
  mode: "lanterns" | "join" | "seats" | "signal";
  total: number;
  occupied: number;
  reserved: number;
};

export function hasTicket(profile: StarProfile) {
  return !!profile.skills.pier?.wins && !!profile.skills.keeper?.wins;
}

export function pierBadges(profile: StarProfile) {
  const { pier, keeper } = profile.skills;
  return [
    { name: "First light", detail: "Light the pier in battle or quiet practice. Opens the Tideshell.", earned: !!pier?.wins },
    { name: "Seat keeper", detail: "Finish both pier trials. Nell’s ticket guards your first miss.", earned: hasTicket(profile) },
    { name: "In good company", detail: "Earn a first bond mark with a familiar on the pier.", earned: !!pier?.bestInterval || !!keeper?.bestInterval },
    { name: "Long memory", detail: "Return when a pier review is due and solve it independently.", earned: Math.max(pier?.bestInterval ?? 0, keeper?.bestInterval ?? 0) >= 2 },
  ];
}
