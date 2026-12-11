import type { Metadata } from "next";
import { GardenGateWorkspace } from "@/components/gate/GardenGateWorkspace";

export const metadata: Metadata = {
  title: "The Garden Gate & MCP Hub — Idea Branch",
  description: "Scoped visitor passes, human-in-the-loop approvals, safe undo rings, live MCP playground, and portable backups.",
};

export default function GatePage() {
  return <GardenGateWorkspace />;
}
