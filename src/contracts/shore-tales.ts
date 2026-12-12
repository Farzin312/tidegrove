import { CHAPTERS, type StarProfile } from "./starfall";

export const LETTERS = [
  {
    id: "atlas:lesson-fourier-overtones-and-timbre", after: "pier", npc: "barnaby", art: "pier",
    title: "The sound of Sunday", keepsake: "A red bell cord",
    story: "My father cast two bells in the same mould. The ferry bell and the one that called us in for supper. Same note, different voices. If you can hear what’s missing, I could give Nell one Sunday back.",
    outcome: "A higher note shivers above the low one. Barnaby starts to say, “Wash your paws before you sit down,” in his father’s voice. He gets as far as “wash”. You sit on the steps until he’s ready to ring it again.",
  },
  {
    id: "atlas:lesson-bridge-load-path", after: "wings", npc: "pip", art: "moths",
    title: "Room for two", keepsake: "A wooden swallow",
    story: "I built this little bridge to the glasshouse. When my friend started using wheels, I said I’d carry her. She said she’d rather come and go when she pleased. Could we make it wider without losing the middle?",
    outcome: "You trace the weight through the beams to the stone feet. At dawn there are two tracks in the dew. On your workbench sits a little wooden swallow and a note. ‘Came early. You were both asleep.’",
  },
  {
    id: "atlas:lesson-thin-lens-focus", after: "crown", npc: "bramble", art: "engine",
    title: "The last row", keepsake: "A folded theatre ticket",
    story: "I’ve saved a seat for my mother at every shadow play. She claps when everyone else does. Yesterday she asked me what the story was. Can we bring the picture into focus all the way back here?",
    outcome: "You slide the lens until the paper fox has whiskers again. Before the curtain rises a voice calls, ‘Bramble, your sleeve is in the picture.’ He bows so low you’re the only one who sees the tears fall.",
  },
] as const;

export function storyFor(id: string, profile: StarProfile) {
  return CHAPTERS.find(item => item.id === id) ??
    LETTERS.find(item => item.id === id && profile.skills[item.after]?.wins);
}

export const reunion = "Nell steps off the ferry. Barnaby’s welcome speech slips into the lake. They stand forehead to forehead while the kettle whistles itself hoarse. Then Nell fishes the speech out with a boat hook. “You can read it to me on the way back.”";
