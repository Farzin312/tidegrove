import type { Metadata } from "next";
import { SanctuaryWorldWorkspace } from "@/components/world/SanctuaryWorldWorkspace";

export const metadata: Metadata = {
  title: "The 3D Living Sanctuary — Idea Branch",
  description: "Walk your idea garden as a young wizard: cast Water, Plant, Branch and Storm spells, tend Tidemark vitality rituals and choose today's Crossroads path.",
};

/** `/world` — the workspace owns its <main> and visually-hidden <h1>. */
export default function WorldPage() {
  return <SanctuaryWorldWorkspace />;
}
