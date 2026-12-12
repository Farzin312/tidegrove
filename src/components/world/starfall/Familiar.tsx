"use client";

import React, { useEffect, useRef, useState, type CSSProperties } from "react";
import { WAYFARER_FAMILIARS, type WayfarerFamiliar } from "@/contracts/avatar";
import type { GardenerTurnResponse } from "@/contracts/garden-economy";
import type { Skill } from "@/contracts/starfall";

import { sanctuaryApi } from "../SanctuaryModals";
import { useStoryMotion } from "./story-motion";
import {
  chooseAnticipationMood,
  chooseIdleBeat,
  normalizeSceneKey,
  portraitSrc,
  resolvePerformance,
  type DetailKind,
  type IdleBeatKind,
  type PortraitContext,
  type PortraitMood,
  type PortraitStance,
  type SignatureDetail,
} from "./story-performance";

export type Mood = PortraitMood;

export interface PortraitProps {
  pet: WayfarerFamiliar;
  mood?: Mood;
  size?: number;
  /** Optional explicit character stance ("speaking" | "pondering" | "mistake" | "celebrating" | "attentive" | "resting"). */
  stance?: PortraitStance;
  /** Optional surface context for appropriate restraint around questions and thumbnails. */
  context?: PortraitContext;
  /** Optional scene/realm/chapter key (e.g. 'realms/kiln', 'places/greenhouse', 'pier') for arc-specific art direction. */
  arc?: string;
  /** Changing this value cues a fresh purposeful acting beat (e.g. next dialogue line or scene). */
  beat?: string | number;
  /** Explicitly signals an active dialogue beat. */
  speaking?: boolean;
  /** Suppresses ambient idle beats (e.g. beside an active question). */
  calm?: boolean;
  /** Optional quiet-mode override. */
  quiet?: boolean;
}

type FrameLayer = {
  pet: WayfarerFamiliar;
  mood: Mood;
  token: number;
};

type SensedDomContext = {
  context?: PortraitContext;
  calm?: boolean;
  arc?: string;
};

function senseDomContext(node: HTMLElement | null, mood: Mood): SensedDomContext {
  if (!node || typeof node.closest !== "function") return {};
  if (node.closest("button")) {
    return { context: "thumbnail", calm: true };
  }
  const spread = node.closest(".sf-spread");
  const plateImg = spread?.querySelector<HTMLImageElement>(".sf-plate img[src*='/art/starfall/']");
  const arc = plateImg ? normalizeSceneKey(plateImg.getAttribute("src")) : undefined;

  if (node.closest(".sf-won-head")) {
    return { context: "celebration", calm: false, arc };
  }
  if (node.closest(".sf-turn, .sf-practice")) {
    return { context: "question", calm: true, arc };
  }
  if (node.closest(".book-editor")) {
    return { context: "studio", calm: true, arc };
  }
  if (node.closest(".story-reader")) {
    const hasChoices = Boolean(spread?.querySelector(".sf-sequence"));
    return {
      context: hasChoices && mood === "listen" ? "question" : mood === "care" || mood === "joy" ? "feedback" : "story",
      calm: hasChoices && mood === "listen",
      arc,
    };
  }
  return { arc };
}

function PortraitDetails({
  detail,
  signature,
  anchor,
  secondary,
  showGlint,
  beatKey,
}: {
  detail: DetailKind;
  signature: SignatureDetail;
  anchor: readonly [number, number];
  secondary: readonly [number, number];
  showGlint: boolean;
  beatKey: string;
}) {
  const [ax, ay] = anchor;
  const [bx, by] = secondary;
  const glintActive = detail === "glint" || showGlint;

  return (
    <svg className="sf-portrait__details" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      {/* Grounded storybook folio arc anchoring the painted bust */}
      <path className="sf-portrait__cradle" d="M 24 91 Q 50 97 76 91" />

      {/* Character-signature live detail: spectacle/goggle glint, bee wing shimmer, or sprout dew */}
      {glintActive && signature === "wing-shimmer" && (
        <g key={`wing-${beatKey}`}>
          <path
            className="sf-portrait__wing-arc"
            style={{ "--sf-wing-dx": "-2.5px", "--sf-delay": "30ms" } as CSSProperties}
            d={`M ${ax - 6} ${ay - 8} Q ${ax - 11} ${ay} ${ax - 5} ${ay + 9}`}
          />
          <path
            className="sf-portrait__wing-arc"
            style={{ "--sf-wing-dx": "2.5px", "--sf-delay": "70ms" } as CSSProperties}
            d={`M ${bx + 6} ${by - 8} Q ${bx + 11} ${by} ${bx + 5} ${by + 9}`}
          />
        </g>
      )}

      {glintActive && signature !== "wing-shimmer" && (
        <g key={`glint-${beatKey}`}>
          <path
            className="sf-portrait__glint"
            style={{ "--sf-delay": "90ms" } as CSSProperties}
            d={`M ${ax} ${ay - 4.2} L ${ax + 1.1} ${ay - 1.1} L ${ax + 4.2} ${ay} L ${ax + 1.1} ${ay + 1.1} L ${ax} ${ay + 4.2} L ${ax - 1.1} ${ay + 1.1} L ${ax - 4.2} ${ay} L ${ax - 1.1} ${ay - 1.1} Z`}
          />
          <circle
            className="sf-portrait__glint"
            style={{ "--sf-delay": "180ms" } as CSSProperties}
            cx={bx}
            cy={by}
            r={signature === "sprout-dew" ? 2.1 : 1.7}
          />
        </g>
      )}

      {/* Pondering cue: crisp ascending ink-and-brass dots that trace once and settle */}
      {detail === "ponder" && (
        <g key={`ponder-${beatKey}`}>
          <circle className="sf-portrait__ponder-dot" style={{ "--sf-delay": "60ms" } as CSSProperties} cx="80" cy="28" r="1.7" />
          <circle className="sf-portrait__ponder-dot" style={{ "--sf-delay": "170ms" } as CSSProperties} cx="85" cy="20" r="2.2" />
          <circle className="sf-portrait__ponder-dot" style={{ "--sf-delay": "280ms" } as CSSProperties} cx="90" cy="12" r="2.7" />
        </g>
      )}

      {/* Mistake / empathy cue: soft warm reassuring lantern-arc cradle */}
      {detail === "comfort" && (
        <g key={`comfort-${beatKey}`}>
          <path className="sf-portrait__comfort-arc" d="M 18 85 Q 50 96 82 85" />
          <circle className="sf-portrait__glint" style={{ "--sf-delay": "120ms" } as CSSProperties} cx="84" cy="28" r="1.8" />
        </g>
      )}

      {/* Dialogue cadence cue: subtle folio marginalia speech ticks */}
      {detail === "dialogue" && (
        <g key={`dialogue-${beatKey}`}>
          <path className="sf-portrait__dialogue-mark" style={{ "--sf-delay": "40ms" } as CSSProperties} d="M 86 30 L 92 27" />
          <path className="sf-portrait__dialogue-mark" style={{ "--sf-delay": "130ms" } as CSSProperties} d="M 88 37 L 94 37" />
        </g>
      )}

      {/* Celebration flourish: crisp one-shot 4-point starlight motes around crown & shoulders */}
      {detail === "celebrate" && (
        <g key={`joy-${beatKey}`}>
          <path
            className="sf-portrait__celebrate-star"
            style={{ "--sf-star-x": "-3px", "--sf-star-y": "-5px", "--sf-delay": "20ms" } as CSSProperties}
            d="M 19 20 L 20.4 16.4 L 24 15 L 20.4 13.6 L 19 10 L 17.6 13.6 L 14 15 L 17.6 16.4 Z"
          />
          <path
            className="sf-portrait__celebrate-star"
            style={{ "--sf-star-x": "3.5px", "--sf-star-y": "-5.5px", "--sf-delay": "110ms" } as CSSProperties}
            d="M 83 22 L 84.2 18.8 L 87.4 17.6 L 84.2 16.4 L 83 13.2 L 81.8 16.4 L 78.6 17.6 L 81.8 18.8 Z"
          />
          <circle
            className="sf-portrait__celebrate-star"
            style={{ "--sf-star-x": "4px", "--sf-star-y": "-3px", "--sf-delay": "180ms" } as CSSProperties}
            cx="88"
            cy="42"
            r="2"
          />
          <circle
            className="sf-portrait__celebrate-star"
            style={{ "--sf-star-x": "-3.5px", "--sf-star-y": "-3.5px", "--sf-delay": "220ms" } as CSSProperties}
            cx="13"
            cy="39"
            r="1.8"
          />
        </g>
      )}
    </svg>
  );
}

export function Portrait({
  pet,
  mood = "listen",
  size = 80,
  stance,
  context,
  arc,
  beat,
  speaking,
  calm,
  quiet,
}: PortraitProps) {
  const rootRef = useRef<HTMLSpanElement>(null);
  const [domSense, setDomSense] = useState<SensedDomContext>({});
  const effectiveCalm = calm ?? domSense.calm ?? false;
  const motion = useStoryMotion({ quiet, calm: effectiveCalm, ref: rootRef });

  // Track previous pet/mood/beat to choreograph smooth expression transitions without unmounting the stage.
  const prevTargetRef = useRef({ pet, mood, beat });
  const tokenRef = useRef(0);
  const [currFrame, setCurrFrame] = useState<FrameLayer>({ pet, mood, token: 0 });
  const [prevFrame, setPrevFrame] = useState<FrameLayer | null>(null);
  const [beatSeq, setBeatSeq] = useState(0);
  const [transitionFlags, setTransitionFlags] = useState({ changedMood: false, changedPet: false, changedBeat: false });

  // Sparse living idle state (never continuous bobbing; strictly gated off in calm/question/quiet/hidden/low-power).
  const [idleBeat, setIdleBeat] = useState<{ kind: IdleBeatKind; seq: number } | null>(null);
  const [glanceMood, setGlanceMood] = useState<Mood | null>(null);
  const idleStepRef = useRef(0);

  useEffect(() => {
    setDomSense(senseDomContext(rootRef.current, mood));
  }, [pet, mood, beat, arc, context, calm]);

  useEffect(() => {
    const prev = prevTargetRef.current;
    const changedPet = prev.pet !== pet;
    const changedMood = prev.mood !== mood;
    const changedBeat = prev.beat !== beat;
    if (!changedPet && !changedMood && !changedBeat) return;

    prevTargetRef.current = { pet, mood, beat };
    setTransitionFlags({ changedMood, changedPet, changedBeat });
    setIdleBeat(null);
    setGlanceMood(null);
    setBeatSeq(seq => seq + 1);

    if (!changedPet && !changedMood) return;

    const anticipation =
      !changedPet && !effectiveCalm
        ? chooseAnticipationMood(prev.mood, mood, motion.mode === "full" && !motion.paused && !motion.lowPower)
        : null;

    const timers: number[] = [];
    const commitFrame = (nextPet: WayfarerFamiliar, nextMood: Mood, prior: FrameLayer) => {
      const nextToken = ++tokenRef.current;
      if (motion.allowBeats) {
        setPrevFrame(prior);
        const clearTimer = window.setTimeout(() => {
          setPrevFrame(active => (active?.token === prior.token ? null : active));
        }, 260);
        timers.push(clearTimer);
      } else {
        setPrevFrame(null);
      }
      const next: FrameLayer = { pet: nextPet, mood: nextMood, token: nextToken };
      setCurrFrame(next);
      return next;
    };

    const starting: FrameLayer = { pet: prev.pet, mood: prev.mood, token: tokenRef.current };
    if (anticipation) {
      const mid = commitFrame(pet, anticipation, starting);
      const landTimer = window.setTimeout(() => {
        commitFrame(pet, mood, mid);
      }, 150);
      timers.push(landTimer);
    } else {
      commitFrame(pet, mood, starting);
    }

    return () => {
      for (const timer of timers) window.clearTimeout(timer);
    };
  }, [pet, mood, beat, effectiveCalm, motion.allowBeats, motion.lowPower, motion.mode, motion.paused]);

  const plan = resolvePerformance({
    pet,
    mood,
    stance,
    context: context ?? domSense.context,
    speaking,
    calm: effectiveCalm,
    size,
    arc: arc ?? domSense.arc,
    motion,
    changedMood: transitionFlags.changedMood,
    changedPet: transitionFlags.changedPet,
    changedBeat: transitionFlags.changedBeat,
  });

  // Schedule sparse, unhurried living beats ONLY on eligible story/dialogue surfaces.
  useEffect(() => {
    if (!plan.allowIdleLife) {
      setIdleBeat(null);
      setGlanceMood(null);
      return;
    }
    let cancelled = false;
    let waitTimer = 0;
    let holdTimer = 0;

    const scheduleNext = () => {
      const step = idleStepRef.current++;
      const next = chooseIdleBeat(pet, mood, step);
      waitTimer = window.setTimeout(() => {
        if (cancelled) return;
        setIdleBeat({ kind: next.kind, seq: step + 1 });
        if (next.glanceMood) setGlanceMood(next.glanceMood);
        holdTimer = window.setTimeout(() => {
          if (cancelled) return;
          setIdleBeat(null);
          setGlanceMood(null);
          scheduleNext();
        }, next.durationMs);
      }, next.nextDelayMs);
    };

    scheduleNext();
    return () => {
      cancelled = true;
      window.clearTimeout(waitTimer);
      window.clearTimeout(holdTimer);
    };
  }, [pet, mood, plan.allowIdleLife]);

  const activeMood = glanceMood ?? currFrame.mood;
  const activePet = currFrame.pet;
  const activeActorKey = idleBeat && (idleBeat.kind === "tilt" || idleBeat.kind === "perk")
    ? `idle-${idleBeat.seq}`
    : `beat-${beatSeq}`;
  const detailKey = idleBeat?.kind === "glint" ? `idle-glint-${idleBeat.seq}` : `beat-${beatSeq}-${plan.detail}`;

  const rootStyle = {
    "--sf-portrait-size": `${size}px`,
    "--sf-pivot-x": plan.profile.pivotX,
    "--sf-pivot-y": plan.profile.pivotY,
    "--sf-tempo": `${plan.profile.tempoMs}ms`,
  } as CSSProperties;

  return (
    <span
      ref={rootRef}
      className="sf-portrait"
      data-perf="1"
      data-pet={pet}
      data-mood={mood}
      data-stance={plan.stance}
      data-context={plan.context}
      data-palette={plan.palette}
      data-motion={motion.mode}
      data-paused={motion.paused ? "true" : "false"}
      style={rootStyle}
    >
      <span
        key={activeActorKey}
        className="sf-portrait__actor"
        data-beat={idleBeat ? "none" : plan.beatKind}
        data-idle={idleBeat && (idleBeat.kind === "tilt" || idleBeat.kind === "perk") ? idleBeat.kind : undefined}
      >
        {prevFrame && plan.allowCrossfade && (
          <img
            key={`prev-${prevFrame.token}`}
            className="sf-portrait__frame sf-portrait__frame--prev"
            src={portraitSrc(prevFrame.pet, prevFrame.mood)}
            width={size}
            height={size}
            alt=""
            aria-hidden="true"
          />
        )}
        <img
          key={`curr-${currFrame.token}-${activeMood}`}
          className="sf-portrait__frame sf-portrait__frame--curr"
          data-entering={currFrame.token > 0 && plan.allowCrossfade ? "true" : "false"}
          src={portraitSrc(activePet, activeMood)}
          width={size}
          height={size}
          alt=""
        />
      </span>
      {plan.context !== "thumbnail" && (
        <PortraitDetails
          detail={plan.detail}
          signature={plan.profile.signature}
          anchor={plan.profile.accentAnchor}
          secondary={plan.profile.secondaryAnchor}
          showGlint={idleBeat?.kind === "glint"}
          beatKey={detailKey}
        />
      )}
    </span>
  );
}

export interface FamiliarProps {
  mood?: Mood;
  pet: WayfarerFamiliar;
  skill?: Skill;
  now?: number;
  advice?: string;
  onHint?: () => void;
  /** Optional scene/realm/chapter key for arc-consistent portrait accents. */
  arc?: string;
}

export function Familiar({ pet, skill, now, advice, onHint, mood, arc }: FamiliarProps) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [local, setLocal] = useState(false);
  useEffect(() => {
    setLocal(["localhost", "127.0.0.1"].includes(window.location.hostname));
  }, []);
  const name = WAYFARER_FAMILIARS.find(item => item.id === pet)?.label;
  const request = async (withModel: boolean) => {
    setBusy(true);
    try {
      const response = await sanctuaryApi<GardenerTurnResponse>("/api/gardener", {
        companionId: pet,
        message: "My study plan",
        ...(withModel ? { byok: { baseUrl: "http://127.0.0.1:11434/v1", model: "llama3.2" } } : {}),
      });
      setMessage(
        withModel && !response.reply.includes("(local Ollama)")
          ? response.reply + " Local AI is unavailable. This is your saved study guide."
          : response.reply,
      );
    } catch {
      setMessage("The garden is out of reach. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  };

  const resolvedMood: Mood = busy
    ? "think"
    : mood ?? (skill?.recent?.at(-1) === "miss" ? "care" : message ? "joy" : "listen");
  const isActiveQuestion = Boolean(onHint);
  const portraitContext: PortraitContext = isActiveQuestion
    ? "question"
    : advice
      ? "feedback"
      : message
        ? "dialogue"
        : "story";
  const portraitStance: PortraitStance | undefined = busy
    ? "pondering"
    : resolvedMood === "care" && advice
      ? "mistake"
      : resolvedMood === "joy"
        ? "celebrating"
        : message
          ? "speaking"
          : undefined;

  return (
    <aside className="sf-familiar">
      <Portrait
        pet={pet}
        size={68}
        mood={resolvedMood}
        context={portraitContext}
        stance={portraitStance}
        calm={isActiveQuestion}
        speaking={Boolean(message) && !busy}
        beat={message || advice || (busy ? "busy" : resolvedMood)}
        arc={arc}
      />
      <div>
        <strong>{name}</strong>
        {skill && (
          <span className="sf-history" aria-label="Recent attempts">
            {skill.recent?.map((value, index) => (
              <span key={index} data-mark={value} title={value} aria-label={value} role="img">
                {value === "miss" ? "○" : value === "guided" ? "◐" : "✦"}
              </span>
            ))}
          </span>
        )}
        <div role="status">{message || advice || "I can help you plan your next expedition."}</div>
        {skill && (
          <small>
            {skill.solved}/{skill.attempts} solved · {skill.wins} completed
            {now &&
              (skill.due <= now
                ? " · Review ready"
                : " · Review " + new Date(skill.due).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }))}
            {skill.recent?.length ? " · ✦ solo · ◐ guided · ○ missed" : ""}
          </small>
        )}
      </div>
      {onHint ? (
        <button type="button" className="sf-link" onClick={onHint}>
          Ask for a hint
        </button>
      ) : (
        !advice && (
          <div className="sf-row">
            <button type="button" className="sf-link" disabled={busy} onClick={() => request(false)}>
              {busy ? "Consulting…" : "My study plan"}
            </button>
            {local && (
              <button
                type="button"
                className="sf-link"
                disabled={busy}
                onClick={() => request(true)}
                title="Share only the recommended skill and recent counts with local Ollama (llama3.2)"
              >
                Ask local AI
              </button>
            )}
          </div>
        )
      )}
    </aside>
  );
}
