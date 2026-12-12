"use client";

import { useEffect, useRef, useState } from "react";
import type { WayfarerProfile } from "@/contracts/avatar";
import { EXPEDITION_MISSIONS, type ExpeditionView } from "@/contracts/expedition";
import { graphics } from "../../graphics";

export interface ExpeditionStageProps {
  expedition: ExpeditionView;
  wayfarer: WayfarerProfile;
  selected: string | null;
  onSelect: (id: string) => void;
  quiet: boolean;
}

const PLATES = { gears: "engine", ferry: "pier", nectar: "moths" };

export function ExpeditionStage(props: ExpeditionStageProps) {
  const host = useRef<HTMLDivElement>(null);
  const current = useRef(props);
  const redraw = useRef<(() => void) | null>(null);
  const [fallback, setFallback] = useState(false);
  const { expedition: room } = props;
  const { mission, mode } = room.config;
  const roster = JSON.stringify(room.targets.map(({ id, guardian }) => [id, guardian]));

  useEffect(() => {
    current.current = props;
    redraw.current?.();
  });
  useEffect(() => {
    if (!host.current || fallback) return;
    if (graphics() === "paper") { setFallback(true); return; }
    let active = true;
    let dispose: (() => void) | undefined;
    const fail = () => { if (active) setFallback(true); };
    void import("./mount-stage").then(({ mountStage }) => {
      if (!active || !host.current) return;
      const stage = mountStage(host.current, () => current.current, fail);
      if (stage) { redraw.current = stage.requestFrame; dispose = stage.dispose; }
    }).catch(fail);
    return () => { active = false; redraw.current = null; dispose?.(); };
  }, [room.id, mission, mode, roster, fallback]);

  const names = room.targets.filter((t) => t.hp > 0).map((t) => t.name);
  const description = [EXPEDITION_MISSIONS[mission].title, ...names].join(" · ");
  return (
    <div ref={host} role="img" aria-label={description}
      style={{ width: "100%", height: "100%", overflow: "hidden", borderRadius: "inherit",
        backgroundColor: "var(--color-star-ink)",
        backgroundImage: fallback ? `url("/art/starfall/${PLATES[mission]}.webp")` : undefined,
        backgroundSize: "cover", backgroundPosition: "center" }} />
  );
}
