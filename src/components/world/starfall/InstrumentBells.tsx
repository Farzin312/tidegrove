import { useState } from "react";
import type { BellBench } from "@/contracts/instruments";
import { AnswerEntry, Stepper, Workspace, type EntryProps } from "./InstrumentParts";

const WIDTH = 320;
const FOOT = 146;

/** One wired stem, bowed away from the tie. Bells hang on alternate sides. */
function Sprig({ root, top, bells }: { root: number; top: number; bells: number }) {
  const at = (t: number) => {
    const bend = root + (top - root) * 0.35;
    return [(1 - t) ** 2 * root + 2 * t * (1 - t) * bend + t * t * top, FOOT - 120 * t];
  };
  const [bendX, bendY] = [root + (top - root) * 0.35, FOOT - 60];
  return <g className="si-grow" style={{ transformOrigin: `${root}px ${FOOT}px` }}>
    <path className="si-stem" d={`M${root} ${FOOT}Q${bendX} ${bendY} ${top} ${FOOT - 120}`} />
    {bells === 0 ? Array.from({ length: 9 }, (_, index) => {
      const [x, y] = at(0.28 + index * 0.085);
      const span = 13 - index * 1.1;
      return <path key={index} className="si-frond" d={`M${x} ${y}q${-span / 2} -7 ${-span} -3q${span / 2} 6 ${span} 3q${span / 2} -7 ${span} -3q${-span / 2} 6 ${-span} 3`} />;
    }) : <>
      <path className="si-frond" d={`M${at(0.16)[0]} ${at(0.16)[1]}q8 -13 16 -10q-4 11 -16 10`} />
      {Array.from({ length: bells }, (_, index) => {
        const [x, y] = at(1 - index * Math.min(0.17, 0.78 / bells));
        const side = index % 2 ? 1 : -1;
        return <g key={index} transform={`translate(${x + side * 7} ${y + 5})`}>
          <path className="si-stem" d={`M${-side * 7} -5Q${-side * 2} -9 0 -4`} />
          <path className="si-bell" d="M-2 -5Q0 -7 2 -5C5 -3 4 3 7 7L3.4 6.4L0 9L-3.4 6.4L-7 7C-4 3 -5 -3 -2 -5Z" />
          <path className="si-bell-vein" d="M0 -4V6M-2.4 -2Q-2 3 -3.6 5M2.4 -2Q2 3 3.6 5" />
        </g>;
      })}
    </>}
  </g>;
}

export function BellInstrument({ plan, ...entry }: EntryProps & { plan: BellBench }) {
  const { basket, bells, fern, room } = plan;
  const [size, setSize] = useState(bells ?? 1);
  const [moves, setMoves] = useState<Array<number | "tie">>([]);
  const bundles: number[][] = [[]];
  for (const move of moves) {
    if (move === "tie") bundles.push([]);
    else bundles.at(-1)!.push(move);
  }
  const tied = bundles.length - 1;
  const open = bundles[tied];
  const full = room > 0 && tied === room;
  const used = moves.reduce<number>((sum, move) => move === "tie" ? sum : sum + move, 0);
  const left = basket === null ? Infinity : basket - used;
  const crowded = open.length >= (room ? 6 : 8);
  const slot = WIDTH / Math.max(1, room);
  const unit = bells === null ? "bells per stem" : basket === null ? "bells" : undefined;

  const loads = bundles.slice(0, tied).map((group, index) => `Bundle ${index + 1}: ${group.join(", ")} bells.`);
  const sentence = full ? "The bench is full. Picture the rest of the order."
    : open.length ? `${room ? "Loose stems" : "Stems"} carry ${open.join(", ")}.` : tied ? "" : "Wire a stem to begin.";
  return <Workspace scene="bells" status={<>
    {basket !== null && <b>{left} left in the basket. </b>}{loads.join(" ")} {sentence}
  </>} stage={<svg viewBox={`0 0 ${WIDTH} 172`} aria-hidden="true">
    <path className="si-plank" d="M0 150H320V172H0Z" />
    <path className="si-grain" d="M0 157Q80 153 150 158T320 156M0 166Q120 162 210 167T320 164" />
    {room > 0 && Array.from({ length: room }, (_, index) =>
      <ellipse key={index} className="si-rest" cx={slot * (index + 0.5)} cy="152" rx="30" ry="5" />)}
    {bundles.map((group, index) => index < Math.max(1, room) && <g key={index}>
      {group.map((count, place) => {
        const middle = slot * (index + 0.5);
        const gap = Math.min(room === 2 ? 25 : 38, (slot - 24) / Math.max(1, group.length));
        const top = middle + (place - (group.length - 1) / 2) * gap;
        return <Sprig key={place} bells={count} top={top} root={room ? middle + (top - middle) * (index < tied ? 0.1 : 0.45) : top} />;
      })}
      {index < tied && <g className="si-grow" style={{ transformOrigin: `${slot * (index + 0.5)}px 130px` }}>
        <path className="si-twine" d={`M${slot * (index + 0.5) - 11} 128h22M${slot * (index + 0.5) - 10} 132h20M${slot * (index + 0.5)} 130c-18 -14 -24 4 -2 2c18 -14 26 4 4 2l8 13m-9 -13l-9 12`} />
      </g>}
    </g>)}
  </svg>}>
    {bells === null && <Stepper label="Bells on each stem" value={size} min={1} max={9} onChange={value => { setSize(value); setMoves([]); }} />}
    <div className="si-row">
      <button type="button" className="si-key" disabled={full || crowded || left < size} onClick={() => setMoves([...moves, size])}>Wire a stem</button>
      {fern && <button type="button" className="si-key" disabled={full || crowded} onClick={() => setMoves([...moves, 0])}>Add fern</button>}
      {room > 0 && <button type="button" className="si-key" disabled={full || !open.length} onClick={() => setMoves([...moves, "tie"])}>Tie bundle</button>}
      <button type="button" className="si-key" disabled={!moves.length} onClick={() => setMoves(moves.slice(0, -1))}>Undo</button>
    </div>
    <AnswerEntry {...entry} unit={unit} />
  </Workspace>;
}
