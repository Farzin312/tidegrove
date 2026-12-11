import type { Metadata } from "next";
import { MorningDewWorkspace } from "@/components/resurface/MorningDewWorkspace";

export const metadata: Metadata = {
  title: "Morning Dew — Idea Branch",
  description: "Calm daily resurfacing, Pip's cross-pollination bridge, and gentle reminders with zero overdue guilt.",
};

export default function ResurfacePage() {
  return <MorningDewWorkspace />;
}
