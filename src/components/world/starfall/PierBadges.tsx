import { pierBadges } from "@/contracts/lantern-pier";
import type { StarProfile } from "@/contracts/starfall";

export function PierBadges({ profile }: { profile: StarProfile }) {
  const badges = pierBadges(profile);
  const earned = badges.filter(badge => badge.earned);
  return <details className="sf-badges">
    <summary>Lantern Pier badges · {earned.length} / {badges.length}</summary>
    <ul>{badges.map(badge => <li key={badge.name}>
      <img src={"/art/starfall/archive/" + (badge.earned ? "gold" : "seal") + ".webp"} width="54" height="54" alt="" />
      <div><strong>{badge.name}</strong> · {badge.earned ? "Earned" : "To earn"}<small>{badge.detail}</small></div>
    </li>)}</ul>
  </details>;
}
