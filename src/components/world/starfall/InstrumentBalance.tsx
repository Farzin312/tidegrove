import { useState } from "react";
import { panWeight, pouchWeight, type FordBalance, type Pan } from "@/contracts/instruments";
import { AnswerEntry, Workspace, type EntryProps } from "./InstrumentParts";

type Side = "both" | "left" | "right";
type Load = { left: Pan; right: Pan };

function formula({ pouches, stones }: Pan) {
  const bag = pouches === 0 ? "" : pouches === 1 ? "x" : pouches + "x";
  if (!bag) return String(stones).replace("-", "−");
  return stones === 0 ? bag : `${bag} ${stones < 0 ? "−" : "+"} ${Math.abs(stones)}`;
}

const Pouch = () => <>
  <path className="si-pouch" d="M-5 -13C-12 -8 -12 0 0 0S12 -8 5 -13Z" />
  <path className="si-pouch" d="M-5 -13L-8 -19Q0 -15 8 -19L5 -13Z" />
  <path className="si-cord" d="M-6 -13H6M4 -13l5 5" />
</>;

const Token = ({ stone }: { stone?: boolean }) => <svg className="si-token" viewBox="-13 -21 26 23" aria-hidden="true">
  {stone ? <path className="si-stone" d="M-9 -1Q-11 -15 0 -17Q11 -14 9 -1Z" /> : <Pouch />}
</svg>;

/** Pouches at the bottom, then ten-stones, then single stones. Lilies float above. */
export function Hoard({ load }: { load: Pan }) {
  const stones = Math.max(0, load.stones);
  const items = [
    ...Array.from({ length: load.pouches }, () => ({ kind: "pouch", width: 23, height: 21 })),
    ...Array.from({ length: Math.floor(stones / 10) }, () => ({ kind: "ten", width: 29, height: 18 })),
    ...Array.from({ length: stones % 10 }, () => ({ kind: "one", width: 11.5, height: 11 })),
  ];
  const rows: Array<{ kind: string; width: number; height: number; items: number }> = [];
  for (const item of items) {
    const row = rows.at(-1);
    if (row?.kind === item.kind && (row.items + 1) * item.width <= 118) row.items++;
    else rows.push({ ...item, items: 1 });
  }
  let height = 0;
  return <>
    {rows.map((row, level) => {
      const y = -height;
      height += row.height;
      return Array.from({ length: row.items }, (_, index) =>
        <g key={level + "-" + index} transform={`translate(${(index - (row.items - 1) / 2) * row.width} ${y})`}>
          <g className="si-drop">{row.kind === "pouch" ? <Pouch /> : row.kind === "ten" ? <>
            <rect className="si-ten" x="-13.5" y="-17" width="27" height="16" rx="5" /><text className="si-mark" y="-4.5">10</text>
          </> : <path className="si-stone" d="M-5 -1Q-6 -9 0 -10Q6 -8 5 -1Z" />}</g>
        </g>);
    })}
    {load.stones < 0 && Array.from({ length: -load.stones }, (_, index) => {
      const row = Math.floor(index / 6);
      const inRow = Math.min(6, -load.stones - row * 6);
      return <g key={index} transform={`translate(${(index % 6 - (inRow - 1) / 2) * 20} ${-height - 12 - row * 15})`}>
        <path className="si-cord" d="M0 0V9" />
        <path className="si-lily" d="M0 1C-9 1 -9 -5 -8 -7Q-5 -6 -4 -3Q-4 -9 0 -11Q4 -9 4 -3Q5 -6 8 -7C9 -5 9 1 0 1Z" />
      </g>;
    })}
  </>;
}

export function BalanceInstrument({ plan, ...entry }: EntryProps & { plan: FordBalance }) {
  const [trail, setTrail] = useState<Load[]>([{ left: plan.left, right: plan.right }]);
  const [side, setSide] = useState<Side>("both");
  const load = trail.at(-1)!;
  const each = pouchWeight(plan);
  const tip = panWeight(load.left, each) - panWeight(load.right, each);
  const tilt = Math.sign(tip) * Math.min(9, 3 + Math.abs(tip) / 2);
  const sides = side === "both" ? (["left", "right"] as const) : [side];
  const can = (stones: number, pouches = 0) => sides.every(key =>
    (stones >= 0 || load[key].stones + stones >= 0) && load[key].stones + stones <= 99 && load[key].pouches + pouches >= 0);
  const move = (stones: number, pouches = 0) => {
    const next = { ...load };
    for (const key of sides) next[key] = { pouches: load[key].pouches + pouches, stones: load[key].stones + stones };
    setTrail([...trail, next]);
  };
  const sink = Math.sin(tilt * Math.PI / 180) * 96;
  const finding = plan.pouch === null && !plan.proof;
  return <Workspace scene="crown" status={
    tip === 0 ? `The ford is calm. x is the weight of one pouch${load.left.stones < 0 ? " and each lily takes away 1" : ""}.`
      : `The ${tip > 0 ? "left" : "right"} antler is heavier.${finding ? " Undo, or do the same on the other side." : ""}`
  } stage={<>
    <svg viewBox="0 0 320 176" aria-hidden="true" data-tipped={tip !== 0}>
      <path className="si-water" d="M0 164Q20 158 40 164T80 164T120 164T160 164T200 164T240 164T280 164T320 164V176H0Z" />
      <path className="si-stag" d="M160 60C150 60 143 66 145 78L150 104C152 114 156 118 160 118S168 114 170 104L175 78C177 66 170 60 160 60Z" />
      <path className="si-stag" d="M146 72C134 62 126 64 122 66C127 78 136 82 147 80ZM174 72C186 62 194 64 198 66C193 78 184 82 173 80Z" />
      <path className="si-stag" d="M150 110C144 130 138 148 134 164H186C182 148 176 130 170 110Q160 124 150 110Z" />
      <path className="si-antler-line" d="M151 86q3 -3 6 0M163 86q3 -3 6 0M156 110q4 4 8 0M148 132Q160 142 172 132M144 146Q160 158 176 146" />
      <g className="si-tilt" style={{ transform: `rotate(${-tilt}deg)`, transformOrigin: "160px 58px" }}>
        {[1, -1].map(flip => <path key={flip} className="si-antler" transform={`translate(160 58) scale(${flip} 1)`}
          d="M4 4C10 -22 34 -18 58 -14S88 -14 96 -8M22 -15C20 -30 26 -38 30 -44M46 -16C46 -28 52 -36 58 -40M72 -14C74 -24 80 -30 86 -32" />)}
        <path className="si-moon" d="M160 8A11 11 0 1 0 171 22A9 9 0 0 1 160 8Z" />
      </g>
      {([["left", 64, sink], ["right", 256, -sink]] as const).map(([key, x, y]) =>
        <g key={key} className="si-tilt" style={{ transform: `translate(${x}px, ${y.toFixed(2)}px)` }}>
          <path className="si-cord" d="M0 50L-58 140M0 50L58 140" />
          <path className="si-pan" d="M-62 140H62Q50 152 0 152T-62 140Z" />
          <g transform="translate(0 140)"><Hoard load={load[key]} /></g>
        </g>)}
    </svg>
    <div className="si-equation" aria-live="polite">
      <b>{formula(load.left)}</b>
      <span role="img" aria-label={tip === 0 ? "balances" : tip > 0 ? "outweighs" : "weighs less than"}>{tip === 0 ? "=" : tip > 0 ? ">" : "<"}</span>
      <b>{formula(load.right)}</b>
    </div>
  </>}>
    <div className="si-choice" role="group" aria-label="Which side to change">
      {(["both", "left", "right"] as const).map(key =>
        <button key={key} type="button" className="si-key" aria-pressed={side === key} onClick={() => setSide(key)}>{key === "both" ? "Both" : key === "left" ? "Left" : "Right"}</button>)}
    </div>
    <div className="si-row">
      <button type="button" className="si-key" aria-label="Take 1 stone" disabled={!can(-1)} onClick={() => move(-1)}>−1 <Token stone /></button>
      <button type="button" className="si-key" aria-label="Take 5 stones" disabled={!can(-5)} onClick={() => move(-5)}>−5 <Token stone /></button>
      <button type="button" className="si-key" aria-label="Add 1 stone" disabled={!can(1)} onClick={() => move(1)}>+1 <Token stone /></button>
      <button type="button" className="si-key" aria-label="Take 1 pouch" disabled={!can(0, -1)} onClick={() => move(0, -1)}>−1 <Token /></button>
      <button type="button" className="si-key" disabled={trail.length < 2} onClick={() => setTrail(trail.slice(0, -1))}>Undo</button>
    </div>
    <AnswerEntry {...entry} unit="stones" />
  </Workspace>;
}
