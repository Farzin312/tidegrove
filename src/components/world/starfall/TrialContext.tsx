import React from "react";
import { atlasQuest } from "@/contracts/atlas-quests";
import { shoreFor } from "@/contracts/far-shores";
import { REALM_ARCS } from "@/contracts/realm-arcs";
import { storyFor } from "@/contracts/shore-tales";
import type { Lesson, StarProfile } from "@/contracts/starfall";

type Props = {
  lesson?: Pick<Lesson, "id" | "realm" | "title" | "teaches">;
  profile: StarProfile;
};

/** A quest can ask a different question. Keep it beside the feedback, outside the live prompt. */
export function TrialContext({ lesson, profile }: Props) {
  if (!lesson) return null;
  const quest = atlasQuest(lesson.id);
  if (!quest) return null;

  const entry = shoreFor(lesson.id, profile.skills) ?? storyFor(lesson.id, profile);
  const title = entry?.title ?? REALM_ARCS[lesson.realm]?.title ?? lesson.realm;
  // A bank item has no per-question concept tag. Avoid guessing among several skills.
  const focus = lesson.teaches.length === 1 ? lesson.teaches[0] : lesson.title;
  return <details className="sf-trial-context">
    <summary>In the story · {title}</summary>
    <small>Lesson · {focus}</small>
    <p>{entry?.story ?? quest.task}</p>
  </details>;
}
