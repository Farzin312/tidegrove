import type { Metadata } from "next";
import { ConservatoryWorkspace } from "@/components/studio/ConservatoryWorkspace";

export const metadata: Metadata = {
  title: "The Conservatory — Idea Branch",
  description: "Harvest blooming garden seeds into voice-authentic writing with living ink provenance.",
};

export default async function StudioPage({
  searchParams,
}: {
  searchParams: Promise<{ seedId?: string }>;
}) {
  const params = await searchParams;
  return <ConservatoryWorkspace initialSeedId={typeof params.seedId === "string" ? params.seedId : undefined} />;
}
