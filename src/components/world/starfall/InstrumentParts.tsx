import { useId, type ReactNode } from "react";

export interface EntryProps {
  answer: string;
  onChange: (value: string) => void;
}

/** Scene beside the controls when there is room, above them when there isn’t. */
export function Workspace({ scene, stage, status, children }: {
  scene: string; stage: ReactNode; status: ReactNode; children: ReactNode;
}) {
  return <div className="si" data-scene={scene}>
    <div className="si-layout">
      <div className="si-stage">
        {stage}
        <p className="si-status" role="status">{status}</p>
      </div>
      <div className="si-tools">{children}</div>
    </div>
  </div>;
}

export function Stepper({ label, value, min, max, onChange }: {
  label: string; value: number; min: number; max: number; onChange: (value: number) => void;
}) {
  return <div className="si-step" role="group" aria-label={label}>
    <span aria-hidden="true">{label}</span>
    <button type="button" className="si-key" aria-label={"Less: " + label} disabled={value <= min} onClick={() => onChange(value - 1)}>−</button>
    <output aria-live="polite">{value}</output>
    <button type="button" className="si-key" aria-label={"More: " + label} disabled={value >= max} onClick={() => onChange(value + 1)}>+</button>
  </div>;
}

/** The graded entry. It works without touching the model. */
export function AnswerEntry({ answer, onChange, unit, bits }: EntryProps & { unit?: string; bits?: number }) {
  const id = useId();
  const value = Number(answer);
  const valid = bits ? new RegExp(`^[01]{0,${bits}}$`) : /^\d{0,4}$/;
  return <div className="si-answer" data-bits={!!bits}>
    <label htmlFor={id}>Answer {unit && <small>{unit}</small>}</label>
    {!bits && <button type="button" className="si-key" aria-label="One less" disabled={value <= 0} onClick={() => onChange(String(value - 1))}>−</button>}
    <input id={id} className="sf-input" inputMode="numeric" autoComplete="off" aria-describedby="sf-question" placeholder="?"
      value={answer} onChange={event => { if (valid.test(event.target.value)) onChange(event.target.value); }} />
    {!bits && <button type="button" className="si-key" aria-label="One more" disabled={value >= 9999} onClick={() => onChange(String(value + 1))}>+</button>}
  </div>;
}
