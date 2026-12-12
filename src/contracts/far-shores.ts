/** The physics has an answer. The choice it opens belongs to the player. */
export const SHORES = [
  {
    id: "atlas:lesson-continuity-and-bernoulli", after: "wings", art: "shores/orchard", npc: "pip",
    title: "The orchard above the clouds", task: "Follow the water through the aqueduct",
    story: "There’s enough water for every house, and a little more. The old orchard needs all of that little more. So does the orchard the newcomers planted. Up there, only families with old trees may touch the gates. Both villages sent me a basket of pears.",
    evidence: "The channel pinches at the newcomers’ bend, so the water there runs narrow and fast. For two summers the old village took that for theft. You measure above the bend and below it. The same water passes both. The old keeper hears me out. Then she unhooks the gate key from her belt and sets it down between the two baskets.",
    question: "The flow is steady again. Who gets the first season of fruit?",
    choices: [
      { label: "Keep the old trees alive", outcome: "The oldest pear tree survives. Its keeper cuts a hundred scions and walks over the aqueduct herself. The new village will have to wait for fruit, but the first blossom opens in both places." },
      { label: "Give the young trees a chance", outcome: "The old grove goes silver and still. That winter, its wood becomes the long table where the two villages share their first supper. One seat stays empty until the old keeper is ready." },
    ],
  },
  {
    id: "atlas:lesson-garbage-collection", after: "stars", art: "shores/archive", npc: "bramble",
    title: "The library of forgotten things", task: "Trace which memories the archive still reaches",
    story: "The tree keeps a voice in each bottle. When no thread leads back to a bottle, the tree reclaims the glass. I found one loose on the stairs. It’s a woman humming while she washes up. Nobody remembers her name.",
    question: "There is space for one final bottle. Tonight a child is coming to record his first song.",
    choices: [
      { label: "Give the old tune a place", outcome: "The boy listens once. Then he sings the tune back with an ending of his own. You leave without a recording of his voice. He follows you halfway home, singing." },
      { label: "Make room for the child", outcome: "The glass clears. Bramble goes very quiet. Months later, washing two cups in the kitchen, you catch him humming the first few bars. Neither of you remembers how it ends." },
    ],
  },
  {
    id: "atlas:lesson-scattering-and-blue-sky", after: "program", art: "shores/dawn", npc: "barnaby",
    title: "A town that bought the dawn", task: "Read the colours above the fjord",
    story: "The night boats used to go missing in fog. The town built a second sun to guide them. It worked. A machine aims four thousand mirrors and writes down every boat that lands. Nobody there has done a sum by hand in thirty years. Then a girl asked me why the oldest maps were covered in little white dots.",
    evidence: "The colours read true. Then I asked the harbourmaster how many boats were still out, and he went red to the ears. The machine only counts the ones that land. Nobody had ever taught him to take one number from another. So we put up a hook for every boat that sailed and lit a lantern for each one home, the way we do on the pier. The girl counted the dark hooks. “Three,” she said, and the whole quay turned to look at the water.",
    question: "The mist has lifted. The boats can come home. How much of the night should the town keep?",
    choices: [
      { label: "Turn the mirrors out to sea", outcome: "The lane to the harbour is dark again. People walk it in pairs. The harbourmaster counts the hooks himself now, before he looks at the machine. The girl finds a star bright enough to steer by and names it after the first boat she sees come home." },
      { label: "Keep the light until the last boat", outcome: "One small boat is hours late. Everybody stays beside its dark hook. When the engine finally stops, a hundred people lie down on the cold boards to see the stars. Nobody tells the girl where to look." },
    ],
  },
  {
    id: "atlas:lesson-compound-interest-and-debt", after: "keeper", art: "realms/market", npc: "barnaby",
    title: "The school under the fish tables", task: "Salt Quay · The first cut",
    clue: {
      skill: "pier", object: "Turn over the slate",
      prompt: "A crew borrows 20 coins and makes no payments. If the clerk adds exactly 2 coins each winter, how much will the crew owe after two winters?",
      options: ["22 coins", "24 coins", "40 coins"], correct: 1,
      reminder: "Start with the loan and add one fee per winter. On a loan of 8 coins with a fixed fee of 3, the first winter brings the debt to 11. The next brings it to 11 + 3 = 14 coins.",
      hint: "The first winter brings the debt to 22 coins. Add just the fee again for the second winter.",
      finding: "20 + 2 + 2 = 24 coins. But the bill on the slate says 24.2 coins. Someone has drawn half an eye beside the sum. The chalk line breaks off at the edge.",
      bridge: "What if the second charge grew with the debt?",
    },
    story: "Three knocks under my feet. A hand slid a slate between the fish tables. At Salt Quay the guild lends crews their winter money. Only its clerks may teach accounts. They took Mara’s stall for teaching. The watch is two stalls away.",
    example: "The guild adds 10% interest each winter. That’s one tenth of the current debt. First add 2 coins to 20. The next charge is 22 ÷ 10 = 2.2 coins. That explains the bill of 24.2 coins.",
    evidence: "The bills add up. Every family I spoke to had expected the same charge each winter. Mara slips me the broken slate and lays two pieces of chalk on the table. “I’ve only got the one evening before the boats leave.”",
    question: "Where should Mara teach tonight?",
    choices: [
      { label: "At the guild hearing", outcome: "Mara turns a table over in the hall. The clerks agree to show both winters on every bill. The boats leave before the vote. Her students have to take her word for it." },
      { label: "On the departing boats", outcome: "Every crew takes a slate. By the first buoy the youngest deckhand can check a bill. By the second she’s setting harder ones for the captain. Back on shore, the hearing closes with Mara’s empty chair facing the clerks." },
    ],
    reflection: "If the bill is accurate, what else does the lender owe the borrower?",
  },
  {
    id: "atlas:lesson-sampled-symbols", after: "stars", art: "realms/radio", npc: "bramble",
    title: "The minutes between bells", task: "Rill · A gap in the record",
    clue: {
      skill: "stars", object: "Wind back the recording",
      prompt: "A recorder checks a lamp at seconds 0, 3 and 6. The lamp shines only from second 1 to second 2. What does the recorder see?",
      options: ["One flash", "Three flashes", "Only darkness"], correct: 2,
      reminder: "Write 1 for light and 0 for dark. If you look at seconds 0, 2 and 4 and the lamp shines from second 1 to second 3, you write 0, 1, 0. Only the middle check catches it.",
      hint: "Three checks give three readings. For each check, ask whether it falls inside the flash from second 1 to second 2.",
      finding: "The flash fits between 0 and 3. All three readings are dark. Inside the spool is a sliver of slate. Two curved lines meet at a corner.",
      bridge: "What else could slip between two readings?",
    },
    story: "I once cut a road from a map. At Rill they do it with time. The council accepts only the signal recorded on each bell. It dismissed Ivo for teaching children to listen between bells. His daughter says a warning came through while the official record was blank.",
    example: "Each check gives one reading, called a sample. A short flash can slip between samples. A longer one can show up twice. If it lasts from second 1 to second 7, the checks at 3 and 6 both catch it.",
    evidence: "The town clock could have missed the warning. That alone proves nothing about what was sent. Ivo’s daughter lifts a sliver of slate from the spool and plays us her own recording. At the end of the warning a child whispers his address.",
    question: "How should the warning be heard at the inquiry?",
    choices: [
      { label: "Play an edited copy in public", outcome: "The square hears the warning. The child’s address stays private. A councillor points to the cut and asks what else is missing. Three more listeners stand up." },
      { label: "Let a jury hear the original", outcome: "The family chooses six listeners. They hear the whole recording and clear Ivo’s name. Outside, his old pupils wait in the rain to be told what they heard." },
    ],
    reflection: "When is the silence of a record good evidence that nothing happened?",
  },
  {
    id: "atlas:lesson-averaging-beats-noise", after: "program", art: "realms/memorial", npc: "pip",
    title: "A name in the grain", task: "Greybank · The night school",
    clue: {
      skill: "bells", object: "Hold the prints to the light",
      prompt: "The same spot reads 6, 8, 12 and 14 brightness units in four pictures. What is the average brightness?",
      options: ["10 units", "12 units", "40 units"], correct: 0,
      reminder: "The mean is the share each reading would get if you divided the total equally. Two readings of 4 and 8 units have a mean of (4 + 8) ÷ 2 = 6 units.",
      hint: "Pair the dimmest spot with the brightest, then add the middle two. Divide the total of both pairs by the number of pictures.",
      finding: "6 + 8 + 12 + 14 = 40, and 40 ÷ 4 = 10. A chalk line comes into focus. In the frame behind the glass is a piece of slate.",
      bridge: "How much clearer can we make the writing?",
    },
    story: "On Greybank, anyone may teach. Nobody may sign a lesson. The founders wanted children to question even the most famous teacher. Then the council used the rule to erase the women who taught the first night classes. The tide will cover the stone in ten minutes. I have four pictures of what they scraped away.",
    example: "Line up the pictures. Random speckles can cancel out, but a scratch in the same place stays. If the noise is independent and equally strong in each picture, its spread (standard deviation) shrinks by the square root of the picture count. For four pictures, divide by 2. A spread of 8 units drops to 4.",
    evidence: "A faint name appears in the average. Mara, a teacher from Salt Quay, finds it on the old class roll too. It’s her grandmother. Behind the frame we find her last lesson on a piece of slate. It ends with a question in a different hand. Nobody remembers who asked it.",
    question: "The masons offer one line on the stone. What belongs there?",
    choices: [
      { label: "Restore the teacher’s name", outcome: "Mara runs a finger through the fresh letters. That autumn a boy objects to the teacher’s proof. His neighbour points at the stone and tells him to sit down." },
      { label: "Carve the pupil’s question", outcome: "The stone reads “How could we tell if you were wrong?” A class gathers round it every Friday. Mara still brings a little stool and sits beside it to tell people her grandmother’s name." },
    ],
    reflection: "Whose work is easiest to forget when everyone has to be anonymous?",
  },
] as const;

export type Shore = typeof SHORES[number];

export type Inquiry = Extract<Shore, { clue: unknown }>;
export const inquiries = SHORES.filter((shore): shore is Inquiry => "clue" in shore);

export const lastSlate = {
  title: "The other side of the slate",
  opening: "The watch keeps taking the chalk. Every morning the same eye appears on a different wall.",
  reveal: "The three broken edges fit. An eye looks up at you. Barnaby turns the slate over. The back is worn smooth in the middle, just where a hundred little hands would have wiped it clean.",
  ending: "Under the rim, in three different hands, you find the first rule of the night school. “Leave room for the next person to show how you got it wrong.” Barnaby hands you the chalk.",
  question: "What would you teach here, and how could a pupil prove you wrong?",
};

/** A decision leaves a letter in the school. Re-reading follows the saved choice, in any visit order. */
export function nightSchool(choices: Record<string, 0 | 1> = {}) {
  const letters = inquiries.flatMap(shore => {
    const decision = choices[shore.id];
    return decision === 0 || decision === 1 ? [{ id: shore.id, title: shore.title, ...shore.choices[decision] }] : [];
  });
  return { letters, ending: letters.length === inquiries.length ? lastSlate : undefined };
}

export function shoreFor(id: string, skills: Record<string, { wins: number }>) {
  return SHORES.find(shore => shore.id === id && skills[shore.after]?.wins);
}
