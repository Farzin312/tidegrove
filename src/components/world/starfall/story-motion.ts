"use client";

import { useEffect, useState, type RefObject } from "react";
import { graphics } from "../graphics";
import { useGardenShell } from "@/components/shell/GardenShell";

export type StoryMotionMode = "full" | "reduced" | "still";

export interface MotionSignals {
  quiet: boolean;
  reduced: boolean;
  hidden: boolean;
  lowPower: boolean;
  calm: boolean;
}

export interface StoryMotionState extends MotionSignals {
  mode: StoryMotionMode;
  paused: boolean;
  /** Whether continuous ambient drift / idle character life is permitted right now. */
  allowAmbient: boolean;
  /** Whether one-shot purposeful state-change transitions (expression beats) are permitted. */
  allowBeats: boolean;
}

/** Pure policy resolver — safe for Node tests and deterministic across SSR/CSR. */
export function resolveMotionPolicy(signals: MotionSignals): StoryMotionState {
  const paused = signals.hidden || signals.quiet;
  const mode: StoryMotionMode = paused ? "still" : signals.reduced ? "reduced" : "full";
  const allowAmbient = mode === "full" && !signals.calm;
  const allowBeats = !paused;
  return {
    ...signals,
    mode,
    paused,
    allowAmbient,
    allowBeats,
  };
}

export function detectLowPower() { return graphics() !== "full"; }

function readReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function readHidden(): boolean {
  if (typeof document === "undefined") return false;
  return document.hidden || document.visibilityState === "hidden";
}

function readDomQuiet(node: Element | null): boolean {
  if (!node || typeof node.closest !== "function") return false;
  return Boolean(node.closest('[data-quiet-mode="true"]'));
}

export interface UseStoryMotionOptions {
  quiet?: boolean;
  calm?: boolean;
  ref?: RefObject<Element | null>;
}

/**
 * Shared motion & environment governor for Starfall story performances and plate atmospheres.
 * Respects GardenShell quiet mode (plus ancestor `[data-quiet-mode="true"]`),
 * `prefers-reduced-motion`, `document.visibilityState`, and low-power heuristics.
 */
export function useStoryMotion(options: UseStoryMotionOptions = {}): StoryMotionState {
  const { quietMode: shellQuiet } = useGardenShell();
  const [reduced, setReduced] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [lowPower, setLowPower] = useState(false);
  const [domQuiet, setDomQuiet] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const motionQuery = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    const pointerQuery = typeof window.matchMedia === "function" ? window.matchMedia("(pointer: coarse)") : null;

    const syncAll = () => {
      setReduced(readReducedMotion());
      setHidden(readHidden());
      setLowPower(detectLowPower());
    };
    syncAll();

    const onVisibility = () => setHidden(readHidden());
    const onPower = () => setLowPower(detectLowPower());
    const onMotion = () => setReduced(readReducedMotion());

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("resize", onPower, { passive: true });
    motionQuery?.addEventListener?.("change", onMotion);
    pointerQuery?.addEventListener?.("change", onPower);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", onPower);
      motionQuery?.removeEventListener?.("change", onMotion);
      pointerQuery?.removeEventListener?.("change", onPower);
    };
  }, []);

  useEffect(() => {
    const node = options.ref?.current ?? null;
    if (!node || typeof MutationObserver === "undefined") return;
    const host = node.closest("[data-quiet-mode]");
    setDomQuiet(readDomQuiet(node));
    if (!host) return;
    const observer = new MutationObserver(() => {
      setDomQuiet(readDomQuiet(node));
    });
    observer.observe(host, { attributes: true, attributeFilter: ["data-quiet-mode"] });
    return () => observer.disconnect();
  }, [options.ref]);

  return resolveMotionPolicy({
    quiet: Boolean(options.quiet || shellQuiet || domQuiet),
    reduced,
    hidden,
    lowPower,
    calm: Boolean(options.calm),
  });
}
