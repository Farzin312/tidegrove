import { useState } from "react";
import { fitFocus } from "@/contracts/focus-sets";
import { FocusShelf, type GearActions } from "./FocusShelf";
import { WAYFARER_FAMILIARS, type WayfarerProfile } from "@/contracts/avatar";
import {
  AFFINITY, CHAPTERS, RELICS, loadout, relicRequirement, starsLit,
  type Relic, type StarAction, type StarProfile,
} from "@/contracts/starfall";
import { beaconFor } from "@/contracts/workshop";
import { Portrait } from "./Familiar";
import { PierBadges } from "./PierBadges";

const relics = Object.keys(RELICS) as Relic[];
const shortNames: Record<Relic, string> = {
  reed: "Wand", shell: "Shell", prism: "Prism", crown: "Crown", gears: "Gears", program: "Cipher", compass: "Compass",
};
const measures = [
  ["health", "HP"], ["focus", "Focus"], ["armor", "Armor"],
  ["bolt", "Bolt"], ["ward", "Ward"], ["nova", "Nova"],
] as const;

function art(id: Relic) {
  return "/art/starfall/" + (id === "compass" ? "archive/" : "relics/") + id + ".webp";
}

interface Props extends GearActions {
  profile: StarProfile;
  wayfarer: WayfarerProfile;
  topic: string;
  topicTitle: string;
  locked: boolean;
  act: (action: StarAction) => Promise<boolean>;
  study: (topic: string) => void;
  dungeon: () => void;
  studio: () => void;
  onPier?: () => void;
}

export function Reliquary({ library, canUseAstrolabe, carry, profile, wayfarer, topic, topicTitle, locked, act, study, dungeon, studio, onPier }: Props) {
  const [id, select] = useState(profile.relic);
  const [power, setPower] = useState(2);
  const worn = profile.relic;
  const equipped = id === worn;
  const condition = relicRequirement(profile, id);
  const pet = wayfarer.familiar;
  const [tool, setTool] = useState(wayfarer.tool);
  const active = loadout(profile, pet, topic, power, fitFocus(wayfarer.tool, profile, library));
  const preview = loadout({ ...profile, relic: id }, pet, topic, power, fitFocus(tool, profile, library));
  const subject = CHAPTERS.find(entry => entry.id === AFFINITY[id])!;
  const { ability, bond, rank } = active;
  const build = id === "program" || id === "gears" ? profile.designs?.[id] : null;
  const nextRank = [1, 3, 6][rank];
  const stars = starsLit(profile);
  const action = id === "compass" && !!condition ? dungeon : () => study(subject.id);

  return <section className="sf-gear" aria-labelledby="reliquary-title">
    <header>
      <h2 id="reliquary-title">Wayfarer’s reliquary</h2>
      <small>{stars} {stars === 1 ? "star" : "stars"} lit · {100 - profile.xp % 100} XP to next level</small>
    </header>
    <FocusShelf {...{ library, canUseAstrolabe, carry, profile, wayfarer, locked, tool, setTool, relic: id, study }} />
    <h3>Relics</h3>
    <div className="sf-rack" role="group" aria-label="Choose a relic to inspect">
      {relics.map(item => {
        const sealed = !!relicRequirement(profile, item);
        return <button key={item} type="button" aria-pressed={id === item} data-locked={sealed}
          aria-label={RELICS[item].name + (worn === item ? ", equipped" : sealed ? ", locked" : "")}
          onClick={() => select(item)}>
          <img width="94" height="94" src={art(item)} alt="" />
          <span>{shortNames[item]}</span>
          <small>{worn === item ? "Equipped" : sealed ? "Locked" : "Owned"}</small>
        </button>;
      })}
    </div>
    <div className="sf-compare">
      <div className="sf-relic" aria-live="polite">
        <img key={id} alt="" width="160" height="160" src={art(id)} />
        <div>
          <span className="sf-kicker">{equipped ? "Equipped" : condition ? "To unlock" : "In your pack"}</span>
          <h3>{RELICS[id].name}</h3>
          <p>{RELICS[id].effect}</p>
          <small>{subject.skill} · +{preview.affinity} Bolt</small>
          {build && <details><summary>Winning design</summary><p className="sf-trace">{build.replaceAll("\n", " → ")}</p></details>}
        </div>
        <div className="sf-row">
          {condition ? <strong>{condition}</strong> : !equipped && <button type="button" className="sf-primary" disabled={locked}
            onClick={() => act({ action: "equip", relic: id })}>Equip {RELICS[id].name}</button>}
          <button type="button" className="sf-link" disabled={locked} onClick={action}>
            {id === "compass" && condition ? "Visit Ferry Works" : "Study · " + subject.title}
          </button>
        </div>
      </div>
      <section className="sf-preview" aria-label="Solo stat comparison">
        <header>
          <div>
            <span className="sf-kicker">Solo preview</span>
            <h3>{equipped && tool === wayfarer.tool ? RELICS[worn].name : "Compared with your current gear"}</h3>
          </div>
          <label>Strike <select className="sf-input" value={power} onChange={e => setPower(Number(e.target.value))}>
            {[1, 2, 3, 5].map(value => <option key={value} value={value}>{value}</option>)}
          </select></label>
        </header>
        <dl aria-live="polite" aria-atomic="true">
          {measures.map(([key, label]) => {
            const diff = preview[key] - active[key];
            return <div key={key}>
              <dt>{label}</dt><dd>{preview[key]}{!!diff && <span data-better={diff > 0}>{diff > 0 ? "+" : "−"}{Math.abs(diff)}</span>}</dd>
            </div>;
          })}
        </dl>
        <p>{topicTitle} · +{preview.subject} Nova</p>
        <small>{preview.detail && preview.detail + " · "}{preview.paired && "Bond active · "}
          {id === "compass" && power >= 5 ? "A successful Ward restores up to 2 HP." :
            "A successful Bolt leaves " + Math.max(0, power - preview.armor) + " damage to take if the foe stands."}</small>
      </section>
    </div>
    <aside className="sf-familiar">
      <Portrait pet={pet} mood={active.paired ? "joy" : "listen"} />
      <div>
        <strong>{WAYFARER_FAMILIARS.find(item => item.id === pet)?.label} · {ability.name} {rank}/3</strong>
        <div>{ability.perk}. {bond} bond {bond === 1 ? "mark" : "marks"}{nextRank ? " · " + (nextRank - bond) + " to next rank" : " · Full bond"}.</div>
        <div>{active.paired ? "Paired with " + RELICS[ability.pair].name + " for +1 starting focus." :
          "Pair with " + RELICS[ability.pair].name + " for +1 starting focus" + (rank ? "." : " from rank 1.")}</div>
      </div>
      <button type="button" className="sf-link" onClick={studio}>Change familiar</button>
    </aside>
    <PierBadges profile={profile} />
    <details><summary>How skills power your spells</summary>
      <p>A successful spell leaves a thread for one turn. Ward then Bolt gives Undertow (+3 damage), Bolt then Ward gives Springtide (+2 HP), and Nova then Ward gives Moonwell (+4 HP). Misses break the thread.</p>
      <p>Finish without misses and solve at least twice unaided. Repeat when due to raise proficiency to 3. Your relic’s subject adds to Bolt. Your trial’s subject adds to Nova. You keep your highest rank.</p>
      <p>Your first clean victory and clean scheduled reviews earn bond marks for your travelling familiar. Ranks unlock at 1, 3 and 6 marks. Focus stops at 3. Equipment and familiar bonuses apply in solo trials only.</p>
    </details>
    {profile.designs && <MadeLight designs={profile.designs} onPier={onPier} />}
  </section>;
}

function MadeLight({ designs, onPier }: { designs: NonNullable<StarProfile["designs"]>; onPier?: () => void }) {
  const beacon = beaconFor(designs);
  return <section className="sf-epilogue">
    <h3>The light you built</h3>
    {designs.gears && <p>Your mill turns the lighthouse lens at {Number(beacon.ratio.toFixed(3))}× its original speed.</p>}
    {designs.program && <>
      <p>The pier samples your signal every four counts, up to 31. The remainder after division by eight picks each lantern’s colour.</p>
      <div className="sf-samples">{beacon.readings.map((value, index) =>
        <span key={index} data-band={((value % 8) + 8) % 8}>{Math.min(31, index * 4)} → {value}</span>)}</div>
    </>}
    {onPier && <button className="sf-link" onClick={onPier}>Visit the lanterns</button>}
  </section>;
}
