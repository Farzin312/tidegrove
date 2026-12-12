import { useState } from "react";
import type { Trial } from "@/contracts/starfall";
import { FerryCounter } from "./FerryCounter";
import { InstrumentPanel } from "./Instrument";
import { Workbench } from "./Workbench";

interface Props {
  question: NonNullable<Trial["question"]>;
  answer: string;
  onChange: (value: string) => void;
}

export function Puzzle({ question, answer, onChange }: Props) {
  const { interaction, choices } = question;
  const [picked, setPicked] = useState<string[]>([]);
  if (interaction?.kind === "instrument") return <InstrumentPanel plan={interaction} answer={answer} onChange={onChange} />;
  if (interaction?.kind === "ferry") return <FerryCounter board={interaction} answer={answer} onChange={onChange} />;
  if (interaction?.kind === "gears" || interaction?.kind === "program") {
    return <Workbench plan={interaction} onChange={onChange} />;
  }
  if (interaction?.kind === "order") {
    const place = (list: string[]) => {
      setPicked(list);
      onChange(list.length === choices.length ? JSON.stringify(list) : "");
    };
    return <div className="sf-sequence" role="group" aria-labelledby="sf-question">
      <small>Choose each step in order. Select a numbered step to remove it.</small>
      {[...picked, ...choices.filter(choice => !picked.includes(choice))].map(choice => {
        const index = picked.indexOf(choice);
        return <button key={choice} type="button" className="sf-btn" aria-pressed={index >= 0}
          onClick={() => place(index < 0 ? [...picked, choice] : picked.filter(item => item !== choice))}>
          {index >= 0 ? index + 1 + ". " : "+ "}{choice}
        </button>;
      })}
    </div>;
  }
  if (interaction?.kind === "classify") {
    return <div className="sf-sequence">
      {interaction.items.map((item, index) => <label key={item}>
        {item}
        <select className="sf-input" value={picked[index] ?? ""} onChange={event => {
          const list = interaction.items.map((_, position) => index === position ? event.target.value : picked[position] ?? "");
          setPicked(list);
          onChange(list.every(Boolean) ? JSON.stringify(list) : "");
        }}>
          <option value="">Choose group</option>
          {choices.map(choice => <option key={choice}>{choice}</option>)}
        </select>
      </label>)}
    </div>;
  }
  if (choices.length) return <div role="group" aria-labelledby="sf-question" className="sf-choices">
    {choices.map(choice => <button className="sf-btn" key={choice} type="button" aria-pressed={answer === choice} onClick={() => onChange(choice)}>{choice}</button>)}
  </div>;
  return <>
    {interaction?.kind === "estimate" && <small className="sf-tolerance">Estimate within {interaction.tolerancePct}%. Scientific notation is allowed.</small>}
    <input className="sf-input" aria-labelledby="sf-question" inputMode={interaction ? "text" : "decimal"} autoComplete="off"
      placeholder="Your number" maxLength={32} value={answer} onChange={event => onChange(event.target.value)} />
    {!interaction && <button type="button" aria-label="Toggle negative sign" className="sf-link"
      onClick={() => onChange(answer.startsWith("-") ? answer.slice(1) : "-" + answer)}>±</button>}
  </>;
}
