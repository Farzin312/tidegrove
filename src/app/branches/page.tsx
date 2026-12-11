import type { Metadata } from "next";
import { CanopyWorkspace } from "@/components/graph/CanopyWorkspace";

export const metadata: Metadata = {
  title: "The Canopy — Idea Branch",
  description: "Explore one idea's derivations, counterarguments and bridges as a living tree canvas or an accessible outline.",
};

export default async function BranchesPage({ searchParams }: { searchParams: Promise<{ centerId?: string | string[] }> }) {
  const { centerId } = await searchParams;
  return <CanopyWorkspace initialCenterId={typeof centerId === "string" && centerId ? centerId : null} />;
}
