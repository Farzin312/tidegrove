import { INSTRUMENT_TOPICS, type InstrumentTopic } from "@/contracts/instruments";
import type { Difficulty } from "@/contracts/starfall";
import { bellOrder, nectarGlass } from "./instrument-garden";
import { dice, type Draw, type InstrumentQuestion } from "./instrument-kit";
import { signalLamps } from "./instrument-tower";
import { fordBalance, tideBoard } from "./instrument-water";

const makers: Record<InstrumentTopic, (stage: number, level: Difficulty, draw: Draw) => InstrumentQuestion> = {
  bells: bellOrder, wings: nectarGlass, crown: fordBalance, tides: tideBoard, stars: signalLamps,
};

export const hasInstrument = (topic: string): topic is InstrumentTopic => INSTRUMENT_TOPICS.some(id => id === topic);

/** Three solved turns visit three views of one skill. A miss stays at the same stage with new numbers. */
export function instrumentQuestion(topic: InstrumentTopic, solved: number, seed: number, level: Difficulty): InstrumentQuestion {
  return makers[topic](solved % 3, level, dice(seed));
}
