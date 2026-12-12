import type { BattleEffect } from "./battle-types";

/** Seconds elapsed since the start of this action, in either renderer. */
export const shots = {
  bolt: { release: 0.5, contact: 0.87 },
  ward: { release: 0.6, contact: 0.92 },
  hurt: { release: 0.44, contact: 0.8 },
} as const;
export const wardRaise = 0.4, novaStrike = 0.92;

export const workshopContact = 1.56;

type Attack = keyof typeof shots | "nova";
export const contact = (fx: Attack) => fx === "nova" ? novaStrike : shots[fx].contact;

export function counterFor(attack: Attack, taken: number, enemyHp: number) {
  return attack !== "hurt" && enemyHp > 0 && (taken > 0 || attack === "ward");
}

export function exchangeTimeline(attack: Attack, counter: boolean, ending: "playing" | "won" | "lost", workshop = false) {
  const firstHit = workshop ? workshopContact : contact(attack);
  const duration = workshop ? firstHit + 0.72 : attack === "nova" ? 2 : 1.6;
  const finish = duration + (counter ? 1.6 : 0);
  const end = finish + (ending === "playing" ? 0 : 1.4);
  const marks: number[] = [firstHit];
  if (counter) marks.push(duration, duration + contact("hurt"));
  if (ending !== "playing") marks.push(finish);
  marks.push(end);
  const counterHit = duration + contact("hurt");
  const isContact = (at: number) => at === firstHit || (counter && at === counterHit);
  return { marks, isContact, contactFor: (returning: boolean) => returning && counter ? counterHit : firstHit, at(seconds: number) {
    const done = seconds >= end;
    const final = ending !== "playing" && seconds >= finish;
    const returning = counter && seconds >= duration;
    const effect: BattleEffect = final ? ending : done ? "idle" : returning ? "hurt" : attack;
    return {
      effect, done,
      enemyHit: seconds >= firstHit,
      playerHit: seconds >= (counter ? counterHit : firstHit),
      impact: !done && !final && seconds >= (returning ? counterHit : firstHit),
    };
  } };
}
