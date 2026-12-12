import { useState } from "react";
import type { TideBoard } from "@/contracts/instruments";
import { AnswerEntry, Stepper, Workspace, type EntryProps } from "./InstrumentParts";

const START = 34;
const SPAN = 252;
const count = (amount: number, unit: string) => `${amount} ${unit}${amount === 1 ? "" : "s"}`;

export function Skiff({ x }: { x: number }) {
  return <g className="si-glide" style={{ transform: `translate(${x}px, 78px)` }}>
    <g className="si-bob">
      <path className="si-hull" d="M-22 -4H22C19 7 13 10 0 10S-19 7 -22 -4Z" />
      <path className="si-trim" d="M-20 0H20" />
      <path className="si-trim" d="M14 -4V-25Q14 -29 9 -28" />
      <path className="si-flame" d="M9 -27l4 3v7H5v-7Z" />
      <path className="si-rower" d="M-9 -4C-11 -14 -8 -18 -4 -18S3 -14 1 -4Z" />
      <path className="si-rower" d="M-10 -20Q-4 -31 2 -20Q-4 -15 -10 -20Z" />
      <path className="si-trim" d="M-3 -10L-25 9M-3 -10L12 11" />
    </g>
  </g>;
}

function Marks({ length, scale }: { length: number; scale: number }) {
  const step = length <= 40 ? 1 : 5;
  return <>{Array.from({ length: Math.floor(length / step) + 1 }, (_, index) =>
    <path key={index} className="si-tick" d={`M${START + index * step * scale} 126v${index * step % 5 ? 6 : 11}`} />)}</>;
}

export function TideInstrument({ plan, ...entry }: EntryProps & { plan: TideBoard }) {
  const { mode, current, distance, clear } = plan;
  const wave = mode === "wave";
  const free = mode === "crossing" && plan.pace === null || wave && plan.spacing === null;
  const [dial, setDial] = useState(1);
  const [seconds, setSeconds] = useState(0);
  const pace = plan.pace ?? (free ? dial : 0);
  const spacing = plan.spacing ?? dial;
  const travelled = (pace - current) * seconds;
  const length = wave ? pace * clear : distance ?? 0;
  const scale = length ? SPAN / length : 0;
  const reach = pace * seconds;
  const fog = seconds === clear;
  const watts = plan.watts ?? 0;

  // Crests travel toward the wall. The wall stands at the left, so distance from it reads left to right.
  const swell = () => {
    let path = `M${START} 92`;
    for (let metre = 0; metre < reach; metre += spacing) {
      const x = (part: number) => (START + Math.min(reach, metre + spacing * part) * scale).toFixed(1);
      path += `C${x(0.25)} 102 ${x(0.5)} 102 ${x(0.7)} 88Q${x(0.86)} 68 ${x(1)} ${metre + spacing > reach ? 92 : 66}`;
      if (metre + spacing < reach) path += `Q${x(1)} 84 ${x(1.04)} 92`;
    }
    return path + `V122H${START}Z`;
  };

  const status = wave ? seconds === 0 ? "Let the waves roll in."
    : `${count(seconds, "second")}, ${count(reach, "metre")} of water. Crests are ${count(spacing, "metre")} apart.`
    : mode === "lantern" ? [seconds ? `${count(seconds, "second")} gone. Each spark is one joule.` : "Light the lantern and let a second pass.",
      distance !== null && seconds ? `The skiff is ${travelled} metres out.` : ""].filter(Boolean).join(" ")
    : seconds === 0 ? "The skiff waits at the jetty."
    : travelled > distance! ? `After ${count(seconds, "second")} the skiff has run past the landing.`
    : `After ${count(seconds, "second")} the skiff is ${count(travelled, "metre")} out.`;

  return <Workspace scene="tides" status={<>{status}{fog && " Fog hides the rest."}</>} stage={<>
    <svg viewBox="0 0 320 142" aria-hidden="true">
      <path className="si-hills" d="M0 62Q30 34 64 56T136 50T214 58T274 40T320 56V80H0Z" />
      <circle className="si-moon" cx="268" cy="24" r="9" />
      {wave ? <>
        <path className="si-deep" d="M0 100H320V122H0Z" />
        {reach > 0 && <path className="si-swell" key={seconds + "-" + spacing} d={swell()} />}
        <path className="si-wall" d="M0 44H30V126H0ZM0 64H30M0 84H30M0 104H30M15 44V64M8 64V84M22 64V84M15 84V104M8 104V126M22 104V126" />
        <Marks length={length} scale={scale} />
      </> : <>
        <path className="si-deep" d="M0 82H320V126H0Z" />
        <path className="si-ripple" d="M20 96q8 -4 16 0t16 0M120 92q8 -4 16 0t16 0M226 98q8 -4 16 0t16 0M70 118q8 -4 16 0t16 0M256 116q8 -4 16 0t16 0" />
        <path className="si-jetty" d="M0 76H30V81H0ZM6 81V98M22 81V98" />
        {mode === "crossing" ? <>
          <path className="si-jetty" d={`M${START + SPAN} 76H320V81H${START + SPAN}ZM${START + SPAN + 6} 81V98M312 81V98`} />
          {Array.from({ length: seconds }, (_, index) => (pace - current) * (index + 1) <= distance! &&
            <path key={index} className="si-buoy" d={`M${START + (pace - current) * (index + 1) * scale} 106l5 6l-5 6l-5 -6Z`} />)}
          <Marks length={length} scale={scale} />
          {current > 0 && <path className="si-current" d="M232 110H196m7 -5l-7 5l7 5M182 110H146m7 -5l-7 5l7 5" />}
        </> : Array.from({ length: seconds }, (_, column) => <g key={column}>
          {Array.from({ length: watts }, (_, row) =>
            <g key={row} transform={`translate(${64 + column * 26} ${134 - row * 5.8})`}><path className="si-spark" d="M0 -3.2L1.2 -1L8 0L1.2 1L0 3.2L-1.2 1L-8 0L-1.2 -1Z" /></g>)}
        </g>)}
        <Skiff x={mode === "crossing" ? START + Math.min(travelled * scale, SPAN + 16) : 64 + Math.max(0, seconds - 1) * 26} />
      </>}
      {fog && <path className="si-fog" d={mode === "lantern" ? "M172 142C150 128 170 112 160 98C150 80 176 72 190 64C200 44 240 50 252 44C280 34 320 40 330 60V142Z"
        : "M190 40C204 22 236 32 250 24C276 12 300 24 330 20V58C300 52 286 66 262 58C240 66 224 56 206 62C188 62 178 52 190 40Z"} />}
    </svg>
    {mode !== "lantern" && <div className="si-scale"><span>{wave ? "Wall" : "Jetty"}</span><span>{wave ? `${length} m` : `Landing, ${length} m`}</span></div>}
  </>}>
    <label className="si-slide">
      <span>Seconds</span>
      <input type="range" min={0} max={clear} step={1} value={seconds} aria-valuetext={count(seconds, "second")} onChange={event => setSeconds(Number(event.target.value))} />
      <output>{seconds}</output>
    </label>
    {free && <Stepper label={wave ? "Metres between crests" : "Metres each second"} value={dial} min={1} max={9} onChange={setDial} />}
    {!free && <div className="si-given">{[
      plan.pace !== null && `${wave ? "Waves" : current ? "Rowing" : "Skiff"} ${plan.pace} m/s`,
      current > 0 && `Current −${current} m/s`,
      plan.watts !== null && `Lantern ${plan.watts} W`,
      plan.stored !== null && `Lamp holds ${plan.stored} J`,
    ].filter(Boolean).map(item => <span key={String(item)}>{item}</span>)}</div>}
    <AnswerEntry {...entry} unit={tideUnit(plan)} />
  </Workspace>;
}

/** Name the unit the question asks for. */
function tideUnit({ mode, pace, spacing, stored }: TideBoard) {
  if (mode === "crossing") return pace === null ? "metres per second" : "seconds";
  if (mode === "wave") return spacing === null ? "metres" : "crests";
  return stored === null ? "joules" : "seconds";
}
