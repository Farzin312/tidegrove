import { REALM_ARCS } from "./realm-arcs";
import type { Lesson, StarProfile, Trial } from "./starfall";

/** A realm ends on the last unlit lesson, even when the player visits out of order. */
export function realmMission(lesson: Lesson, library: Lesson[], profile: Pick<StarProfile, "skills" | "syllabus">) {
  const arc = REALM_ARCS[lesson.realm];
  const realm = library.filter(item => item.realm === lesson.realm);
  const lit = (item: Lesson) => !!profile.skills[item.id]?.wins;
  const remaining = realm.filter(item => !lit(item));
  const complete = !remaining.length;
  const done = realm.length - remaining.length;
  const others = done - Number(lit(lesson));
  const finale = complete ? lesson.id === realm.at(-1)?.id : !lit(lesson) && remaining.length === 1;
  const foe: Trial["foe"] = finale ? "stag" : others >= Math.ceil(realm.length / 3) ? "moth" : "wisp";
  const enemy = finale ? arc.guardian : foe === "moth" ? "Ink Moth" : "Margin Wisp";
  const stage = complete ? arc.outcome : finale ? arc.finale : foe === "moth" ? arc.middle : arc.opening;
  const allowed = (item: Lesson) => !profile.syllabus.length || profile.syllabus.includes(item.id);
  const next = remaining.find(allowed);
  const prior = realm.filter(item => item.id !== lesson.id && lit(item) && allowed(item));
  const recall = finale && allowed(lesson) ? prior.find(item => item.teaches.some(skill => lesson.needs.includes(skill)))
    ?? prior.find(item => item.needs.some(skill => lesson.teaches.includes(skill))) ?? prior.at(-1) : undefined;
  return { arc, foe, enemy, stage, done, total: realm.length, next, recall, complete };
}

export type Mission = ReturnType<typeof realmMission>;
