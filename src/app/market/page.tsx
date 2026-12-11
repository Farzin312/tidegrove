import type { Metadata } from "next";
import { SeedStallWorkspace } from "@/components/market/SeedStallWorkspace";

export const metadata: Metadata = {
  title: "The Seed Stall & Idea Bazaar — Idea Branch",
  description: "Trade earned Sunbeams & Dewdrops for living meadow craft, rare seed packets, and portable idea blueprints.",
};

export default function MarketPage() {
  return <SeedStallWorkspace />;
}
