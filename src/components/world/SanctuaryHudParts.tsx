"use client";

/**
 * Modular HUD primitives for `/world`:
 *  - Touch-only subtle steering pad (strictly hidden on fine-pointer desktops via CSS)
 *  - Explicit selection plate & whisper-clean single-line proximity prompt (zero static speech-bubble clutter)
 */
import Link from "next/link";
import { useRef } from "react";
import type { MutableRefObject, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from "react";
import type { DriftEncounter } from "@/contracts/encounters";
import type { IdeaSummaryView } from "@/contracts/types";
import type { GardenRealmId } from "@/contracts/weather";
import { CompanionAvatar, GardenGlyph, PlantSprite, STAGE_LABELS } from "@/components/art/GardenSprites";
import { isPrivateIdea, provenanceLabel } from "./SanctuaryModals";
import type { SanctuaryStationInfo, SpellKind } from "./world-types";

export const REALM_SHORT_LABELS: Record<GardenRealmId, string> = {
  meadow_hearth: "Meadow",
  sunlit_spring: "Spring",
  starlight_terrace: "Observatory",
  wildrose_hedge: "Hedge",
  lantern_pier: "Pier",
};

export const SPELLS: Array<{ kind: Exclude<SpellKind, "vitality">; label: string; keyHint: string; art: string; hint: string }> = [
  { kind: "water", label: "Water", keyHint: "1", art: "/art/spell-rain-cloud.webp", hint: "Rain Cloud: water and tend the chosen seed" },
  { kind: "plant", label: "Plant", keyHint: "2", art: "/art/spell-sow-seed.webp", hint: "Sow Seed: plant a new thought" },
  { kind: "branch", label: "Branch", keyHint: "3", art: "/art/spell-arcane-branch.webp", hint: "Arcane Branch: Pip grows a counter-branch via MCP" },
  { kind: "storm", label: "Storm", keyHint: "4", art: "/art/spell-storm-sight.webp", hint: "Storm Sight: Bramble runs a pre-mortem via MCP" },
];

export const keepCanvasFocus = (event: ReactMouseEvent | ReactPointerEvent) => event.preventDefault();

export function VirtualThumbstick({ joystickRef }: { joystickRef: MutableRefObject<{ x: number; y: number }> }) {
  const knobRef = useRef<HTMLSpanElement>(null);
  const center = useRef({ x: 0, y: 0, r: 30 });
  const move = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const { x, y, r } = center.current;
    let dx = event.clientX - x;
    let dy = event.clientY - y;
    const len = Math.hypot(dx, dy);
    if (len > r) {
      dx = (dx / len) * r;
      dy = (dy / len) * r;
    }
    const nx = dx / r;
    const ny = -dy / r;
    const mag = Math.hypot(nx, ny);
    joystickRef.current = mag < 0.14 ? { x: 0, y: 0 } : { x: nx, y: ny };
    if (knobRef.current) knobRef.current.style.transform = `translate(${dx}px, ${dy}px)`;
  };
  const release = (event: ReactPointerEvent<HTMLDivElement>) => {
    joystickRef.current = { x: 0, y: 0 };
    delete event.currentTarget.dataset.dragging;
    if (knobRef.current) knobRef.current.style.transform = "translate(0px, 0px)";
  };
  return (
    <div
      className="thumbstick"
      role="application"
      aria-label="Touch movement pad: drag to walk your Wayfarer"
      onPointerDown={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        center.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, r: (rect.width - 36) / 2 };
        event.currentTarget.setPointerCapture(event.pointerId);
        event.currentTarget.dataset.dragging = "true";
        move(event);
      }}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    >
      <span ref={knobRef} className="thumbstick__knob" aria-hidden="true" />
    </div>
  );
}

export interface SelectionPlateProps {
  selectedIdea: IdeaSummaryView | null;
  selectedStation: SanctuaryStationInfo | null;
  selectedEncounter: DriftEncounter | null;
  nearIdea: IdeaSummaryView | null;
  nearStation: SanctuaryStationInfo | null;
  pendingGateCount: number;
  onInspectIdea: () => void;
  onAskMcp: (idea: IdeaSummaryView) => void;
  onResolveEncounter: (encounter: DriftEncounter) => void;
  onOpenDrawer: (drawer: "vitality" | "crossroads" | "archipelago") => void;
  onTalkCompanion: (companionId: "sproutling" | "pip" | "bramble" | "barnaby") => void;
  onInteractNearest: () => void;
  onClear: () => void;
}

export function SanctuarySelectionPlate({
  selectedIdea,
  selectedStation,
  selectedEncounter,
  nearIdea,
  nearStation,
  pendingGateCount,
  onInspectIdea,
  onAskMcp,
  onResolveEncounter,
  onOpenDrawer,
  onTalkCompanion,
  onInteractNearest,
  onClear,
}: SelectionPlateProps) {
  if (selectedIdea) {
    return (
      <div className="sanctuary-banner" role="region" aria-label="Selected plant">
        <PlantSprite stage={selectedIdea.growthStage} isPrivateGreenhouse={isPrivateIdea(selectedIdea)} authorship={selectedIdea.authorship} size={36} sway={false} />
        <div className="sanctuary-banner__text">
          <p className="sanctuary-banner__title">{selectedIdea.title}</p>
          <p className="sanctuary-banner__meta">
            <span className="sanctuary-banner__stage">{STAGE_LABELS[selectedIdea.growthStage]}</span>
            <span aria-hidden="true">·</span>
            <span>{provenanceLabel(selectedIdea)}</span>
          </p>
        </div>
        <div className="sanctuary-banner__actions">
          <button type="button" className="hud-btn hud-btn--primary" onMouseDown={keepCanvasFocus} onClick={onInspectIdea}>Journal</button>
          <button type="button" className="hud-btn hud-btn--accent" onMouseDown={keepCanvasFocus} onClick={() => onAskMcp(selectedIdea)}>Ask MCP</button>
        </div>
        <button type="button" className="hud-btn hud-btn--close" aria-label="Clear selection" onMouseDown={keepCanvasFocus} onClick={onClear}>
          <GardenGlyph name="close" size={16} />
        </button>
      </div>
    );
  }

  if (selectedEncounter) {
    return (
      <div className="sanctuary-banner" role="region" aria-label="Drift Spirit encounter">
        <img src="/art/hud-archipelago.webp" width={32} height={32} alt="" />
        <div className="sanctuary-banner__text">
          <p className="sanctuary-banner__title">{selectedEncounter.name} · {selectedEncounter.title}</p>
          <p className="sanctuary-banner__meta">{selectedEncounter.whisper}</p>
        </div>
        <div className="sanctuary-banner__actions">
          <button type="button" className="hud-btn hud-btn--primary" onMouseDown={keepCanvasFocus} onClick={() => onResolveEncounter(selectedEncounter)}>
            {selectedEncounter.realLifeActionLabel}
          </button>
        </div>
        <button type="button" className="hud-btn hud-btn--close" aria-label="Dismiss encounter" onMouseDown={keepCanvasFocus} onClick={onClear}>
          <GardenGlyph name="close" size={16} />
        </button>
      </div>
    );
  }

  if (selectedStation) {
    const action = (() => {
      switch (selectedStation.kind) {
        case "vitality":
          return <button type="button" className="hud-btn hud-btn--primary" onMouseDown={keepCanvasFocus} onClick={() => onOpenDrawer("vitality")}>Open Vitality</button>;
        case "choices":
          return <button type="button" className="hud-btn hud-btn--primary" onMouseDown={keepCanvasFocus} onClick={() => onOpenDrawer("crossroads")}>Daily Choice</button>;
        case "companion":
          return <button type="button" className="hud-btn hud-btn--accent" onMouseDown={keepCanvasFocus} onClick={() => onTalkCompanion(selectedStation.companionId ?? "bramble")}>Talk to {selectedStation.name || "Bramble"}</button>;
        case "stall":
          return <Link className="hud-btn hud-btn--primary" href={selectedStation.routeHref || "/market"}>Visit Stall</Link>;
        case "gate":
          return (
            <>
              <button type="button" className="hud-btn hud-btn--primary" onMouseDown={keepCanvasFocus} onClick={() => onOpenDrawer("archipelago")}>Sail Sky-Skiff</button>
              <Link className="hud-btn hud-btn--accent" href={selectedStation.routeHref || "/gate"}>Gate{pendingGateCount ? ` · ${pendingGateCount}` : ""}</Link>
            </>
          );
      }
    })();

    return (
      <div className="sanctuary-banner" role="region" aria-label="Selected station">
        {selectedStation.companionId ? <CompanionAvatar companionId={selectedStation.companionId} size={36} bob={false} /> : <img src="/art/hud-vitality.webp" width={32} height={32} alt="" />}
        <div className="sanctuary-banner__text">
          <p className="sanctuary-banner__title">{selectedStation.stationTitle}</p>
          <p className="sanctuary-banner__meta">{selectedStation.name}</p>
        </div>
        <div className="sanctuary-banner__actions">{action}</div>
        <button type="button" className="hud-btn hud-btn--close" aria-label="Clear selection" onMouseDown={keepCanvasFocus} onClick={onClear}>
          <GardenGlyph name="close" size={16} />
        </button>
      </div>
    );
  }

  if (nearIdea || nearStation) {
    return (
      <button type="button" className="sanctuary-proximity" onMouseDown={keepCanvasFocus} onClick={onInteractNearest}>
        <span className="sanctuary-proximity__key" aria-hidden="true">E</span>
        <span className="sanctuary-proximity__text">
          {nearIdea ? `Inspect ${nearIdea.title}` : `Visit ${nearStation?.stationTitle}`}
        </span>
      </button>
    );
  }

  return null;
}
