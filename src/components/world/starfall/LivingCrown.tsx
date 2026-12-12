"use client";

import { useEffect, useRef, useState } from "react";
import { PearBasket } from "./PearBasket";
import type { Fruit } from "@/contracts/remembering-tree";
import type { Skill } from "@/contracts/starfall";
import { useGardenShell } from "@/components/shell/GardenShell";

/** Coordinates follow the inked limbs of the painting, in a 100 × 125 frame. */
const limbs = [
  [34, 64, "M50 88 Q43 76 45 68 Q43 63 34 64"],
  [15, 59, "M34 64 Q25 63 15 59"],
  [62, 60, "M49 84 Q42 64 62 60"],
  [83, 54, "M62 60 Q72 59 83 54"],
  [33, 43, "M46 69 C53 54 43 51 33 43"],
  [14, 38, "M33 43 Q27 36 14 38"],
  [54, 39, "M47 58 Q54 51 54 39"],
  [76, 31, "M54 39 Q68 38 76 31"],
  [44, 20, "M54 39 C51 30 43 37 44 20"],
] as const;
export const CROWN_SIZE = limbs.length;
export const stage = (skill?: Skill) => !skill?.wins ? "bud" : (skill.bestInterval ?? 0) >= 2 ? "bloom" : "leaf";
const icon = (item: string) => "/art/starfall/archive/" + item + ".webp";
const spot = (x: number, y: number) => ({ left: x + "%", top: y * 0.8 + "%" });

export type CrownNode = { id: string; star?: boolean; name: string; state: ReturnType<typeof stage>; ready: boolean; text: string };
type Props = {
  nodes: CrownNode[]; current: string; onPick: (id: string) => void;
  initialFruit?: string; fruit: Fruit[]; basket: number; busy: boolean; compass: boolean;
  harvest: (id: string) => Promise<boolean>; cottage: () => void;
};

export function LivingCrown({ nodes, current, onPick, fruit: all, initialFruit, basket, busy, compass, harvest, cottage }: Props) {
  const { quietMode } = useGardenShell();
  const [drop, setDrop] = useState<{ id: string; slot: number }>();
  const [delivered, setDelivered] = useState("");
  const timeout = useRef<number>(0);
  const open = useRef(true);
  const basketButton = useRef<HTMLButtonElement>(null);
  const [fruitId, setFruitId] = useState(initialFruit ?? "");
  const fruit = all.filter(item => !item.keepsake);
  const inBasket = Math.max(0, basket - Number(!!drop));
  const selected = fruit.find(item => item.id === fruitId) ?? fruit[0];
  const visible = fruit.slice(0, 2);
  if (selected && !visible.includes(selected)) visible[0] = selected;
  const firstSlot = visible[0] ? all.indexOf(visible[0]) % 2 : 0;
  const slotOf = (item: Fruit) => visible[0] === item ? firstSlot : 1 - firstSlot;
  const occupied = (slot: number) => visible.some(item => slotOf(item) === slot && slot !== drop?.slot);
  useEffect(() => {
    open.current = true;
    return () => { open.current = false; window.clearTimeout(timeout.current); };
  }, []);
  async function pick(item: Fruit, slot: number) {
    if (busy || drop) return;
    if (!await harvest(item.id) || !open.current) return;
    setDelivered(item.title);
    const still = quietMode || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!still) {
      setDrop({ id: item.id, slot });
      timeout.current = window.setTimeout(() => setDrop(undefined), 1200);
    }
    basketButton.current?.focus({ preventScroll: true });
  }
  const active = nodes.find(item => item.id === current);
  return <div className="sf-crown-frame">
    <div className="sf-crown" role="group" aria-label="Living branches">
      <img src="/art/starfall/tree.webp" className="sf-crown-art" alt="The Remembering Tree shelters a lamp-lit cottage above the lake." />
      <svg aria-hidden="true" className="sf-veins" viewBox="0 0 100 125">
        <path d="M35 102 Q44 98 47 85 T48 70" data-lit={nodes.some(item => item.state !== "bud")} />
        {nodes.map((item, i) => <path d={limbs[i][2]} key={item.id} pathLength="1" data-lit={item.state !== "bud"}
          data-selected={item.id === current} style={{ animationDelay: (i * 45) + "ms" }} />)}
        {occupied(0) && <path d="M34 64 Q27 67 23 74" data-lit="true" />}
        {occupied(1) && <path d="M62 60 Q74 65 76 73" data-lit="true" />}
      </svg>
      <div className="sf-glimmers" aria-hidden="true">{Array.from({ length: 21 }, (_, index) =>
        <i key={index} style={{ ...spot((index * 31 % 87) + 7, (index * 23 % 66) + 13), animationDelay: -index * 1.2 + "s" }} />)}</div>
      {nodes.map((item, i) => {
        const [x,y] = limbs[i];
        return <button key={item.id} type="button" className="sf-shoot" aria-pressed={current === item.id}
          data-stage={item.state} data-ready={item.ready} aria-label={item.name + " · " + item.text}
          title={item.name + " · " + item.text} onClick={() => onPick(item.id)} style={spot(x, y)}>
          <img src={icon(item.state)} draggable={false} alt="" />
          {item.star && <svg className="sf-leaf-star" aria-hidden="true" viewBox="0 0 32 32">
            <path d="M16 1Q18 13 31 16Q18 18 16 31Q14 18 1 16Q14 13 16 1Z" />
          </svg>}
        </button>;
      })}
      {compass && <img className="sf-crown-compass" src={icon("compass")} alt="Nell’s compass" />}
      {visible.map(pear => slotOf(pear) !== drop?.slot && <button type="button" key={pear.id} className="sf-ripe" data-slot={slotOf(pear)} title={pear.title}
        disabled={busy || !!drop} aria-label={"Gather " + pear.title} onClick={() => pick(pear, slotOf(pear))}>
        <img src={icon("pear")} alt="" />
      </button>)}
      <button type="button" ref={basketButton} className="sf-crown-basket" onClick={cottage} aria-label={"Open cottage basket · " + basket + (basket === 1 ? " pear" : " pears")}>
        <PearBasket count={inBasket} />
        {inBasket > 0 && <span className="sf-fruit-count">{inBasket}</span>}
      </button>
      {drop && <img key={drop.id} className="sf-tumbling" data-slot={drop.slot} src={icon("pear")} alt="" />}
      <div className="sf-crown-caption" aria-live="polite">{active?.name}<small>{active?.text}</small></div>
    </div>
    <div className="sf-harvest">
      {!!selected && <>
        {fruit.length > 1 && <select value={selected.id} onChange={e => {
            const next = fruit.find(item => item.id === e.target.value);
            if (!next) return;
            setFruitId(next.id);
            if (next.skills[0]) onPick(next.skills[0]);
          }} className="sf-input" aria-label="Ripe fruit">
          {fruit.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
        </select>}
        <button type="button" className="sf-btn" disabled={busy || !!drop} onClick={() => pick(selected, slotOf(selected))}>
          {fruit.length > 1 ? "Gather pear" : "Gather " + selected.title}
        </button>
      </>}
      <button type="button" className="sf-link" onClick={cottage}>Root Cottage</button>
      {delivered && <small role="status">{delivered} is in the basket. Invite someone for tea in the cottage.</small>}
    </div>
  </div>;
}

export function GrowthLegend({ leaves, blooms, fruit, shared }: { leaves: number; blooms: number; fruit: number; shared: number }) {
  return <div className="sf-growth">
    {([["leaf", leaves, "Leaves"], ["bloom", blooms, "Blooms"], ["pear", fruit, "Ripe"], ["basket", shared, "Shared"]] as const).map(([art, n, label]) =>
      <span key={label}><img src={icon(art)} alt="" /><b>{n}</b> {label}</span>)}
  </div>;
}
