import type { Metadata } from "next";
import { SkyLabWorkspace } from "@/components/forecast/SkyLabWorkspace";

export const metadata: Metadata = {
  title: "Bramble's Sky Lab — Idea Branch",
  description: "Honest pre-mortems: tailwinds, named storm clouds, frost constraints, ordinal ratings and real check-backs.",
};

export default async function ForecastPage({ searchParams }: { searchParams: Promise<{ ideaId?: string | string[] }> }) {
  const { ideaId } = await searchParams;
  return <SkyLabWorkspace initialIdeaId={typeof ideaId === "string" && ideaId ? ideaId : null} />;
}
