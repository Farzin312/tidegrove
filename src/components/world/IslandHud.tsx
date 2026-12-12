"use client";

import { useEffect, useRef, useState, type MutableRefObject } from "react";
import { useGardenShell } from "@/components/shell/GardenShell";
import { JournalEntry, WayfarerJournal } from "@/components/shell/WayfarerJournal";
import { GardenGlyph } from "@/components/art/GardenGlyphs";
import type { IslandPlace } from "@/contracts/island-interaction";
import { SPELLS, VirtualThumbstick, keepCanvasFocus } from "./SanctuaryHudParts";
import type { HotkeySpellKind, SpellKind } from "./world-types";
import { IslandViewMenu, type ViewControls } from "./IslandViewMenu";
import { modes, graphics, graphicsMode, type Graphics } from "./graphics";
import { IslandMusic } from "./WorldMusic";
import { nextView } from "./island-camera";
import "./island-hud.css";

type Panel = "character" | "archipelago" | "quests" | "trajectory" | "crossroads" | "weather" | "vitality" | "sow";
export type AdventurePage = "story" | "tree" | "gear" | "atlas" | "dungeons" | "together" | "duels" | "cottage" | "books";
type Tools = "view" | "journal" | "travel" | "tend" | null;
interface Props extends ViewControls {
  quality: Graphics; adjust: (value: Graphics) => void;
  island: string; realm: IslandPlace; rank: string; weather: string; empty: boolean;
  resume: string; objective: string; objectivePage: AdventurePage; choicePending: boolean; encounterCount: number; pending: number;
  direct: boolean; blocked: boolean; busy: SpellKind | null;
  joystick: MutableRefObject<{ x: number; y: number }>;
  visit: (realm: IslandPlace) => void; spell: (kind: HotkeySpellKind) => void;
  show: (drawer: Panel) => void; guide: () => void; play: (page: AdventurePage) => void;
  selection: boolean; vista: boolean; setVista: (open: boolean) => void;
}
const journalPages: [AdventurePage, string, string, string][] = [
  ["story", "Adventure", "Continue the story", "starfall/archive/gold"],
  ["tree", "Remembering Tree", "Follow your knowledge", "stage-tree"],
  ["together", "Together", "Solve with a friend", "starfall/together/ferry"],
  ["cottage", "Root Cottage", "Fruit and keepsakes", "starfall/archive/basket"],
  ["dungeons", "Dungeons", "Explore and build", "starfall/archive/chest"],
  ["atlas", "Learning Atlas", "Choose your path", "hud-guide"],
  ["books", "Story studio", "Write or join a class story", "starfall/archive/folio"],
];

const stops = [
  ["sunlit_spring", "Spring", "Optional wellbeing journal", 20, 32],
  ["starlight_terrace", "Observatory", "Meet Bramble", 78, 23],
  ["meadow_hearth", "Cottage", "Return to the tree", 50, 47],
  ["wildrose_hedge", "Hedge", "Pip’s seed stall", 22, 63],
  ["crossroads", "Crossroads", "Daily choice", 76, 66],
  ["lantern_pier", "Pier", "Meet Barnaby", 50, 85],
] as const;

export function IslandMap({ realm, visit }: Pick<Props, "realm" | "visit">) {
  return <div className="island-chart__map">
        <img src="/art/starfall/places/island.webp" alt="" />
        {stops.map(([id, label, title, x, y]) =>
          <button type="button" key={id} title={title} aria-label={label + " · " + title} aria-current={id === realm ? "location" : undefined}
            onClick={() => { visit(id); }} style={{ left: x + "%", top: y + "%" }}>{label}</button>)}
      </div>;
}

function IslandChart({ island, realm, visit, close, show, direct, play, setVista }: Props & { close: () => void }) {
  const chart = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = chart.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return <dialog className="island-chart" ref={chart} aria-labelledby="island-name"
    onCancel={event => { event.preventDefault(); close(); }} onClick={event => { if (event.target === event.currentTarget) close(); }}>
    <div>
      <header><h2 id="island-name">{island}</h2>
        <button type="button" aria-label="Close map" onClick={close}><GardenGlyph name="close" /></button>
      </header>
      <IslandMap realm={realm} visit={id => { close(); visit(id); }} />
      <p>{direct ? "Choose a place to open it." : "Choose a place to travel. You’re at the " + stops.find(stop => stop[0] === realm)?.[1] + "."}</p>
      <footer>
        <button type="button" onClick={() => { close(); show("archipelago"); }}>Sail to other islands</button>
        {!direct && <button type="button" onClick={() => { close(); setVista(true); }}>View whole tree</button>}
        <button type="button" onClick={() => { close(); play("tree"); }}>Knowledge tree</button>
      </footer>
    </div>
  </dialog>;
}

export function IslandHud(props: Props) {
  const { island, realm, weather, resume, objective, blocked, busy, choicePending, encounterCount,
    joystick, show, guide, lens, play, spell, direct, selection } = props;
  const shell = useGardenShell();
  const [tools, setTools] = useState<Tools>(null);
  const close = () => setTools(null);
  const tray = useRef<HTMLDivElement>(null);
  const viewButton = useRef<HTMLButtonElement>(null);
  const toolButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (blocked) setTools(null);
  }, [blocked]);
  useEffect(() => {
    if (blocked || props.vista) return;
    const dismiss = (event: PointerEvent) => {
      if ((tools === "tend" || tools === "view") && !tray.current?.contains(event.target as Node)) setTools(null);
    };
    const shortcuts = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey ||
        (event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable=true], dialog[open]"))) return;
      if (event.key === "Escape" && tools === "view") { setTools(null); viewButton.current?.focus(); return; }
      if (!direct && event.code === "KeyC") { lens.change(nextView(lens.view.mode)); return; }
      if (event.key === "Escape" && tools === "tend") { setTools(null); toolButton.current?.focus(); return; }
      if (event.key.toLowerCase() === "j") setTools("journal");
      if (event.key.toLowerCase() === "m") setTools("travel");
    };
    document.addEventListener("keydown", shortcuts);
    document.addEventListener("pointerdown", dismiss);
    return () => {
      document.removeEventListener("keydown", shortcuts);
      document.removeEventListener("pointerdown", dismiss);
    };
  }, [tools, blocked, props.vista, direct, lens]);
  const action = (callback: () => void) => () => { close(); callback(); };
  const enter = (page: AdventurePage) => action(() => play(page));
  const panel = (id: Panel) => action(() => show(id));
  const place = stops.find(item => item[0] === realm)?.[1];
  const journal = tools === "journal";
  const firstQuest = props.objectivePage === "story" && (!objective || objective === "Lantern Pier");
  if (props.vista && !direct) return <div className="island-vista island-corners">
    <button type="button" className="island-key" onClick={() => props.setVista(false)}>
      <GardenGlyph name="close" /> Back to island
    </button>
    <button type="button" className="island-key" onClick={() => { props.setVista(false); play("tree"); }}>
      <img src="/art/stage-tree.webp" width={36} height={36} alt="" /> My knowledge
    </button>
  </div>;
  return <>
    <div className="island-corners">
      <button type="button" className="island-key" onClick={() => setTools("journal")}
        aria-haspopup="dialog" aria-expanded={journal} aria-keyshortcuts="J" title="Open the journal (J)">
        <img src="/art/asterweave/crest.webp" width="40" height="40" alt="" />Journal
      </button>
      <button type="button" className="island-quest" onClick={enter(props.objectivePage)} aria-haspopup="dialog">
        <img src="/art/starfall/archive/gold.webp" width="37" height="37" alt="" />
        <span><small>{resume || (firstQuest ? "Start here" : "Adventure")}</small><strong>{objective || "Lantern Pier"}</strong></span>
      </button>
    </div>
    <div className="island-edge" data-selected={selection}>
      {!direct && <VirtualThumbstick joystickRef={joystick} />}
      <div className="island-kit" ref={tray}>
        {tools === "view" && <IslandViewMenu lens={lens} close={close} emote={props.emote} vista={action(() => props.setVista(true))} />}
        {!direct && <button type="button" ref={viewButton} title="Camera and gestures (C to cycle views)" aria-keyshortcuts="C"
          aria-expanded={tools === "view"} onClick={() => setTools(tools === "view" ? null : "view")}>
          <img src="/art/hud-horizon.webp" alt="" width="34" height="34" />View
        </button>}
        {tools === "tend" &&
          <nav className="spell-deck" aria-label="Garden actions">
            {SPELLS.filter(item => !props.empty || item.kind === "plant").map(item => <button key={item.kind} type="button" className="spell-card" title={item.hint}
              aria-keyshortcuts={item.keyHint} disabled={!!busy} aria-busy={busy === item.kind}
              onMouseDown={keepCanvasFocus} onClick={action(() => spell(item.kind))}>
              <img src={item.art} width={36} height={36} alt="" draggable={false} />
              <span>{item.label}</span><kbd>{item.keyHint}</kbd>
            </button>)}
          </nav>}
        <button type="button" aria-keyshortcuts="M" title={"Island map (M) · " + place} aria-haspopup="dialog"
          aria-expanded={tools === "travel"} onClick={() => setTools("travel")}>
          <img src="/art/weather-compass.webp" alt="" width="34" height="34" />Map
        </button>
        <button type="button" ref={toolButton} aria-expanded={props.empty ? undefined : tools === "tend"} onClick={props.empty ? panel("sow") : () => setTools(tools === "tend" ? null : "tend")}>
          <img src="/art/watering-can.webp" alt="" width="36" height="34" />{props.empty ? "Plant" : "Tend"}
        </button>
      </div>
    </div>
    {journal && <WayfarerJournal shell={shell} onClose={close} title={island + " · " + props.rank} pending={props.pending}
      places={<div className="journal-entries">
        <JournalEntry label="Island map" detail="Visit a place" art="weather-compass" onClick={() => setTools("travel")} />
        {!direct && <JournalEntry label="View whole tree" detail="Look up at the canopy" art="stage-tree" onClick={action(() => props.setVista(true))} />}
        <JournalEntry label="Islands" detail={encounterCount ? encounterCount + " drift spirits" : "Set sail"} art="hud-archipelago" onClick={panel("archipelago")} />
        <JournalEntry label="Sunlit Spring" detail="Optional wellbeing journal" art="hud-vitality" onClick={panel("vitality")} />
        <JournalEntry label="Crossroads" detail={choicePending ? "A choice awaits" : "Today’s path"} art="hud-crossroads" onClick={panel("crossroads")} />
        <JournalEntry label="Horizon" detail={weather} art="hud-horizon" onClick={panel("trajectory")} />
        <JournalEntry label="Paths & Aims" detail="Habits, goals and play style" art="hud-aims" onClick={panel("quests")} />
        <JournalEntry label="Weather" detail="Choose a sky" art="weather-compass" onClick={panel("weather")} />
        <JournalEntry label="Field guide" detail="Tour and controls" art="hud-guide" onClick={action(guide)} />
      </div>}
      settings={<>
        <IslandMusic />
        <label className="island-quality">Graphics on this device
          <select value={props.quality} onChange={event => props.adjust(graphicsMode(event.target.value))}>
            {Object.entries(modes).map(([key, label]) => <option value={key} key={key}>
              {key === "auto" ? label + " · " + modes[graphics("auto")] : label}
            </option>)}
          </select>
        </label>
        {graphics(props.quality) === "paper" && <small>Illustrated battles use your equipped tool and a standard traveller outfit. Your custom look stays saved.</small>}
        <div className="journal-entries">
        <JournalEntry label="Paths & Aims" detail="Play style, habits and goals" art="hud-aims" onClick={panel("quests")} />
        <JournalEntry label="Sky and weather" detail={weather} art="weather-compass" onClick={panel("weather")} />
        <JournalEntry label="Field guide" detail="Controls and island tour" art="hud-guide" onClick={action(guide)} />
        {!direct && <JournalEntry label="Reset camera" detail="Look over your shoulder" art="hud-horizon" onClick={action(() => lens.change("reset"))} />}
      </div></>}>
      <div className="journal-entries">
        {journalPages.map(([page, label, detail, art]) => <JournalEntry key={page} label={label}
          detail={page === props.objectivePage ? resume || objective || detail : detail} art={art} onClick={enter(page)} />)}
        <JournalEntry label="Wayfarer" detail="Appearance and familiar" art="hud-wayfarer" onClick={panel("character")} />
        <JournalEntry label="Gear & badges" detail="Choose a relic" art="starfall/relics/crown" onClick={enter("gear")} />
        <JournalEntry label="Map" detail="Visit places on the island" art="weather-compass" onClick={() => setTools("travel")} />
        <JournalEntry label="Duels" detail="Challenge a friend" art="spell-storm-sight" onClick={enter("duels")} />
      </div>
    </WayfarerJournal>}
    {tools === "travel" && <IslandChart {...props} close={close} />}
  </>;
}
