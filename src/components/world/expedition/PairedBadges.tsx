import { EXPEDITION_MISSIONS, type ExpeditionMission, type ExpeditionStats } from "@/contracts/expedition";

export const missions = Object.keys(EXPEDITION_MISSIONS) as ExpeditionMission[];
export const badge = (id: ExpeditionMission) => "/art/starfall/together/" + id + ".webp";

export function PairedBadges({ stats }: { stats: ExpeditionStats }) {
  return <section className="pair-badges">
    <h3>Paired badges</h3>
    <div>{missions.map(id => {
      const earned = stats.missions[id];
      return <div key={id} data-earned={!!earned}>
        <img src={badge(id)} width={65} height={65} alt="" />
        <span><strong>{EXPEDITION_MISSIONS[id].badge}</strong>
          <small>{earned ? earned.clears + " completed · Best in " + earned.bestTurns + " turns" : EXPEDITION_MISSIONS[id].title}</small></span>
      </div>;
    })}</div>
    <small>{stats.clears} expeditions completed · {stats.peacefulClears} peaceful. Both modes earn the same badges. Your solo progress stays separate.</small>
  </section>;
}
