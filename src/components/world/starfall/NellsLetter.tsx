import { ferryRoute } from "@/contracts/ferry-ledger";
import type { WayfarerOriginId } from "@/contracts/avatar";
import { GUESTS, type Fruit } from "@/contracts/remembering-tree";
import { CHAPTERS, type Lesson, type StarProfile } from "@/contracts/starfall";
import { VAULTS } from "@/contracts/passages";
import { REALM_ARCS } from "@/contracts/realm-arcs";

const messages = {
  promise: "Your brother has redrawn the ferry. He’s left the back bench empty so that whoever looks at the picture can imagine sitting beside him.",
  wonder: "The girl across the water brought me your notebooks. I laid them open side by side. Whenever you saw her light, she’d drawn yours.",
  repair: "Your teacher used to keep an empty hook for the apprentice who hadn’t arrived yet. I saw what you did with the toolbox under the bench. She’d have recognised your work.",
};

interface Props {
  profile: StarProfile; library: Lesson[]; fruit: Fruit[]; origin?: WayfarerOriginId;
  open?: boolean; cottage: () => void;
}

export function NellsLetter({ profile, library, fruit, origin = "wonder", open, cottage }: Props) {
  const route = ferryRoute(profile, library);
  const latest = [...CHAPTERS, ...library].filter(entry => profile.skills[entry.id]?.firstWinAt)
    .sort((a, b) => profile.skills[b.id].firstWinAt! - profile.skills[a.id].firstWinAt!)[0];
  const shared = fruit.filter(item => item.keepsake?.guest);
  const last = shared.sort((a, b) => (b.keepsake?.sharedAt ?? 0) - (a.keepsake?.sharedAt ?? 0))[0];
  const all = Object.keys(VAULTS).length + Object.keys(REALM_ARCS).length + 2;
  return <details className="sf-nell" open={open}>
    <summary>Nell’s letter · The last blank line</summary>
    <img src="/art/starfall/places/homecoming.webp" alt="Nell with her brother at the ferry landing." />
    <p>Dear Wayfarer,</p>
    <p>{messages[origin]}</p>
    {route && <p>{route.letter}</p>}
    <p>{latest ? "When the leaf for “" + latest.title + "” opened, the last gap in the map filled in." :
      "Yesterday the last gap in the map filled in."} I thought it would show me the way back to my old house.</p>
    <p>It showed me the potter’s kitchen, the back door of the inn, a seat in the school bus. Everywhere I could turn up soaking wet and someone would fetch a towel.</p>
    {last && <p>{GUESTS[last.keepsake!.guest!].name} saved me a slice of your {last.title.toLowerCase()}. I could taste the whole crossing in it.</p>}
    <p>I’ve put your name on the last blank line of the ferry ledger. If you want to take somebody across, the little brass key is yours.</p>
    <p><em>With love, Nell</em></p>
    {shared.length === all ? <p>PS. You’ve shared every pear. This morning the neighbours brought breakfast. We had to carry the table outside.</p> :
      fruit.length === all && <p>PS. Every branch has borne fruit. Who would you like to bring home for tea?</p>}
    <button type="button" className="sf-link" onClick={cottage}>Set a place at the cottage</button>
  </details>;
}
