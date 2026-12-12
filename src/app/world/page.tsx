import type { Metadata } from "next";
import { SanctuaryWorldWorkspace } from "@/components/world/SanctuaryWorldWorkspace";

export const metadata: Metadata = {
  title: "Asterweave · Starfall and the Living Sanctuary",
  description: "Follow a winged key through a living island. Solve problems, build enchanted machines, duel a friend and grow a garden of discoveries.",
};

/** `/world` — the workspace owns its <main> and visually-hidden <h1>. */
export default function WorldPage() {
  return <SanctuaryWorldWorkspace />;
}
