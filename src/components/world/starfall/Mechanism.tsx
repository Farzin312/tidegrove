import type { Cast } from "@/contracts/starfall";
import type { WorkshopTrace } from "@/contracts/workshop";

export const machines = {
  gears: { bolt: "Drive", ward: "Buffer", nova: "Surge" },
  program: { bolt: "Pulse", ward: "Filter", nova: "Beacon" },
};

function Cog({ teeth, x, y, reversed }: { teeth: number; x: number; y: number; reversed?: boolean }) {
  const radius = teeth * 1.6;
  const points = Array.from({ length: teeth * 4 }, (_, i) => {
    const angle = (i - 0.5 + (reversed ? 2 : 0)) * Math.PI / (teeth * 2);
    const r = radius + (i % 4 < 2 ? 1.7 : -1.7);
    return [r * Math.cos(angle), r * Math.sin(angle)].join(",");
  });
  return <g transform={"translate(" + x + " " + y + ")"}>
    <g className="sf-cog" style={{ animationDuration: teeth / 4 + "s", animationDirection: reversed ? "reverse" : "normal" }}>
      <polygon points={points.join(" ")} fill="var(--color-brass)" stroke="currentColor" strokeWidth=".8" />
      <circle r={radius - 4} fill="var(--color-star-ink)" stroke="currentColor" />
      {[0, 60, 120, 180, 240, 300].map(turn =>
        <path key={turn} transform={"rotate(" + turn + ")"} stroke="currentColor" strokeWidth="2.5" d={"M0 0V" + (radius - 4)} />)}
      <circle r="6" fill="var(--color-star-ink)" stroke="currentColor" strokeWidth="2" />
      <circle r="2.5" fill="currentColor" />
    </g>
  </g>;
}

/** Brass instruments for the mill and signal tower, inked at card scale. */
export function Mechanism({ action, kind }: { action: Cast; kind: WorkshopTrace["kind"] }) {
  if (kind === "program") return <svg aria-hidden="true" className="sf-machine" viewBox="0 0 120 104">
    <g stroke="currentColor" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M13 85H107M18 90H102M45 85L56 45H64L75 85M49 73L68 60M71 73L52 60" strokeWidth="2" />
      <path d="M51 45V28L60 19L69 28V45ZM47 45H73M47 28H73" fill="var(--color-brass)" strokeWidth="2" />
      <circle cx="60" cy="36" r="5" fill="currentColor" />
      {action === "bolt" && <path d="M7 45H18L23 27L30 62L36 45H42M78 45H84L89 27L96 62L102 45H113" strokeWidth="3" />}
      {action === "ward" && <path d="M25 19Q60 29 95 19V47Q95 72 60 91Q25 72 25 47ZM34 35H40M34 45H40M34 55H40M80 45H86" strokeWidth="3" />}
      {action === "nova" && [10,19,27].map(r => <path key={r} d={`M${44-r} ${36-r}q${-r} ${r} 0 ${2*r}M${76+r} ${36-r}q${r} ${r} 0 ${2*r}`} strokeWidth="2.6" />)}
    </g>
  </svg>;
  return <svg aria-hidden="true" className="sf-machine" viewBox="0 0 120 104">
    <g fill="none" stroke="currentColor" strokeWidth=".7">
      <circle cx="60" cy="52" r="49" strokeDasharray="1 3" />
      <circle cx="60" cy="52" r="45" />
      <path d="M8 52H112M60 4V100" opacity=".65" />
      <path d="M8 8H30L104 96H112M8 96H30L104 8H112" opacity=".5" />
    </g>
    {action === "bolt" ? <>
      <Cog teeth={20} x={42} y={52} /><Cog teeth={10} x={90} y={52} reversed />
    </> : action === "ward" ? <>
      <path d="M26 23Q60 31 94 23V55Q90 76 60 90Q30 76 26 55Z" fill="var(--color-star-ink)" stroke="currentColor" strokeWidth="2" />
      <Cog teeth={14} x={60} y={53} reversed />
    </> : <>
      <Cog teeth={22} x={60} y={52} />
      <path stroke="var(--color-star-ink)" strokeWidth="2" d="M68 10L35 57H55L48 94L86 44H64Z" fill="currentColor" />
    </>}
  </svg>;
}

export function MachineReadout({ trace }: { trace: WorkshopTrace }) {
  return <div className="sf-readout" aria-label="Your design in operation">
    <strong>{trace.kind === "gears" ? "Shafts · rpm" : "Signal"}</strong>
    <b>{trace.values[0]}</b>
    {trace.steps.filter(Boolean).map((step, index) => <span key={index} style={{ animationDelay: (index + 1) * 0.16 + "s" }}>
      <i>{step}</i> → <b>{trace.values[index + 1]}</b>
    </span>)}
  </div>;
}
