import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import type { FerryBoard } from "@/contracts/lantern-pier";

interface Props {
  board: FerryBoard;
  answer: string;
  onChange: (value: string) => void;
}

/** Every foundation and intermediate board fits at full touch size. Larger piers keep the compact picture. */
export const MARKABLE_LAMPS = 15;

/** Marks stay in the order they were made, so the last tag a player hangs is their count. */
export function toggleMark(marks: readonly number[], lamp: number) {
  return marks.includes(lamp) ? marks.filter(item => item !== lamp) : [...marks, lamp];
}

export function nextLamp(key: string, lamp: number, total: number) {
  if (key === "Home") return 0;
  if (key === "End") return total - 1;
  if (key === "ArrowLeft" || key === "ArrowUp") return Math.max(0, lamp - 1);
  if (key === "ArrowRight" || key === "ArrowDown") return Math.min(total - 1, lamp + 1);
  return null;
}

/** Describe only what the player did. Whether the count is right stays with the grader. */
export function markNote(marks: readonly number[] | null, answer: string) {
  if (!marks?.length) return (marks && !answer ? "Cleared. " : "") + "Mark lamps or type your count.";
  const marked = marks.length + " marked · ";
  if (!answer) return marked + "no number entered";
  return marked + (Number(answer) === marks.length ? "number set to " : "your number is ") + Number(answer);
}

function Wheel({ answer, onChange, children }: Omit<Props, "board"> & { children?: ReactNode }) {
  const value = Number(answer);
  return <div className="sf-wheel">
    <button type="button" className="sf-btn" aria-label="One fewer" disabled={value <= 0} onClick={() => onChange(String(value - 1))}>−</button>
    <input className="sf-input" aria-labelledby="sf-question" inputMode="numeric" autoComplete="off"
      placeholder="Your number" maxLength={3} value={answer}
      onChange={event => { if (/^\d{0,3}$/.test(event.target.value)) onChange(event.target.value); }} />
    <button type="button" className="sf-btn" aria-label="One more" disabled={value >= 999} onClick={() => onChange(String(value + 1))}>+</button>
    {children}
  </div>;
}

/** Lit lamps take a mark too. Choosing which ones belong in the count is the lesson. */
function LampCounter({ board: { total, occupied }, answer, onChange }: Props) {
  const [marks, setMarks] = useState<number[] | null>(null);
  const [current, setCurrent] = useState(0);
  const pier = useRef<HTMLDivElement>(null);
  const focusLamp = (lamp: number) => pier.current?.querySelectorAll("button")[lamp]?.focus();
  const mark = (lamp: number) => {
    const next = toggleMark(marks ?? [], lamp);
    setMarks(next);
    setCurrent(lamp);
    onChange(next.length ? String(next.length) : ""); // An empty board is not an attempt at zero.
  };
  const move = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const next = nextLamp(event.key, current, total);
    if (next === null) return;
    event.preventDefault();
    focusLamp(next);
  };
  return <div className="sf-dial" data-lamps="true">
    <div className="sf-tally sf-lamps" ref={pier} role="toolbar" aria-label="Lamps on the pier" onKeyDown={move}>
      {Array.from({ length: total }, (_, index) => {
        const lit = index < occupied;
        const tag = (marks?.indexOf(index) ?? -1) + 1;
        return <button key={index} type="button" className="sf-lamp" aria-pressed={tag > 0} tabIndex={index === current ? 0 : -1}
          aria-label={"Lamp " + (index + 1) + (lit ? ", lit" : ", dark")} onFocus={() => setCurrent(index)} onClick={() => mark(index)}>
          <svg viewBox="0 0 24 32" data-state={lit ? "placed" : "open"} aria-hidden="true">
            {lit && <circle className="sf-lamp-glow" cx="12" cy="19" r="12" />}
            <path d="M12 -7v8M9 6C5 -1 19 -1 15 6M6 7h12l3 4H3zM5 12h14l-2 13H7zM4 26h16" />
            {lit ? <path className="sf-lamp-flame" d="m12 13 3 6-3 4-3-4z" /> : <path d="M12 24v-4" />}
          </svg>
          {tag > 0 && <span className="sf-lamp-tag" aria-hidden="true">{tag}</span>}
        </button>;
      })}
    </div>
    <div className="sf-lamp-notes">
      <small>{occupied} already lit · {total} in all</small>
      <small role="status">{markNote(marks, answer)}</small>
    </div>
    <Wheel answer={answer} onChange={onChange}>
      <button type="button" className="sf-btn sf-clear" aria-label="Clear marks and number" disabled={!marks?.length && !answer}
        onClick={() => {
          focusLamp(0); // Move first. Disabling the focused button would drop keyboard players out of the board.
          setMarks([]);
          setCurrent(0);
          onChange("");
        }}>Clear</button>
    </Wheel>
  </div>;
}

/** The lamps or dial and the keyboard entry are controls for the same answer. */
export function FerryCounter({ board, answer, onChange }: Props) {
  const { mode, total, occupied, reserved } = board;
  if (mode === "lanterns" && total <= MARKABLE_LAMPS) return <LampCounter board={board} answer={answer} onChange={onChange} />;
  const signal = mode === "signal";
  const joining = mode === "join";
  const seats = mode === "seats";
  const value = Number(answer);
  const readout = (capacity: number) => !answer ? "?" : value > capacity ? "Too few seats" : capacity - value;
  return <div className="sf-dial">
    {signal ? <div className="sf-tester" aria-live="polite">
      {[total, total + 2].map(capacity => <div key={capacity}>
        <small>{capacity} seats</small>
        <b>{capacity} − {answer || "?"} = {readout(capacity)}</b>
        <small>Tickets for sale</small>
      </div>)}
    </div> : <div className="sf-tally" aria-hidden="true">
      {Array.from({ length: total }, (_, index) => (
        <svg key={index} viewBox="0 0 24 32" data-state={joining && index >= total - reserved ? "open" : index < occupied ? "placed" : joining ? "saved" : seats && index < occupied + reserved ? "saved" : "open"}>
          {seats ? <>
            <path d="M4 19v-9Q4 4 12 4T20 10v9ZM2 20h20v4H2zM5 24v5m14-5v5" />
            {index < occupied + reserved && <path d="M7 12h10" />}
          </> : <>
            <path d="M9 6C5 -1 19 -1 15 6M6 7h12l3 4H3zM5 12h14l-2 13H7zM4 26h16M12 27v4" />
            {(joining ? index < total - reserved : index < occupied) && <path d="m12 14 2 5-2 3-2-3z" />}
          </>}
        </svg>
      ))}
    </div>}
    {joining && <small>{occupied} at first · {total - occupied} more{reserved > 0 && " · " + reserved + " blown out"}</small>}
    {!signal && !joining && <small>{seats ? occupied + " marked · " + reserved + " set aside" : occupied + " already lit"} · {total} in all</small>}
    <Wheel answer={answer} onChange={onChange} />
    <small>{signal ? "Turn the dial to test both boats." : "Use + and − or type the count."}</small>
  </div>;
}
