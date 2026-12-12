import { useEffect, useId, useMemo, useState, type PointerEvent } from "react";
import { dialReading, asTick, type Gauge, type LabDial as Control } from "@/contracts/atlas-lab";
import { quantity } from "@/contracts/study-desk";

const show = (n: number, unit: string) => quantity(n, 8) + (unit === "°" ? unit : unit ? " " + unit : "");

function chart(gauge: Gauge, first: number, last: number) {
  const samples = gauge.series.slice(first, last + 1);
  const numbers = samples.filter(value => value !== null);
  const low = numbers.length ? Math.min(...numbers) : 0;
  const high = numbers.length ? Math.max(...numbers) : 0;
  const log = low > 0 && high / low > 10000;
  const project = (n: number) => log ? Math.log10(n) : n;
  const x = (i: number) => 10 + 460 * (i - first) / (last - first);
  const y = (v: number) => low === high ? 74 : 136 - 124 * (project(v) - project(low)) / (project(high) - project(low));
  let path = "", previous = false;
  for (const [offset, v] of samples.entries()) {
    const i = first + offset;
    if (v !== null) {
      const pt = x(i).toFixed(2) + " " + y(v).toFixed(2);
      path += gauge.discrete ? "M" + x(i) + " 138L" + pt : (previous ? "L" : "M") + pt;
    }
    previous = v !== null;
  }
  return { x, y, low, high, log, path, empty: !numbers.length };
}

type PlateProps = {
  tick: number | null;
  set: (tick: number) => void;
  disabled: boolean;
};

function Curve({ control, gauge, tick, set, disabled }: PlateProps & { control: Control; gauge: Gauge }) {
  // Keep a fixed window while dragging the curve. The slider always spans
  // the full dial, so moving beyond the window restores the full graph.
  const [start, setStart] = useState<number | null>(null);
  const width = Math.round(control.count / 4);
  const zoomed = start !== null && tick !== null && tick >= start && tick <= start + width;
  useEffect(() => {
    if (start !== null && !zoomed) setStart(null);
  }, [start, zoomed]);
  const first = zoomed ? start : 0;
  const last = zoomed ? first + width : control.count;
  const graph = useMemo(() => chart(gauge, first, last), [gauge, first, last]);
  const zoom = () => {
    if (tick === null || zoomed) setStart(null);
    else setStart(Math.max(0, Math.min(control.count - width, tick - Math.floor(width / 2))));
  };
  const value = tick === null ? null : gauge.series[tick];
  const x = graph.x(tick ?? 0);
  const sweep = (event: PointerEvent<SVGSVGElement>) => {
    if (disabled) return;
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const fraction = ((event.clientX - left) * 480 / width - 10) / 460;
    set(first + Math.round(Math.max(0, Math.min(1, fraction)) * (last - first)));
  };
  return <div className="lab-plate">
    <div className="lab-reading"><span>{gauge.title}{graph.log && " · log scale"}</span>
      <output>{value === null ? "—" : show(value, gauge.unit)}</output>
    </div>
    <div className="lab-plot">
      <div className="lab-scale">
        <span>{graph.empty ? "—" : quantity(graph.high, 4)}</span>
        <span>{graph.empty ? "—" : quantity(graph.low, 4)}</span>
      </div>
      <svg viewBox="0 0 480 150" aria-hidden="true" onPointerDown={event => {
        if (disabled) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        sweep(event);
      }} onPointerMove={event => { if (event.currentTarget.hasPointerCapture(event.pointerId)) sweep(event); }}>
        <path className="lab-grid" d="M10 12H470M10 43H470M10 74H470M10 105H470M10 136H470M10 12V136M125 12V136M240 12V136M355 12V136M470 12V136" />
        {graph.low < 0 && graph.high > 0 && <path className="lab-zero" d={"M10 " + graph.y(0) + "h460"} />}
        <path className="lab-trace" d={graph.path} />
        {tick !== null && <path className="lab-needle" d={"M" + x + " 6V144"} />}
        {value !== null && <g transform={"translate(" + x + " " + graph.y(value) + ")"}>
          <circle r={9} className="lab-halo" /><circle r={4.5} className="lab-pin" />
        </g>}
      </svg>
    </div>
    <div className="lab-axis">
      <span>{show(dialReading(control, first), control.unit)}</span>
      {!gauge.discrete && control.count >= 32 && <button type="button" aria-pressed={zoomed} disabled={disabled || tick === null}
        onClick={zoom}>{zoomed ? "Full view" : "Zoom in"}</button>}
      <span>{show(dialReading(control, last), control.unit)}</span>
    </div>
    {tick !== null && gauge.caption && <span className="lab-caption">{gauge.caption[tick]}</span>}
  </div>;
}

// With the measured values covered, the moving brass hand shows only the
// learner's prediction. A keyboard and a precise typed value both work.
function Compass({ control, tick }: { control: Control; tick: number | null }) {
  const turn = -70 + 140 * (tick ?? control.count / 2) / control.count;
  return <div className="lab-plate lab-compass">
    <svg viewBox="0 0 440 232" aria-hidden="true">
      <path className="lab-grid" d="M34 212A186 186 0 0 1 406 212M49 212A171 171 0 0 1 391 212" />
      {Array.from({ length: 57 }, (_, i) => <path key={i} d={i % 4 === 0 ? "M220 27V44" : "M220 28V35"}
        className={i % 4 === 0 ? "lab-needle" : "lab-zero"} transform={"rotate(" + (i * 2.5 - 70) + " 220 212)"} />)}
      {tick !== null && <g transform={"rotate(" + turn + " 220 212)"}>
        <path className="lab-pin" d="M220 17L225 39L220 55L215 39Z" />
        <path className="lab-needle" d="M220 48V212" />
        <path className="lab-pin" d="M220 76L224 205L216 205Z" />
      </g>}
      <circle className="lab-needle" cx="220" cy="212" r="12" />
      <circle className="lab-pin" cx="220" cy="212" r="6" />
    </svg>
    <div className="lab-reading">
      <span>Prediction</span>
      <output>{tick === null ? "Choose a value" : show(dialReading(control, tick), control.unit)}</output>
    </div>
  </div>;
}

export function LabDial({ control, value, change, busy }: {
  control: Control; value: string; change: (value: string) => void; busy: boolean;
}) {
  const id = useId();
  const current = asTick(control, value);
  const tick = current ?? Math.round(control.count / 2);
  const set = (next: number) => change(String(dialReading(control, Math.min(control.count, Math.max(0, next)))));
  const pressed = (delta: number) => set(current === null ? delta > 0 ? 0 : control.count : tick + delta);
  const invalid = !!value && current === null;
  const unit = control.unit;
  return <>
    {control.gauge
      ? <Curve control={control} gauge={control.gauge} tick={current} set={set} disabled={busy} />
      : <Compass control={control} tick={current} />}
    <div className="lab-control">
      <label htmlFor={id}>{control.name}</label>
      <div className="lab-nudge">
        <button type="button" className="sf-btn" aria-label="Decrease by one step" disabled={busy || current === 0} onClick={() => pressed(-1)}>−</button>
        <input id={id} className="sf-input" value={value} autoComplete="off" maxLength={28}
          aria-invalid={invalid} aria-describedby={id + "-scale"} onChange={event => change(event.target.value)}
          onKeyDown={event => {
            if (["ArrowUp", "ArrowDown"].includes(event.key)) {
              event.preventDefault();
              pressed(event.key === "ArrowUp" ? 1 : -1);
            }
          }} />
        {unit && <span>{unit}</span>}
        <button type="button" className="sf-btn" aria-label="Increase by one step" disabled={busy || current === control.count} onClick={() => pressed(1)}>+</button>
      </div>
    </div>
    <input type="range" aria-label={control.name + " dial"} value={tick} min={0} max={control.count}
      aria-valuetext={current === null ? "Choose a value" : show(dialReading(control, tick), unit)}
      onChange={event => set(Number(event.target.value))} />
    <div className="lab-bounds" id={id + "-scale"} data-invalid={invalid}>
      <span>{show(control.min, unit)}</span>
      <span>Step {show(control.step, unit)}</span>
      <span>{show(dialReading(control, control.count), unit)}</span>
    </div>
    {invalid && <small role="status">Use a value in range that lands on a step.</small>}
  </>;
}
