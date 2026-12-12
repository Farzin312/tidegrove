import React, { useEffect, useId, useRef, type CSSProperties } from "react";
import type { WorkshopTrace } from "@/contracts/workshop";
import { workshopContact } from "../battle/battle-clock";
import { DRUM, RUN_SECONDS, signalFrames, transmission, wheelPath } from "./workshop-motion";

type Props = { trace: WorkshopTrace; correct: boolean; quiet: boolean };
const gold = "var(--color-hud-gold)";
const shade = "var(--color-ink)";
const night = "var(--color-star-ink)";
const ivory = "var(--color-hud-ink)";
const brass = "var(--color-brass)";

function Foundry({ id }: { id: string }) {
  return <defs>
    <linearGradient id={id + "-metal"} x2="80%" y2="90%">
      <stop stopColor={brass} /><stop offset=".24" stopColor={gold} />
      <stop offset=".32" stopColor={ivory} /><stop offset=".46" stopColor={gold} />
      <stop offset=".7" stopColor={brass} /><stop offset="1" stopColor={gold} />
    </linearGradient>
    <linearGradient id={id + "-glass"}>
      <stop stopColor={night} /><stop offset=".17" stopColor="var(--color-accent-frost)" />
      <stop offset=".36" stopColor="var(--color-hud-secondary-bg)" /><stop offset=".88" stopColor={night} />
      <stop offset="1" stopColor="var(--color-accent-frost)" />
    </linearGradient>
    <radialGradient id={id + "-light"}>
      <stop stopColor={ivory} /><stop offset=".24" stopColor="currentColor" />
      <stop offset="1" stopColor="currentColor" stopOpacity="0" />
    </radialGradient>
    <radialGradient id={id + "-warm"}>
      <stop stopColor={ivory} /><stop offset=".3" stopColor={gold} />
      <stop offset="1" stopColor={gold} stopOpacity="0" />
    </radialGradient>
    <g id={id + "-bolt"} stroke={shade}>
      <circle r="4" fill={gold} /><path d="M-2 2L2 -2" />
    </g>
  </defs>;
}

type Shaft = NonNullable<ReturnType<typeof transmission>>["shafts"][number]["input"];

function Wheel({ id, shaft, seconds, follower }: { id: string; shaft: Shaft; seconds: number; follower?: boolean }) {
  const { teeth, radius, x, rpm } = shaft;
  const metal = `url(#${id}-metal)`;
  const rim = radius - 15;
  const face = id + (follower ? "-driven" : "-drive") + x;
  const rotation = { "--turn": rpm * seconds * 6 + "deg" } as CSSProperties;
  return <g transform={`translate(${x} 0)`}>
    <circle r={radius - 5} cy="7" fill={night} opacity=".7" />
    <defs>
      <g id={face} fillRule="evenodd">
        <path d={wheelPath(teeth) + `M${rim} 0a${rim} ${rim} 0 1 0 -${2 * rim} 0a${rim} ${rim} 0 1 0 ${2 * rim} 0Z`} />
        {Array.from({ length: 6 }, (_, i) => <path key={i} transform={`rotate(${i * 60})`}
          d={`M-8 0L-4 -${rim - 5}l-4 -6h16l-4 6L8 0Z`} />)}
      </g>
    </defs>
    <g transform={`translate(0 5) rotate(${follower ? 180 / teeth : 0})`}>
      <g className="sf-mill-turn" style={rotation}>
        <use href={"#" + face} fill="var(--color-wood-edge)" stroke={shade} strokeWidth="2" />
      </g>
    </g>
    <g transform={`rotate(${follower ? 180 / teeth : 0})`}>
      <g className="sf-mill-turn" style={rotation}>
        <use href={"#" + face} fill={metal} stroke={shade} strokeWidth=".85" />
        <circle r={rim + 4} stroke={brass} fill="none" />
        <circle r={rim + 2} stroke={shade} fill="none" strokeDasharray="1 4" />
        {rim > 32 && [0, 60, 120, 180, 240, 300].map(turn =>
          <use key={turn} href={"#" + id + "-bolt"} transform={`rotate(${turn}) translate(0 -${rim + 4}) scale(.72)`} />)}
        <circle r={rim + 6} stroke={ivory} fill="none" opacity=".68" />
        <circle r="18" fill={metal} stroke={shade} />
        <circle r={DRUM} fill={night} stroke={gold} strokeWidth="2" />
        <path d="M-7 -5L0 -10L7 -5V5L0 10L-7 5Z" fill={metal} />
        <path d={`M-5 -${rim + 3}h10L0 -${rim - 7}Z`} fill={follower ? "var(--color-hud-sky)" : ivory} stroke={shade} />
      </g>
    </g>
  </g>;
}

function Sluice({ id, lift }: { id: string; lift: number }) {
  const metal = `url(#${id}-metal)`;
  return <g>
    <path d="M-52 20H52V182H-52Z" fill={night} opacity=".85" />
    <path d="M-46 96H46L54 188Q31 185 18 192T-54 185Z" fill="var(--color-accent-frost)" />
    <path d="M-33 103h55m-31 17h40m-74 12h28m-18 14h38M-40 163h28m13 0h38m-60 10h51m-76 9h28m20 3h42" stroke="var(--color-hud-sky)" strokeWidth="3" />
    <g className="sf-mill-hoist" style={{ "--lift": -lift + "px" } as CSSProperties}>
      <path d="M-52 111H52V179H-52Z" fill="var(--color-wood-edge)" stroke={shade} strokeWidth="5" />
      <path d="M-52 133H52M-52 155H52" stroke={shade} strokeWidth="3" />
      <path d="M-41 124q6 5 23 1m22 2h34m-78 22h38m19 -9q15 6 29 2m-63 21h60" stroke={gold} opacity=".36" fill="none" />
      <path d="M-52 111H52V118H-52ZM-52 172H52V179H-52ZM-42 171L33 118H45L-30 171Z" fill={metal} stroke={shade} />
      <circle cy="105" r="6" stroke={gold} strokeWidth="4" fill={shade} />
      <path d="M-9 122L0 108L9 122Z" fill={gold} />
    </g>
    {[-52, 52].map(x => <g key={x} transform={`translate(${x} 0)`}>
      <path d="M-8 7H8V186H-8Z" stroke={shade} strokeWidth="3" fill={metal} />
      <use href={"#" + id + "-bolt"} y="174" />
    </g>)}
    <path d="M-66 5H66V24H-66Z" stroke={shade} strokeWidth="3" fill={metal} />
    <use href={"#" + id + "-bolt"} x="-52" y="14" />
    <use href={"#" + id + "-bolt"} x="52" y="14" />
    <g className="sf-relay" style={{ animationDelay: "1.08s" }}>
      <circle className="sf-output-pin" cx="32" cy="14" r="7" fill="currentColor" stroke={night} strokeWidth="3" />
      <circle cx="32" cy="14" r="33" fill={`url(#${id}-light)`} opacity=".58" />
    </g>
  </g>;
}

function Coupling({ a, b, id }: { a: number; b: number; id: string }) {
  return <g>
    <path d={`M${a} -14H${b}a14 14 0 0 1 0 28H${a}a14 14 0 0 1 0 -28Z`}
      stroke={shade} strokeWidth="8" fill="none" />
    <path d={`M${a} -14H${b}a14 14 0 0 1 0 28H${a}a14 14 0 0 1 0 -28Z`}
      stroke={gold} strokeWidth="3" fill="none" />
    {[a,b].map(x => <g key={x} transform={`translate(${x} 0)`}>
      <circle r={DRUM - 2} fill={brass} stroke={shade} strokeWidth="2" />
      <use href={"#" + id + "-bolt"} />
    </g>)}
  </g>;
}

function Mill({ trace }: { trace: WorkshopTrace }) {
  const id = useId();
  const train = transmission(trace);
  if (!train) return null;
  const { shafts, seconds, guide, lift } = train;
  const top = Math.max(...shafts.flatMap(({ input, output }) => [input.radius, output.radius])) + 16;
  const last = shafts.at(-1)!.output;
  const x = guide + DRUM;
  return <svg className="sf-mill" viewBox={`-15 -${top} ${x + 90} ${top + 200}`} aria-hidden="true">
    <Foundry id={id} />
    <path d={`M-1200 0H${guide}`} stroke={shade} strokeWidth="42" />
    <path d={`M-1200 -18H${guide}M-1200 14H${guide}`} stroke={brass} strokeWidth="3" />
    {shafts.map(({ input, output }, i) => <g key={i}>
      <Wheel shaft={input} id={id} seconds={seconds} />
      <Wheel shaft={output} id={id} seconds={seconds} follower />
      {i > 0 && <Coupling a={shafts[i - 1].output.x} b={input.x} id={id} />}
    </g>)}
    <g transform={`translate(${x} 0)`}><Sluice id={id} lift={lift} /></g>
    <circle cx={guide} r={DRUM} fill={brass} stroke={shade} strokeWidth="3" />
    <use href={"#" + id + "-bolt"} x={guide} />
    <path d={`M${last.x} -14H${guide}a14 14 0 0 1 14 14`} fill="none" stroke={gold} strokeWidth="4" />
    <path d={`M${x} 0V100`} stroke={gold} strokeWidth="4"
      className="sf-mill-cable" style={{ "--length": (100 - lift) / 100 } as CSSProperties} />
  </svg>;
}

function Tower({ trace, correct }: Pick<Props, "trace" | "correct">) {
  const id = useId();
  const frames = signalFrames(trace);
  const metal = `url(#${id}-metal)`;
  const width = frames.length * 164;
  return <svg className="sf-tower" viewBox={`-82 -150 ${width} 284`} aria-hidden="true">
    <Foundry id={id} />
    <path d="M-1200 113H1500V142H-1200Z" fill={shade} stroke={brass} strokeWidth="4" />
    {frames.map(({ value, command, delay }, i) => {
      const last = i === frames.length - 1;
      const delayStyle = { animationDelay: delay + "s" };
      const light = `url(#${id}-${last ? "light" : "warm"})`;
      return <g key={i} transform={`translate(${i * 164} 0)`} color={last ? "inherit" : gold}>
        {i > 0 && <>
          <path d="M-104 46H-54" stroke={shade} strokeWidth="14" />
          <path d="M-104 46H-54" stroke={brass} strokeWidth="9" />
          <path className="sf-relay" d="M-104 46H-54" stroke={gold} strokeWidth="4" style={{ animationDelay: delay - .16 + "s" }} />
        </>}
        {last && correct && <path className="sf-relay sf-tower-beam" style={{ animationDelay: "1.24s" }} d="M0 -117L-9 -149H9Z" fill={gold} fillOpacity=".48" />}
        <path d="M-60 78V-42Q-60 -80 0 -97Q60 -80 60 -42V78Z" fill={`url(#${id}-glass)`} stroke={gold} strokeWidth="2" />
        <path d="M-48 42V-36Q-48 -61 -27 -69" stroke={ivory} strokeWidth="5" opacity=".35" fill="none" />
        <path d="M-61 -61L-20 -96L-10 -114H10L20 -96L61 -61ZM-69 58H69V75H-69ZM-78 103H78V117H-78Z" fill={metal} stroke={shade} strokeWidth="3" />
        <path d="M-54 -68H54M-60 65H60" stroke={shade} strokeWidth="2" />
        <path d="M-26 -64L-10 -92H10L26 -64M-55 -47Q0 -68 55 -47M-55 43Q0 62 55 43" fill="none" stroke={brass} strokeWidth="2" />
        <path d="M-55 -54V54M55 -54V54" stroke={gold} strokeWidth="3" />
        <path d="M-47 -38L-38 -41M-47 -27L-42 -28M-47 -16H-42M-47 18H-42M-47 29L-42 30M-47 40L-38 43" stroke={gold} strokeWidth="2" />
        <use href={"#" + id + "-bolt"} x="-57" y="66" />
        <use href={"#" + id + "-bolt"} x="57" y="66" />
        <path d="M-68 75H68V104H-68Z" fill={night} stroke={brass} strokeWidth="2" />
        <circle className={last ? "sf-output-pin" : undefined} cy="-117" r="12" fill={night} stroke={gold} strokeWidth="3" />
        <g className="sf-relay" style={delayStyle}>
          <circle cy="-117" r="42" fill={light} />
          <circle cy="-117" r="8" fill="currentColor" />
          <ellipse rx="89" ry="105" fill={light} opacity=".35" />
          <text y="15" fontSize={Math.min(59, 155 / String(value).length)} fill={ivory} stroke={night} strokeWidth="3" paintOrder="stroke">{value}</text>
        </g>
        <text y="97" fill={gold} fontSize="22">{command}</text>
      </g>;
    })}
  </svg>;
}

/** Project the moving output onto the opponent’s meter once the camera settles. */
function OutputPulse() {
  const ref = useRef<SVGPathElement>(null);
  useEffect(() => {
    const line = ref.current;
    const stage = line?.closest(".sf-workshop-run");
    const pin = stage?.querySelector(".sf-output-pin");
    const meter = stage?.parentElement?.querySelector(".sf-opponent .sf-life");
    if (!line || !stage || !pin || !meter) return;
    const place = () => {
      const box = stage.getBoundingClientRect(), start = pin.getBoundingClientRect(), end = meter.getBoundingClientRect();
      const x = start.left + start.width / 2 - box.left, y = start.top + start.height / 2 - box.top;
      const u = end.left + end.width / 2 - box.left, v = end.bottom - box.top;
      line.setAttribute("d", `M${x} ${y}C${x} ${y * .6} ${u} ${y * .6} ${u} ${v}`);
    };
    const resize = new ResizeObserver(place);
    resize.observe(stage);
    resize.observe(meter);
    stage.addEventListener("animationend", place);
    return () => { resize.disconnect(); stage.removeEventListener("animationend", place); };
  }, []);
  return <svg aria-hidden="true" className="sf-output-pulse">
    <path ref={ref} pathLength="1" fill="none" stroke={gold} strokeWidth="4" strokeLinecap="round"
      style={{ animationDelay: (workshopContact - .32) + "s" }} />
  </svg>;
}

export function WorkshopRun({ trace, correct, quiet }: Props) {
  const mill = trace.kind === "gears";
  const steps = mill ? trace.steps : trace.steps.filter(Boolean);
  const sequence = steps.map((step, i) => `${step}, ${trace.values[i + 1]}`).join(". ");
  return <div className="battle-stage sf-workshop-run" data-machine={trace.kind} data-correct={correct} data-quiet={quiet}
    role="img" aria-label={`${mill ? "Sluice shafts in rpm" : "Signal tower"}. ${trace.values[0]}. ${sequence}. ${correct ? "Design matched." : "Design needs adjustment."}`}
    style={{ "--run-time": RUN_SECONDS + "s" } as CSSProperties}>
    <div className="sf-workshop-shot">
      {mill ? <Mill trace={trace} /> : <Tower trace={trace} correct={correct} />}
    </div>
    {correct && !quiet && <OutputPulse />}
  </div>;
}
