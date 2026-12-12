import { useState, type PointerEvent } from "react";
import type { NectarGlass } from "@/contracts/instruments";
import { AnswerEntry, Stepper, Workspace, type EntryProps } from "./InstrumentParts";

type Vial = Extract<NectarGlass, { mode: "vial" }>;
type Saucer = Extract<NectarGlass, { mode: "saucer" }>;
const spoons = (amount: number) => `${amount} ${amount === 1 ? "spoon" : "spoons"}`;

function Moth({ x, y, tilt = 0, resting }: { x: number; y: number; tilt?: number; resting: boolean }) {
  const wing = <g className="si-wing" data-resting={resting}>
    <path className="si-wing-top" d="M2 -4C12 -28 34 -30 40 -18C42 -8 22 2 3 2Z" />
    <path className="si-wing-low" d="M3 2C18 0 30 8 24 18C18 26 6 16 2 6Z" />
    <path className="si-wing-vein" d="M4 -3Q18 -16 34 -19M4 -1Q20 -8 33 -11M5 4Q14 8 20 14" />
    <circle className="si-wing-eye" cx="27" cy="-16" r="3.6" />
  </g>;
  return <g className="si-glide" style={{ transform: `translate(${x}px, ${y}px) rotate(${tilt}deg)` }}>
    {wing}<g transform="scale(-1 1)">{wing}</g>
    <path className="si-moth-body" d="M0 -9C4 -9 4 -3 3 2C3 9 1 14 0 17C-1 14 -3 9 -3 2C-4 -3 -4 -9 0 -9Z" />
    <path className="si-wing-vein" d="M-1 -9Q-5 -17 -11 -18M1 -9Q5 -17 11 -18" />
  </g>;
}

function VialGlass({ plan, ...entry }: EntryProps & { plan: Vial }) {
  const { whole, part, marks } = plan;
  const [bands, setBands] = useState(1);
  const [filled, setFilled] = useState(0);
  const width = 272;
  const pour = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const reach = ((event.clientX - box.left) / box.width * 320 - 24) / width;
    setFilled(Math.max(0, Math.min(bands, Math.ceil(reach * bands))));
  };
  const status = `${filled} of ${bands} equal ${bands === 1 ? "band" : "bands"} filled.`;
  return <Workspace scene="wings" status={<>
    {whole !== null && <b>The whole vial holds {spoons(whole)}. </b>}
    {status}{part !== null && <> The nectar you have is <b>{spoons(part)}</b>.</>}
  </>} stage={<svg className="si-drag" viewBox="0 0 320 150" aria-hidden="true"
    onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); pour(event); }}
    onPointerMove={event => { if (event.buttons) pour(event); }}>
    <path className="si-reed" d="M0 132Q60 122 130 132T320 128V150H0Z" />
    <Moth x={24 + width * filled / bands} y={36} tilt={filled ? 8 : -6} resting={filled === bands} />
    <rect className="si-glass" x="18" y="64" width="284" height="56" rx="26" />
    <clipPath id="si-vial"><rect x="24" y="70" width={width} height="44" rx="21" /></clipPath>
    <g clipPath="url(#si-vial)">
      <rect className="si-nectar si-pour" x="24" y="70" width={width} height="44" style={{ transform: `scaleX(${filled / bands})` }} />
      <path className="si-shine" d="M34 78H286" />
    </g>
    {Array.from({ length: bands - 1 }, (_, index) =>
      <path key={index} className="si-band" d={`M${24 + width * (index + 1) / bands} 66V118`} />)}
    {marks && whole !== null && Array.from({ length: whole + 1 }, (_, index) =>
      <path key={index} className="si-tick" d={`M${24 + width * index / whole} 122v${index % 5 ? 6 : 11}`} />)}
  </svg>}>
    <Stepper label="Equal bands" value={bands} min={1} max={8} onChange={value => { setBands(value); setFilled(Math.min(filled, value)); }} />
    <Stepper label="Bands filled" value={filled} min={0} max={bands} onChange={setFilled} />
    <AnswerEntry {...entry} unit="spoons" />
  </Workspace>;
}

function TastingSaucer({ plan, ...entry }: EntryProps & { plan: Saucer }) {
  const [honey, setHoney] = useState(0);
  const [dew, setDew] = useState(0);
  const room = plan.cup - honey - dew;
  const taste = honey * plan.dew - dew * plan.honey;
  const mixed = honey > 0 && dew > 0;
  const suits = mixed && taste === 0;
  const verdict = !honey && !dew ? "Mix a small taste for the moths."
    : !mixed ? "The moths want honey and dew together."
    : suits ? "A moth settles. This mix has the right taste."
    : taste > 0 ? "The moth veers off. Too sweet." : "The moth drifts away. Too watery.";
  const drops = (amount: number, side: -1 | 1) => Array.from({ length: amount }, (_, index) => {
    const x = 160 + side * (17 + (index % 5) * 20);
    const y = 119 - Math.floor(index / 5) * 19;
    return <g key={index} transform={`translate(${x} ${y})`}>
      <g className="si-drop">{side < 0
        ? <path className="si-nectar" d="M0 -9L8 -4.5V4.5L0 9L-8 4.5V-4.5Z" />
        : <path className="si-dew" d="M0 -10C6 -3 8 0 8 3A8 7 0 0 1 -8 3C-8 0 -6 -3 0 -10Z" />}
        <path className="si-shine" d={side < 0 ? "M-4 -3.5L0 -6" : "M-4 3Q-4 0 -1 -4"} /></g>
    </g>;
  });
  return <Workspace scene="wings" status={<>{verdict}{!room && " The saucer is full. Scale up from here."}</>}
    stage={<svg viewBox="0 0 320 160" aria-hidden="true">
      <Moth x={suits ? 160 : taste > 0 ? 226 : taste < 0 ? 94 : 160} y={suits ? 52 : 30} tilt={suits ? 0 : taste > 0 ? 24 : taste < 0 ? -24 : 0} resting={suits} />
      <path className="si-glass" d="M36 74C40 122 66 142 110 146H210C254 142 280 122 284 74" />
      <path className="si-band" d="M160 84V136" />
      <path className="si-tick" d="M122 146Q160 156 198 146" />
      {drops(honey, -1)}{drops(dew, 1)}
    </svg>}>
    <Stepper label="Spoons of honey" value={honey} min={0} max={honey + room} onChange={setHoney} />
    <Stepper label="Spoons of dew" value={dew} min={0} max={dew + room} onChange={setDew} />
    <AnswerEntry {...entry} unit="spoons" />
  </Workspace>;
}

export function NectarInstrument({ plan, ...entry }: EntryProps & { plan: NectarGlass }) {
  return plan.mode === "vial" ? <VialGlass plan={plan} {...entry} /> : <TastingSaucer plan={plan} {...entry} />;
}
