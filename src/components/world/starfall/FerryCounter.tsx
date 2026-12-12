import type { FerryBoard } from "@/contracts/lantern-pier";

interface Props {
  board: FerryBoard;
  answer: string;
  onChange: (value: string) => void;
}

/** The physical dial and the keyboard entry are two controls for the same answer. */
export function FerryCounter({ board, answer, onChange }: Props) {
  const { mode, total, occupied, reserved } = board;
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
    <div className="sf-wheel">
      <button type="button" className="sf-btn" aria-label="One fewer" disabled={value <= 0} onClick={() => onChange(String(value - 1))}>−</button>
      <input className="sf-input" aria-labelledby="sf-question" inputMode="numeric" autoComplete="off"
        placeholder="Your number" maxLength={3} value={answer}
        onChange={event => { if (/^\d{0,3}$/.test(event.target.value)) onChange(event.target.value); }} />
      <button type="button" className="sf-btn" aria-label="One more" disabled={value >= 999} onClick={() => onChange(String(value + 1))}>+</button>
    </div>
    <small>{signal ? "Turn the dial to test both boats." : "Use + and − or type the count."}</small>
  </div>;
}
