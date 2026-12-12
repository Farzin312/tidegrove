"use client";

/**
 * Tidegrove Battle Stage — a real-time fairy-tale duel in a flooded starlight observatory above a luminous woodland.
 * A standalone, wordless stage: it fills its nearest positioned ancestor, shows no controls or HUD, and plays whatever
 * `effect` it is handed (bump `nonce` to replay). The surrounding dialog owns the rules, the text and the buttons.
 * Without WebGL it stages the same exchange using poses rendered from the rigs.
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { IllustratedBattle } from "./IllustratedBattle";
import { graphics } from "../graphics";
import { FOE_NAMES, type BattleEffect, type BattleStageProps } from "./battle-types";

export type { ArcPalette, BattleEffect, BattleFoe, BattleStageProps } from "./battle-types";

const FILL: CSSProperties = { position: "absolute", inset: 0, overflow: "hidden", borderRadius: "inherit", background: "var(--color-star-ink)" };
const MOMENT: Record<BattleEffect, (foe: string) => string> = {
  idle: (foe) => `The Wayfarer and the ${foe} face each other across the water.`,
  bolt: (foe) => `The Wayfarer sends a star bolt at the ${foe}.`,
  ward: () => "The Wayfarer raises a ward of glass-bright light.",
  nova: (foe) => `The Wayfarer calls a pillar of starlight down on the ${foe}.`,
  hurt: (foe) => (foe === "Bellkeeper" ? "The Bellkeeper tolls, and rings of sound roll across the water at the Wayfarer." : `The ${foe} strikes the Wayfarer.`),
  won: (foe) => (foe === "Bellkeeper" ? "The Bellkeeper bows and tolls one last soft note; its warm light rises to join the constellation." : `The ${foe} is calmed; its light rises to join the constellation.`),
  lost: (foe) => `The Wayfarer sinks down to rest; the ${foe} stands over the water.`,
};

export function BattleStage(props: BattleStageProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const propsRef = useRef(props);
  const [renderer, setRenderer] = useState<"loading" | "webgl" | "illustrated">("loading");
  const unavailable = renderer === "illustrated";
  useEffect(() => { propsRef.current = props; });
  useEffect(() => {
    const host = hostRef.current;
    if (!host || unavailable) return;
    if (graphics() === "paper") { setRenderer("illustrated"); return; }
    // The hand and the painted arena are usable while the 3D renderer loads.
    // Leaving during the download must not start a scene in a detached dialog.
    let closed = false;
    let dispose: (() => void) | undefined;
    const fallback = () => { if (!closed) setRenderer("illustrated"); };
    void import("./battle-stage").then(({ startBattle }) => {
      if (!closed) dispose = startBattle(host, () => propsRef.current, fallback, () => { if (!closed) setRenderer("webgl"); });
    }).catch(fallback);
    return () => {
      closed = true;
      dispose?.();
    };
  }, [unavailable]);
  const foeName = FOE_NAMES[props.foe];
  const action = props.blocked && props.effect === "hurt" ? "The Wayfarer blocks the strike." : MOMENT[props.effect](foeName);
  return (
    <div ref={hostRef} className="battle-stage" data-renderer={renderer} data-effect={props.effect} data-foe={props.foe} data-palette={props.palette} role="img" aria-label={`A flooded starlight observatory above a glowing woodland. ${action}`} style={FILL}>
      {renderer !== "webgl" && <IllustratedBattle {...props} />}
    </div>
  );
}
