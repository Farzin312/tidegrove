"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useGardenShell } from "@/components/shell/GardenShell";
import type { ScoreCue } from "./starfall/score-cue";
import { createPierScore } from "./starfall/pier-score";

function useMixer(location: ScoreCue) {
  const { quietMode, soundEnabled } = useGardenShell();
  const player = useRef<ReturnType<typeof createPierScore>>(null);
  const [volume, setVolume] = useState(0.32);
  const [on, setOn] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [adventure, setAdventure] = useState<ScoreCue>();
  const [home, setHome] = useState(location);
  const muted = quietMode || !soundEnabled;

  useEffect(() => {
    const timer = setTimeout(() => setHome(location), 7500);
    return () => clearTimeout(timer);
  }, [location]);
  // Hold the island phrase while the story loads. Keep one audio clock on both sides.
  const cue = adventure ?? home;
  useEffect(() => { player.current?.setCue(cue); }, [cue]);
  useEffect(() => { player.current?.setVolume(muted ? 0 : volume); }, [volume, muted]);
  useEffect(() => () => { player.current?.dispose(); player.current = null; }, []);
  function toggle() {
    if (player.current) {
      player.current.dispose();
      player.current = null;
    } else if (!muted) {
      player.current = createPierScore(cue, volume);
      setUnavailable(!player.current);
    }
    setOn(!!player.current);
  }
  return { on, muted, volume, setVolume, unavailable, toggle, setAdventure };
}

const Mixer = createContext<ReturnType<typeof useMixer> | null>(null);
export function WorldMusic({ location, children }: { location: ScoreCue; children: ReactNode }) {
  const mixer = useMixer(location);
  return <Mixer.Provider value={mixer}>{children}</Mixer.Provider>;
}

export function useMusic() {
  const mixer = useContext(Mixer);
  if (!mixer) throw new Error("Music controls need a world mixer");
  return mixer;
}

export function IslandMusic() {
  const { toggle, on, muted, volume, setVolume, unavailable } = useMusic();
  return <div className="journal-options">
    <button type="button" onClick={toggle} aria-pressed={on && !muted} disabled={muted || unavailable}>
      <span>Island music<small>{unavailable ? "Audio unavailable" : muted ? "Enable sound and leave quiet mode to listen" : "One score follows you into the story"}</small></span>
      <b>{on && !muted ? "On" : "Off"}</b>
    </button>
    {on && !muted && <label className="island-quality">Music volume
      <input type="range" min="1" max="100" value={Math.round(volume * 100)}
        onChange={e => setVolume(Number(e.target.value) / 100)} />
    </label>}
  </div>;
}
