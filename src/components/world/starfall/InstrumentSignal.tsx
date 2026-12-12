import { useState } from "react";
import { pulse, type SignalLamps } from "@/contracts/instruments";
import { AnswerEntry, Workspace, type EntryProps } from "./InstrumentParts";

type Mode<Name extends SignalLamps["mode"]> = Extract<SignalLamps, { mode: Name }>;

export function LampArt({ lit }: { lit: boolean }) {
  return <svg className="si-lamp" viewBox="0 0 44 58" data-lit={lit} aria-hidden="true">
    {lit && <path className="si-rays" d="M22 1V5M5 8l3 3M39 8l-3 3M1 28H5M39 28h4M4 46l4 -3M40 46l-4 -3" />}
    <path className="si-brass" d="M17 9Q17 4 22 4T27 9M12 15L16 9H28L32 15Z" />
    <path className="si-pane" d="M12 15H32L34 44H10Z" />
    <path className="si-brass" d="M8 44H36V50H8Z" />
    {lit ? <path className="si-flame" d="M22 20C30 29 29 40 22 41C15 40 14 31 19 28C19 31 21 32 21 30C21 26 20 24 22 20Z" />
      : <path className="si-shutter" d="M13 21H31M12.5 27H31.5M12 33H32M11.6 39H32.4" />}
    <path className="si-brass-line" d="M22 15V19M12 15L10 44M32 15L34 44" />
  </svg>;
}

function Lamps({ bits, plates, label, fixed, pressed, onPress }: {
  bits: string; plates: boolean; label: string; fixed?: number;
  /** Set when lamps act as buttons. Receives the place counted from the left. */
  onPress?: (place: number) => void; pressed?: (place: number) => boolean;
}) {
  return <div className="si-lamps" role="group" aria-label={label}>
    {[...bits].map((bit, place) => {
      const worth = 2 ** (bits.length - 1 - place);
      const lit = bit === "1";
      const name = `Lamp ${bits.length - place} from the right${plates ? `, worth ${worth}` : ""}`;
      const face = <><LampArt lit={lit} /><b>{bit}</b>{plates && <small>{worth}</small>}</>;
      return onPress ? <button key={place} type="button" className="si-lamp-key" aria-label={`${name}, ${lit ? "lit" : "dark"}`}
        aria-pressed={pressed ? pressed(place) : lit} disabled={place === fixed || !!pressed && !lit} onClick={() => onPress(place)}>{face}</button>
        : <span key={place} className="si-lamp-key" role="img" aria-label={`${name}, ${lit ? "lit" : "dark"}`}>{face}</span>;
    })}
  </div>;
}

function ReadLamps({ plan, ...entry }: EntryProps & { plan: Mode<"read"> }) {
  const [counted, setCounted] = useState<string[]>([]);
  const toggle = (key: string) => setCounted(counted.includes(key) ? counted.filter(item => item !== key) : [...counted, key]);
  const width = plan.flashes[0].length;
  return <Workspace scene="stars" status={counted.length
    ? "Each tray shows what one lit lamp is worth." : "Press a lit lamp to pour its worth into a tray."}
  stage={plan.flashes.map((bits, flash) =>
    <Lamps key={flash} bits={bits} plates={plan.plates} label={plan.flashes.length > 1 ? `Flash ${flash + 1}` : "The flash"}
      pressed={place => counted.includes(flash + "-" + place)} onPress={place => toggle(flash + "-" + place)} />)}>
    <div className="si-rail" role="group" aria-label="Counting trays">
      {counted.map(key => {
        const worth = 2 ** (width - 1 - Number(key.split("-")[1]));
        return <span key={key} role="img" aria-label={`Tray of ${worth}`} style={{ gridTemplateColumns: `repeat(${Math.min(4, worth)}, auto)` }}>
          {Array.from({ length: worth }, (_, index) => <i key={index} />)}
        </span>;
      })}
    </div>
    <AnswerEntry {...entry} unit="decimal" />
  </Workspace>;
}

function SendLamps({ plan, answer, onChange }: EntryProps & { plan: Mode<"send"> }) {
  const bits = answer.padStart(plan.lamps, "0");
  return <Workspace scene="stars" status={answer ? `The tower will send ${bits}.` : "Press a lamp to light it."} stage={<>
    {plan.reading && <p className="si-message">From the hill <b>{plan.reading}</b></p>}
    <Lamps bits={bits} plates={plan.plates} label="Bramble’s signal"
      onPress={place => onChange([...bits].map((bit, index) => index === place ? bit === "1" ? "0" : "1" : bit).join(""))} />
  </>}>
    <AnswerEntry answer={answer} onChange={onChange} bits={plan.lamps} unit="1 lit, 0 dark" />
  </Workspace>;
}

function PatternLog({ plan, ...entry }: EntryProps & { plan: Mode<"patterns"> }) {
  const [bits, setBits] = useState(() => (plan.jammed ? "1" : "0").padEnd(plan.lamps, "0"));
  const [log, setLog] = useState<string[]>([]);
  const repeat = log.includes(bits);
  const full = log.length === plan.lines;
  return <Workspace scene="stars" status={full ? "The page is full. What pattern could help you count the rest?"
    : repeat ? "That signal is in the log. Change a lamp to find another." : "Set the lamps, then write the signal in the log."}
  stage={<Lamps bits={bits} plates={false} label="Tower lamps" fixed={plan.jammed ? 0 : undefined}
    onPress={place => setBits([...bits].map((bit, index) => index === place ? bit === "1" ? "0" : "1" : bit).join(""))} />}>
    <ol className="si-log" aria-label="Signals in the log">{log.map(item => <li key={item}>{item}</li>)}</ol>
    <div className="si-row">
      <button type="button" className="si-key" disabled={repeat || full} onClick={() => setLog([...log, bits])}>Log signal</button>
      <button type="button" className="si-key" disabled={!log.length} onClick={() => setLog([])}>Clear page</button>
    </div>
    <AnswerEntry {...entry} unit="signals" />
  </Workspace>;
}

function LoopCrank({ plan, ...entry }: EntryProps & { plan: Mode<"loop"> }) {
  const { start, rule, pulls, lamps } = plan;
  const [turns, setTurns] = useState(0);
  let reading = start;
  for (let index = 0; index < turns; index++) reading = pulse(reading, rule);
  const spent = turns === pulls;
  return <Workspace scene="stars" status={turns === 0 ? "The lamps show the starting number."
    : `After ${turns} ${turns === 1 ? "turn" : "turns"}.${spent ? " The crank sticks here. Predict the rest." : ""}`}
  stage={<Lamps bits={reading.toString(2).padStart(lamps, "0")} plates={plan.plates} label="Tower reading" />}>
    <div className="si-crank">
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <circle className="si-brass" cx="32" cy="32" r="25" /><circle className="si-pane" cx="32" cy="32" r="18" />
        <g className="si-tilt" style={{ transform: `rotate(${turns * 360}deg)`, transformOrigin: "32px 32px" }}>
          <path className="si-brass" d="M29 32L30 9H34L35 32Z" /><circle className="si-flame" cx="32" cy="9" r="5" /><circle className="si-brass" cx="32" cy="32" r="6" />
        </g>
      </svg>
      <div><small>Each turn</small><b>{rule.double && "× 2, then "}+ {rule.add}</b></div>
    </div>
    <div className="si-row">
      <button type="button" className="si-key" disabled={spent} onClick={() => setTurns(turns + 1)}>Turn the crank</button>
      <button type="button" className="si-key" disabled={!turns} onClick={() => setTurns(0)}>Reset</button>
    </div>
    <AnswerEntry {...entry} unit="decimal" />
  </Workspace>;
}

export function SignalInstrument({ plan, ...entry }: EntryProps & { plan: SignalLamps }) {
  switch (plan.mode) {
    case "read": return <ReadLamps plan={plan} {...entry} />;
    case "send": return <SendLamps plan={plan} {...entry} />;
    case "patterns": return <PatternLog plan={plan} {...entry} />;
    case "loop": return <LoopCrank plan={plan} {...entry} />;
  }
}
