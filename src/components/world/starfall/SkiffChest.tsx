import { RELICS, type StarAction, type StarProfile } from "@/contracts/starfall";

interface Props {
  profile: StarProfile;
  act: (action: StarAction) => Promise<boolean>;
  busy: boolean;
  visitTree: () => void;
}

export function SkiffChest({ profile, act, busy, visitTree }: Props) {
  const chest = profile.chest;
  if (!chest) return null;
  const { factor, offset, total, extra, opened, guided, dials, attempts, feedback } = chest;
  const [pier, skiff, tree] = dials;
  const sum = pier + skiff + tree;
  return <section className="sf-chest" aria-labelledby="sf-lock-title">
    <div className="sf-byline">
      <img src={"/art/starfall/archive/" + (opened ? "compass" : "chest") + ".webp"} width="104" height="104" alt="" />
      <div>
        <small className="sf-kicker">Under the forward seat</small>
        <h3 id="sf-lock-title">{opened ? RELICS.compass.name : "Nell’s skiff chest"}</h3>
        <small role="status">{opened ? "Recovered · " + (guided ? "With Pip’s help" : "Without hints") :
          busy ? "Saving…" : "Dials saved · " + attempts + (attempts === 1 ? " try" : " tries")}</small>
      </div>
    </div>
    {opened ? <>
      <p>Inside the lid, in Nell’s hand, “If I ever forget the way, ask the tree which shore still needs me.” The needle swings past north. It points to the cottage.</p>
      <p><small>{RELICS.compass.effect} Solo play only.</small></p>
      <div className="sf-row">
        <button className="sf-primary" disabled={busy} onClick={visitTree}>Follow the needle</button>
        <button className="sf-btn" disabled={busy || profile.relic === "compass"} onClick={() => act({ action: "equip", relic: "compass" })}>
          {profile.relic === "compass" ? "Compass equipped" : "Equip compass"}</button>
      </div>
      <details><summary>How the lock opened</summary>
        <p>{skiff} + {extra} = {pier} on the pier. {skiff} × {factor}{offset ? " + " + offset : ""} = {tree} in the tree. All {total} lights are accounted for.</p>
      </details>
    </> : <>
      <p>“I hung {total} lights between the pier, the skiff and the tree. Leave them shining for my brother.”</p>
      <ul>
        <li>The pier has {extra} more than the skiff.</li>
        <li>{chest.route === "gears" ? "Use the mill ratio." : "Use the signal relay."} Multiply the skiff count by {factor}{offset ? ", then add " + offset : ""} to find the tree count.</li>
      </ul>
      <div className="sf-lock">
        {["Pier", "Skiff", "Tree"].map((label, index) => <label key={label}>{label}
          <select className="sf-input" value={dials[index]} disabled={busy} onChange={event => act({ action: "dial", index, value: Number(event.target.value) })}>
            {Array.from({ length: 9 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
          </select>
        </label>)}
      </div>
      <p role="status">{sum} of {total} lights placed. {feedback}</p>
      {guided && <p>Pip draws three circles. “Try a skiff count first. Add {extra} for the pier. Now run that same skiff count through your machine. If the total is too big, start with fewer.”</p>}
      <div className="sf-row">
        <button className="sf-primary" disabled={busy} onClick={() => act({ action: "chest", move: "unlock" })}>Try the lock</button>
        {!guided && <button className="sf-link" disabled={busy} onClick={() => act({ action: "chest", move: "hint" })}>Ask Pip for a hint</button>}
      </div>
    </>}
  </section>;
}
