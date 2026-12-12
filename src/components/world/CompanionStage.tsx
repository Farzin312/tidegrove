"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { graphics } from "./graphics";
import type { Acting, mountSpeaker } from "./companion-stage";
import "./companion-stage.css";

export function CompanionStage({ pet, mood, beat, still, palette, plinth, children }: Acting & { children: ReactNode }) {
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<ReturnType<typeof mountSpeaker>>(null);
  const [ready, setReady] = useState(false);
  const current = useRef({ pet, mood, beat, still, palette, plinth });
  useEffect(() => {
    current.current = { pet, mood, beat, still, palette, plinth };
    stage.current?.update(current.current);
  }, [pet, mood, beat, still, palette, plinth]);
  useEffect(() => {
    if (graphics() === "paper") return;
    let active = true;
    const fallback = () => {
      stage.current?.dispose(); stage.current = null;
      if (active) setReady(false);
    };
    void import("./companion-stage").then(({ mountSpeaker }) => {
      if (!active || !host.current) return;
      stage.current = mountSpeaker(host.current, current.current, fallback);
      setReady(!!stage.current);
    }).catch(fallback);
    return () => { active = false; fallback(); };
  }, []);
  return <div aria-hidden="true" className="living-guide" data-guide={pet}>
    <div className="living-guide__stage" ref={host} />
    {!ready && children}
  </div>;
}
