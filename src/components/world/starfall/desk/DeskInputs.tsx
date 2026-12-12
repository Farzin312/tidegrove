import { useId, useRef, useState } from "react";
import { CONSTANTS, formula } from "@/contracts/desk-formula";
import { quantity, type DeskInput, type DeskPart, type DeskVariable } from "@/contracts/study-desk";

interface Props {
  part: DeskPart;
  value: DeskInput;
  change: (next: DeskInput) => void;
  /** Show the scientific-notation tip beside this number box. */
  sci?: boolean;
}

function TestRig({ text, variables }: { text: string; variables: DeskVariable[] }) {
  const [levels, setLevels] = useState<Record<string, number>>({});
  const scope: Record<string, number> = {};
  for (const v of variables) scope[v.name] = v.min + (v.max - v.min) * ((levels[v.name] ?? 50) / 100);
  let output = "Enter a formula to try it here.";
  if (text.trim()) {
    try { output = "Your result is " + quantity(formula(text)(scope), 9); }
    catch (error) { output = error instanceof Error ? error.message : "Check the formula."; }
  }
  return <div className="desk-rig">
    <small>Move a slider to see what your rule does. There is no mark for a test run.</small>
    {variables.map(({ name, label }) => <label key={name}>
      <span>{name} · {label} <b>{quantity(scope[name])}</b></span>
      <input type="range" min={0} max={100} value={levels[name] ?? 50} aria-valuetext={quantity(scope[name])}
        onChange={event => setLevels({ ...levels, [name]: Number(event.target.value) })} />
    </label>)}
    <output aria-live="polite">{output}</output>
  </div>;
}

function Rule({ variables, text, change }: { variables: DeskVariable[]; text: string; change: (text: string) => void }) {
  const box = useRef<HTMLInputElement>(null);
  const hint = useId();
  const [testing, setTesting] = useState(false);
  const insert = (symbol: string) => {
    const input = box.current;
    if (!input) return;
    const start = input.selectionStart ?? text.length;
    const next = text.slice(0, start) + symbol + text.slice(input.selectionEnd ?? start);
    if (next.length > 400) return;
    change(next);
    input.focus({ preventScroll: true });
    requestAnimationFrame(() => input.setSelectionRange(start + symbol.length, start + symbol.length));
  };
  return <div className="desk-rule">
    <label>Your formula
      <input ref={box} className="sf-input" placeholder="Enter the right side only" maxLength={400} required
        autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} aria-describedby={hint}
        value={text} onChange={event => change(event.target.value)} />
    </label>
    <div className="desk-vars" aria-label="Insert a variable" role="group" id={hint}>
      {variables.map(v => <button className="sf-btn" type="button" key={v.name} onClick={() => insert(v.name)}>
        <b>{v.name}</b> <span>{v.label}</span>
      </button>)}
    </div>
    <div className="desk-keys" aria-label="Insert a symbol" role="group">
      {["+", "−", "×", "÷", "^", "(", ")"].map(symbol => <button className="sf-btn" type="button"
        key={symbol} onClick={() => insert(symbol)}>{symbol}</button>)}
    </div>
    <div className="desk-tools">
      <button type="button" className="sf-link" aria-expanded={testing} onClick={() => setTesting(!testing)}>
        {testing ? "Close test bench" : "Try values"}
      </button>
      <details>
        <summary>Formula guide</summary>
        <p>Use * for multiplication, / for division and ^ for powers. Try 2*x, (a+b)/2 or sqrt(x). Symbols are case sensitive. A named variable takes priority over a constant.</p>
        <p>Use radians for angles. Functions include sin, cos, tan, asin, acos, atan, exp, ln, log (base 10), log2, abs, floor, ceil, round, min and max.</p>
        <dl>{Object.entries(CONSTANTS).filter(([key]) => !variables.some(v => v.name === key))
          .map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{quantity(value, 11)}</dd></div>)}</dl>
      </details>
    </div>
    {testing && <TestRig variables={variables} text={text} />}
  </div>;
}

export function DeskInputs({ part, value, change, sci = false }: Props) {
  const id = useId();
  if (part.kind === "expression") return <Rule variables={part.variables} text={value.text} change={text => change({ text })} />;
  if (part.kind === "choice") return <div className="desk-options">
    {part.choices.map(option => <button type="button" key={option} className="sf-btn" aria-pressed={value.text === option}
      onClick={() => change({ text: option })}>{option}</button>)}
  </div>;
  const relative = part.tolerance.kind === "relative";
  return <>
    <div className="desk-number">
      <label>Your number
        <input className="sf-input" type="text" maxLength={100} autoCapitalize="off" autoComplete="off" spellCheck={false}
          value={value.text} required onChange={event => change({ ...value, text: event.target.value })} aria-describedby={id} />
      </label>
      {part.units.length > 1 ? <label>Unit
        <select className="sf-input" value={value.unit ?? part.unit} onChange={event => change({ ...value, unit: event.target.value })}>
          {part.units.map(unit => <option key={unit} value={unit}>{unit || "Unitless"}</option>)}
        </select>
      </label> : part.unit && <strong>{part.unit}</strong>}
    </div>
    <small id={id} className="desk-hint">
      Within {relative ? quantity(100 * part.tolerance.value) + "%" : quantity(part.tolerance.value) + " " + part.unit}.
      {sci && /[eE×^]/.test(value.text) && " You can type 2.5e-4 for 2.5 × 10⁻⁴."}
    </small>
  </>;
}
