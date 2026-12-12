import type { ReactNode } from "react";
import { traceDesign } from "@/contracts/workshop";
import { LAMP_PLACES, POUCH, asBits, programLines, type ChapterId, type Settings } from "./explorations";
import { Hoard } from "./InstrumentBalance";
import { LampArt } from "./InstrumentSignal";
import { Skiff } from "./InstrumentTide";
import { MachineReadout } from "./Mechanism";
import { wheelPath } from "./workshop-motion";

const row = (count: number, draw: (index: number) => ReactNode) => Array.from({ length: count }, (_, index) => draw(index));
const Plate = ({ children, height = 132 }: { children: ReactNode; height?: number }) =>
  <svg viewBox={`0 0 320 ${height}`} aria-hidden="true">{children}</svg>;

/** Twelve lamps or fourteen seats keep one size, so a changed count is easy to see. */
function Places({ count, wide, children }: { count: number; wide: number; children: (index: number) => ReactNode }) {
  return <Plate>{row(count, index => {
    const level = Math.floor(index / wide);
    const line = Math.min(wide, count - level * wide);
    return <g key={index} transform={`translate(${160 + (index % wide - (line - 1) / 2) * 42 - 18} ${(count > wide ? 8 : 38) + level * 62}) scale(1.5)`}>{children(index)}</g>;
  })}</Plate>;
}

/** Pictures only. The sentence beside each one carries the same facts for a screen reader. */
export function LessonScene({ topic, now, turn }: { topic: ChapterId; now: Settings; turn: (id: string, value: number) => void }) {
  switch (topic) {
    case "pier": return <Places count={now.total} wide={6}>{index => <>
      {index < now.lit && <circle className="lw-glow" cx="12" cy="19" r="13" />}
      <path className="lw-line" d="M9 6C5 -1 19 -1 15 6M6 7h12l3 4H3zM5 12h14l-2 13H7zM4 26h16" />
      {index < now.lit ? <path className="si-flame" d="m12 13 3 6-3 4-3-4z" /> : <path className="lw-line" d="M12 24v-4" />}
    </>}</Places>;
    case "keeper": return <Places count={now.seats} wide={7}>{index => {
      const taken = index < now.people;
      return <>
        <path className="lw-seat" data-state={taken ? "taken" : index < now.people + now.kept ? "kept" : "open"} d="M4 19v-9Q4 4 12 4T20 10v9ZM2 20h20v4H2z" />
        <path className="lw-line" d="M5 24v5m14-5v5" />
        {taken ? <path className="lw-person" d="M12 5a3 3 0 1 1 0 6 3 3 0 0 1 0-6ZM6 19q0-7 6-7t6 7Z" />
          : index < now.people + now.kept && <path className="lw-ribbon" d="M4 15L20 8" />}
      </>;
    }}</Places>;
    case "bells": return <Plate>{row(now.stems, stem => {
      const x = 160 + (stem - (now.stems - 1) / 2) * 48;
      return <g key={stem}>
        <path className="si-stem" d={`M${x} 128Q${x - 5} 60 ${x} 6`} />
        {row(now.bells, bell => <g key={bell} transform={`translate(${x + 9} ${16 + bell * 19})`}>
          <path className="si-stem" d="M-10 -8Q-4 -11 0 -5" /><path className="si-bell" d="M-2 -5Q0 -7 2 -5C5 -3 4 3 7 7L3.4 6.4L0 9L-3.4 6.4L-7 7C-4 3 -5 -3 -2 -5Z" />
        </g>)}
      </g>;
    })}</Plate>;
    case "wings": {
      const band = 284 / now.bands;
      return <Plate height={96}>
        <rect className="si-glass" x="14" y="20" width="292" height="56" rx="10" />
        {row(now.bands, index => <g key={index}>
          {index < now.filled && <rect className="si-nectar" x={18 + band * index} y="24" width={band} height="48" />}
          {row(now.spoons, spoon => <circle key={spoon} className={index < now.filled ? "lw-spoon" : "lw-empty"}
            cx={18 + band * (index + (spoon + 1) / (now.spoons + 1))} cy="48" r="3.4" />)}
          {index > 0 && <path className="si-band" d={`M${18 + band * index} 20V76`} />}
        </g>)}
      </Plate>;
    }
    case "crown": {
      const left = now.loose - now.taken;
      return <Plate height={150}>
        <path className="si-antler" d="M62 32H258M160 18V146" />
        <path className="si-pan" d="M128 146H192L184 138H136Z" />
        {[62, 258].map((x, index) => <g key={x}>
          <path className="si-cord" d={`M${x} 32L${x - 52} 124M${x} 32L${x + 52} 124`} />
          <path className="si-pan" d={`M${x - 58} 124H${x + 58}Q${x + 46} 134 ${x} 134T${x - 58} 124Z`} />
          <g transform={`translate(${x} 124)`}><Hoard load={index ? { pouches: 0, stones: now.pouches * POUCH + left } : { pouches: now.pouches, stones: left }} /></g>
        </g>)}
      </Plate>;
    }
    case "tides": {
      const metre = 252 / 30;
      return <Plate>
        <path className="si-deep" d="M0 82H320V132H0Z" />
        <path className="si-jetty" d="M0 76H30V81H0ZM6 81V98M22 81V98" />
        {row(7, index => <path key={index} className="si-tick" d={`M${34 + index * 5 * metre} 118v8`} />)}
        {row(now.seconds, index => <path key={index} className="si-buoy" d={`M${34 + now.pace * (index + 1) * metre} 104l5 6l-5 6l-5 -6Z`} />)}
        <Skiff x={34 + now.pace * now.seconds * metre} />
      </Plate>;
    }
    case "stars": return <div className="si-lamps" role="group" aria-label="Tower lamps">
      {LAMP_PLACES.map((worth, place) => {
        const lit = !!(now.value & worth);
        return <button key={worth} type="button" className="si-lamp-key" aria-pressed={lit} aria-label={`Lamp worth ${worth}`}
          onClick={() => turn("value", now.value ^ worth)}>
          <LampArt lit={lit} /><b>{asBits(now.value)[place]}</b><small>{worth}</small>
        </button>;
      })}
    </div>;
    case "gears": {
      const scale = 0.62;
      const [driver, follower] = [now.driver * 3 * scale, now.follower * 3 * scale];
      const seam = 160 + driver - follower;
      return <Plate height={148}>
        {([[now.driver, seam - driver, "lw-driver", 0], [now.follower, seam + follower, "lw-follower", 180 + 180 / now.follower]] as const).map(([teeth, x, look, angle]) =>
          <g key={look} transform={`translate(${x} 74) scale(${scale}) rotate(${angle})`}>
            <path className={look} d={wheelPath(teeth)} /><circle className="lw-hub" r="7" />
            <path className="lw-mark" d={`M10 0H${teeth * 3 - 12}`} />
          </g>)}
      </Plate>;
    }
    case "program": {
      const source = programLines(now).join("\n");
      return <MachineReadout trace={traceDesign({ kind: "program", examples: [], limit: 2 }, source, now.input)} />;
    }
  }
}
