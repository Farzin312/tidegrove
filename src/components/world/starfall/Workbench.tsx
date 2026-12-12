import { useEffect, useRef, useState } from "react";
import { runProgram, simulateGears, TEETH, type Blueprint } from "@/contracts/workshop";

interface Props {
  plan: Blueprint;
  onChange: (value: string) => void;
}

function Gear({ teeth, center, speed, follower, reverse }: { teeth: number; center: number; speed: number; follower: boolean; reverse: boolean }) {
  const points = Array.from({ length: teeth * 4 }, (_, index) => {
    const angle = (index + (follower ? 2 : 0) - 0.5) * Math.PI / (teeth * 2);
    const radius = teeth + (index % 4 < 2 ? 1.35 : -1.35);
    return [Math.cos(angle) * radius, Math.sin(angle) * radius].join(",");
  });
  return <g transform={"translate(" + center + " 40)"}>
    <g className="sf-cog" style={{ animationDuration: (60 / speed) + "s", animationDirection: reverse ? "reverse" : "normal" }}>
      <polygon points={points.join(" ")} fill={follower ? "var(--color-moss)" : "var(--color-brass)"} />
      {[0, 90, 180, 270].map(angle => <circle key={angle} transform={"rotate(" + angle + ")"} cx={teeth * 0.57} r={teeth * 0.19} fill="var(--color-bg)" />)}
    </g>
    <circle r="3" fill="var(--color-ink)" stroke="var(--color-surface)" />
  </g>;
}

export function Workbench({ plan, onChange }: Props) {
  const [source, setSource] = useState("");
  const [tested, setTested] = useState(false);
  const readout = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (tested) readout.current?.scrollIntoView({ block: "nearest" });
  }, [tested]);
  const [wheels, setWheels] = useState(() => Array(plan.kind === "gears" ? plan.shafts * 2 : 0).fill(12) as number[]);
  if (plan.kind === "gears") {
    const { speeds, output } = simulateGears(plan, wheels.join(","));
    return <div>
      <div className="sf-gears">
        {Array.from({ length: plan.shafts }, (_, index) => {
          const driver = wheels[index * 2];
          const follower = wheels[index * 2 + 1];
          return <div key={index}>
            <svg viewBox="0 0 152 80" aria-hidden="true">
              <Gear teeth={driver} center={76 - driver} speed={speeds[index]} follower={false} reverse={index % 2 === 1} />
              <Gear teeth={follower} center={76 + follower} speed={speeds[index + 1]} follower reverse={index % 2 === 0} />
            </svg>
            <div className="sf-row">
              {["Driver", "Follower"].map((role, part) => {
                const slot = index * 2 + part;
                return <label key={role}>{role}
                  <select className="sf-input" aria-label={role + " teeth, pair " + (index + 1)} value={wheels[slot]} onChange={event => {
                    const changed = [...wheels];
                    changed[slot] = Number(event.target.value);
                    setWheels(changed);
                    onChange(changed.join(","));
                  }}>{TEETH.map(teeth => <option key={teeth}>{teeth}</option>)}</select>
                </label>;
              })}
            </div>
          </div>;
        })}
      </div>
      <p role="status">{speeds.map(speed => Number(speed.toFixed(3))).join(" → ")} rpm · {Math.abs(output - plan.target) < 1e-8 ? "In tune" : output > plan.target ? "Too fast" : "Too slow"}</p>
    </div>;
  }
  let feedback;
  if (tested) {
    try {
      feedback = plan.examples.map(({ input, target }) => {
        const { output, trace } = runProgram(source, input, plan.limit);
        return <div key={input} className="sf-trace">{trace.join(" → ")} · {output === target ? "Passed" : "Expected " + target}</div>;
      });
    } catch (reason) {
      feedback = reason instanceof Error ? reason.message : "Check the commands.";
    }
  }
  return <div>
    <small>Up to {plan.limit} lines. Use add, sub, mul, mod (remainder) or max (minimum output) followed by a number.</small>
    <textarea rows={3} className="sf-input sf-code" aria-label="Signal program" value={source} maxLength={256} autoCapitalize="none"
      placeholder={"add 1\nmul 3"} spellCheck={false} onChange={event => {
        setSource(event.target.value);
        setTested(false);
        onChange("");
      }} />
    <button type="button" className="sf-btn" disabled={!source.trim()} onClick={() => {
      setTested(true);
      try {
        runProgram(source, 0, plan.limit);
        onChange(source);
      } catch {
        onChange("");
      }
    }}>Run examples</button>
    <div ref={readout} role="status" className="sf-signal-tests">
      {feedback}
      <small>The tower checks every input from 0 to 31.</small>
    </div>
  </div>;
}
