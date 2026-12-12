import { useEffect } from "react";
import { useMusic } from "../WorldMusic";
import type { Trial } from "@/contracts/starfall";
import { chooseCue, cueTitle } from "./score-cue";

interface Props {
  battle?: Trial | null;
  studying: boolean;
  /** Chapter or Atlas lesson on show. An active battle's own topic wins. */
  topic?: string;
  /** story, atlas, tree, gear, duels, dungeons, together or cottage. */
  page?: string;
  /** Every chapter is finished, so the landing plays the reunion. */
  complete?: boolean;
  pairedMood?: import("./score-notation").Mood;
}

/** One mixer stays mounted across story, problems and the victory scene. */
export function PierMusic({ battle, studying, topic, page, complete, pairedMood }: Props) {
  const { on, muted, volume, setVolume, unavailable, toggle, setAdventure } = useMusic();
  const cue = chooseCue({ battle, studying, topic, page, complete, pairedMood });
  useEffect(() => {
    setAdventure(cue);
    return () => setAdventure(undefined);
  }, [cue, setAdventure]);
  return <div className="sf-music" data-battle={!!battle && !battle.practice}>
    <button type="button" className="sf-link" disabled={muted || unavailable} aria-pressed={on && !muted}
      aria-label={unavailable ? "Music unavailable" : muted ? "Music muted in world settings" : on ? "Stop music" : "Play music"}
      title={muted ? "Enable sound and leave quiet mode in the world to hear music" : cueTitle(cue) + " · Original score"}
      onClick={toggle}>
      <span aria-hidden="true">♫</span> {unavailable ? "Unavailable" : muted ? "Quiet" : on ? "On" : "Music"}
    </button>
    {on && !muted && (!battle || battle.practice) && <input type="range" min="1" max="100" value={Math.round(volume * 100)}
      aria-label="Music volume" onChange={event => setVolume(Number(event.target.value) / 100)} />}
  </div>;
}
