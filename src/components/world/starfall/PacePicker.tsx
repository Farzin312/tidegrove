import { paceLabels, type Pace } from "@/contracts/starfall";

export function PacePicker({ value, onChange, busy }: { value: Pace; onChange: (value: Pace) => void; busy: boolean }) {
  return <label className="sf-pace">Difficulty
    <select className="sf-input" disabled={busy} value={value} onChange={event => onChange(event.target.value as Pace)}>
      {(Object.keys(paceLabels) as Pace[]).map(pace => <option key={pace} value={pace}>{paceLabels[pace]}</option>)}
    </select>
  </label>;
}
