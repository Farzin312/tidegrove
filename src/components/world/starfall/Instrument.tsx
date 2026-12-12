import type { Instrument } from "@/contracts/instruments";
import { BalanceInstrument } from "./InstrumentBalance";
import { BellInstrument } from "./InstrumentBells";
import { NectarInstrument } from "./InstrumentNectar";
import type { EntryProps } from "./InstrumentParts";
import { SignalInstrument } from "./InstrumentSignal";
import { TideInstrument } from "./InstrumentTide";

/** Each instrument shows what the learner builds. Only the answer box is graded. */
export function InstrumentPanel({ plan, ...entry }: EntryProps & { plan: Instrument }) {
  switch (plan.type) {
    case "bells": return <BellInstrument plan={plan} {...entry} />;
    case "wings": return <NectarInstrument plan={plan} {...entry} />;
    case "crown": return <BalanceInstrument plan={plan} {...entry} />;
    case "tides": return <TideInstrument plan={plan} {...entry} />;
    case "stars": return <SignalInstrument plan={plan} {...entry} />;
  }
}
