import { useState } from "react";
import dynamic from "next/dynamic";
import { WAYFARER_TOOLS, type WayfarerProfile, type WayfarerTool } from "@/contracts/avatar";
import { CHAPTERS, RELICS, type Lesson, type Relic, type StarProfile } from "@/contracts/starfall";
import { fitFocus, focusBonus, FOCUS_SETS } from "@/contracts/focus-sets";
import { useGardenShell } from "@/components/shell/GardenShell";

const Mirror = dynamic(() => import("../WayfarerPortrait").then(module => module.WayfarerPortrait), { ssr: false });
export type GearActions = {
  library: Lesson[];
  canUseAstrolabe: boolean;
  carry: (id: WayfarerTool) => Promise<void>;
};

export function FocusShelf({ library, canUseAstrolabe, carry, profile, wayfarer, locked, tool, setTool, relic, study }: GearActions & {
  profile: StarProfile; wayfarer: WayfarerProfile; locked: boolean; tool: WayfarerTool;
  setTool: (id: WayfarerTool) => void; relic: Relic; study: (id: string) => void;
}) {
  const { quietMode } = useGardenShell();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const focus = fitFocus(tool, profile, library);
  const set = FOCUS_SETS[tool];
  const source = CHAPTERS.find(ch => ch.id === focus.source)?.skill ?? library.find(l => l.id === focus.source)?.title;
  const bonus = focusBonus(relic, focus);
  const equipped = tool === wayfarer.tool;
  const sealed = !equipped && tool === "astrolabe_staff" && !canUseAstrolabe;
  const spell = (id: string) => id[0].toUpperCase() + id.slice(1);
  const equip = async () => {
    setSaving(true); setError("");
    try { await carry(tool); }
    catch (err) { setError(err instanceof Error ? err.message : "Couldn’t save this item. Try again."); }
    finally { setSaving(false); }
  };
  return <section className="sf-outfit" aria-label="What you carry">
    <div className="sf-mirror"><Mirror profile={{ ...wayfarer, tool }} gear quiet={quietMode} /></div>
    <div>
      <label className="sf-kicker" htmlFor="carried-item">{equipped ? "In your hand" : "Trying on"}</label>
      <select className="sf-input" id="carried-item" disabled={saving} value={tool}
        onChange={event => { setError(""); setTool(event.target.value as WayfarerTool); }}>
        {WAYFARER_TOOLS.map(item => <option key={item.id} value={item.id}>{item.label}{item.id === wayfarer.tool ? " ✓" : ""}</option>)}
      </select>
      <p aria-live="polite"><strong>{set.name} · {focus.rank}/3</strong>{" "}{focus.rank ?
        "Your best work in " + source + " adds " + bonus[set.spell] + " to " + spell(set.spell) +
          (focus.rank === 3 ? " and 1 to " + spell(set.second) : "") + " with " + RELICS[relic].name + "." :
        "Earn +1 " + spell(set.spell) + " with a clean win in " + source + " or a related lesson."}</p>
      {sealed ? <p>Grow an idea into a tree or bloom to unlock this item.</p> :
        !equipped && <button type="button" disabled={locked || saving} className="sf-primary" onClick={equip}>
          {saving ? "Saving…" : "Carry this item"}
        </button>}
      {error && <p role="alert">{error}</p>}
      <details key={tool}><summary>How this set works</summary>
        <p>At rank 2, pair with {set.relics.map(id => RELICS[id].name).join(" or ")} for another +1 {spell(set.spell)}.
          At rank 3, add +1 {spell(set.second)} with any relic.</p>
        <p>Your highest rank counts across {set.chapters.map(id => CHAPTERS.find(ch => ch.id === id)?.skill).join(", ")} and these Atlas realms.</p>
        <p>{set.realms.join(" · ")}</p>
        <button type="button" className="sf-link" disabled={locked} onClick={() => study(focus.source)}>Study {source}</button>
      </details>
    </div>
  </section>;
}
