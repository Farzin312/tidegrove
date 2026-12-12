"use client";

import { BattleStage } from "../battle/BattleStage";
import { useEffect, useRef, useState } from "react";
import type { WayfarerProfile } from "@/contracts/avatar";
import { DUEL_BANDS, type DuelRoundResultView, type DuelView } from "@/contracts/duel";
import { useGardenShell } from "@/components/shell/GardenShell";
import { formatClock, formatSeconds, roman } from "./duel-client";
import { DuelReview } from "./DuelReview";

type StageEffect = "idle" | "bolt" | "ward" | "nova" | "hurt" | "won" | "lost";

export interface DuelArenaProps {
  duel: DuelView;
  wayfarer: WayfarerProfile;
  now: number;
  busy: string | null;
  onAnswer: (roundIndex: number, choice: number) => Promise<boolean>;
  onForfeit: () => Promise<boolean>;
  onLeave: () => void;
  onBack: () => void;
  /** Starts a short solo practice set; undefined while the story is occupied. */
  onPractice?: (topic: string) => void;
}

function revealEffect(r: DuelRoundResultView): StageEffect {
  if (r.yourCorrect && !r.rivalCorrect) return "bolt";
  if (!r.yourCorrect && r.rivalCorrect) return "hurt";
  if (r.yourCorrect && r.rivalCorrect) return "nova";
  return "idle";
}

/** Live verses and sealed results, staged on the shared 3D battle stage. */
export function DuelArena({ duel, wayfarer, now, busy, onAnswer, onForfeit, onLeave, onBack, onPractice }: DuelArenaProps) {
  const { quietMode } = useGardenShell();
  const [fx, setFx] = useState<{ effect: StageEffect; nonce: number }>({ effect: "idle", nonce: 0 });
  const [confirmForfeit, setConfirmForfeit] = useState(false);
  const [pending, setPending] = useState<{ round: number; choice: number } | null>(null);
  const sealedCount = duel.rounds.length;
  const outcome = duel.result?.outcome ?? null;
  const ended = duel.result !== null;
  const lastSeen = useRef<string>("");

  // Stage reacts once per newly sealed verse and once at the end.
  useEffect(() => {
    const key = `${duel.id}:${sealedCount}:${ended ? (outcome ?? "none") : "live"}`;
    if (lastSeen.current === key) return;
    lastSeen.current = key;
    let effect: StageEffect = "idle";
    if (ended) effect = outcome === "win" ? "won" : outcome === "loss" ? "lost" : "ward";
    else if (sealedCount > 0) effect = revealEffect(duel.rounds[sealedCount - 1]);
    setFx((prev) => ({ effect, nonce: prev.nonce + 1 }));
  }, [duel.id, duel.rounds, sealedCount, ended, outcome]);

  const round = duel.currentRound;
  const yourChoice = round?.yourChoice ?? (pending && round && pending.round === round.index ? pending.choice : null);

  const choose = async (choice: number) => {
    if (!round || yourChoice !== null || busy) return;
    setPending({ round: round.index, choice });
    setFx((prev) => ({ effect: "ward", nonce: prev.nonce + 1 }));
    const ok = await onAnswer(round.index, choice);
    if (!ok) setPending(null);
  };

  const verseLabel = round
    ? `Verse ${roman(round.index + 1)} of ${roman(duel.config.rounds)}`
    : ended
      ? "Duel sealed"
      : `Verse ${roman(Math.min(sealedCount + 1, duel.config.rounds))} of ${roman(duel.config.rounds)}`;

  return (
    <section className="dh-arena" aria-label="Knowledge duel">
      <div className="dh-stage">
        <BattleStage wayfarer={wayfarer} timed quiet={quietMode} foe="rival" effect={fx.effect} nonce={fx.nonce} />
        <p className="dh-stage-plate">{verseLabel}</p>
      </div>

      <div className="dh-scoreboard" aria-label="Score">
        <div className="dh-side">
          <span className="dh-side-name">{duel.you.name} (you)</span>
          <span className="dh-score dh-mono">{duel.you.correct}</span>
        </div>
        <span className="dh-vs" aria-hidden="true">
          vs
        </span>
        <div className="dh-side dh-side--rival">
          <span className="dh-side-name">{duel.rival.name ?? "Rival"}</span>
          <span className="dh-score dh-mono">{duel.rival.correct}</span>
          {round && !ended ? (
            <span className="dh-note" aria-live="polite">
              {round.rivalAnswered ? "has sealed an answer" : round.phase === "open" ? "is thinking…" : "is ready"}
            </span>
          ) : null}
        </div>
      </div>

      {ended ? (
        <Results duel={duel} onLeave={onLeave} onBack={onBack} onPractice={onPractice} />
      ) : (
        <div className="dh-folio dh-verse">
          {!round ? (
            <p className="dh-note" role="status">
              Preparing the next verse…
            </p>
          ) : round.phase === "countdown" ? (
            <div className="dh-countdown" role="timer" aria-live="polite">
              <p className="dh-kicker">
                {DUEL_BANDS[duel.config.band].label} · tier {round.tier}
              </p>
              <p className="dh-count dh-mono">{Math.max(1, Math.ceil((Date.parse(round.opensAt) - now) / 1000))}</p>
              <p className="dh-note">Verse {roman(round.index + 1)} opens for you both at once.</p>
              {sealedCount > 0 ? <LastReveal r={duel.rounds[sealedCount - 1]} /> : null}
            </div>
          ) : (
            <div className="dh-question">
              <div className="dh-question-head">
                <p className="dh-kicker">
                  Tier {round.tier} · {duel.config.roundSeconds} s
                </p>
                <p className="dh-timer dh-mono" role="timer" aria-label="Time left">
                  {round.phase === "sealing" ? "0:00" : formatClock(Date.parse(round.closesAt) - now)}
                </p>
              </div>
              <p className="dh-prompt">{round.prompt}</p>
              <div className="dh-choices" role="group" aria-label="Answers">
                {(round.choices ?? []).map((choice, i) => (
                  <button
                    key={`${round.index}-${i}`}
                    type="button"
                    className="dh-choice"
                    aria-pressed={yourChoice === i}
                    disabled={yourChoice !== null || round.phase !== "open" || busy !== null}
                    onClick={() => void choose(i)}
                  >
                    <span className="dh-choice-key" aria-hidden="true">
                      {String.fromCharCode(65 + i)}
                    </span>
                    <span className="dh-mono">{choice}</span>
                  </button>
                ))}
              </div>
              <p className="dh-note" role="status">
                {round.phase === "sealing"
                  ? "Time. Sealing the verse…"
                  : yourChoice !== null
                    ? round.rivalAnswered
                      ? "Both answers sealed — revealing…"
                      : "Your answer is sealed. Awaiting your rival."
                    : "Choose once — answers cannot be changed."}
              </p>
            </div>
          )}
        </div>
      )}

      {!ended ? (
        <div className="dh-actions dh-actions--end">
          {confirmForfeit ? (
            <>
              <span className="dh-note">Forfeit hands the duel to your rival.</span>
              <button type="button" className="dh-btn dh-danger" disabled={busy !== null} onClick={() => void onForfeit()}>
                Confirm forfeit
              </button>
              <button type="button" className="dh-link" onClick={() => setConfirmForfeit(false)}>
                Keep dueling
              </button>
            </>
          ) : (
            <button type="button" className="dh-link dh-danger" onClick={() => setConfirmForfeit(true)}>
              Forfeit duel
            </button>
          )}
        </div>
      ) : null}
    </section>
  );
}

function LastReveal({ r }: { r: DuelRoundResultView }) {
  return (
    <div className="dh-reveal">
      <p>
        <strong>Verse {roman(r.index + 1)}:</strong> answer <span className="dh-mono">{r.choices[r.answerIndex] ?? "—"}</span>
      </p>
      <p className="dh-reveal-line">
        <span className={r.yourCorrect ? "dh-good" : "dh-bad"}>You {r.yourCorrect ? `✓ ${formatSeconds(r.yourMs)}` : "✗"}</span>
        <span className={r.rivalCorrect ? "dh-good" : "dh-bad"}>Rival {r.rivalCorrect ? `✓ ${formatSeconds(r.rivalMs)}` : "✗"}</span>
      </p>
    </div>
  );
}

function headline(duel: DuelView): { title: string; detail: string } {
  const result = duel.result!;
  if (result.reason === "cancelled") return { title: "Challenge withdrawn", detail: "No verses were played." };
  if (result.reason === "expired") return { title: "The duel lapsed", detail: "Both wayfarers stepped away, so no one wins." };
  if (result.decidedBy === "forfeit") {
    return result.outcome === "win"
      ? { title: "Victory by forfeit", detail: "Your rival left the hall." }
      : { title: "Duel forfeited", detail: "The victory passes to your rival." };
  }
  if (result.outcome === "draw") return { title: "A fair draw", detail: "Level on accuracy, and within the speed margin." };
  const by = result.decidedBy === "speed" ? "Level on accuracy — decided by quicker correct answers." : "Decided by accuracy.";
  return result.outcome === "win" ? { title: "Victory", detail: by } : { title: "Defeat", detail: by };
}

function Results({ duel, onLeave, onBack, onPractice }: { duel: DuelView; onLeave: () => void; onBack: () => void; onPractice?: (topic: string) => void }) {
  const { title, detail } = headline(duel);
  return (
    <div className="dh-folio dh-results">
      <p className="dh-kicker">Duel sealed</p>
      <h3 className="dh-title dh-headline" aria-live="polite">
        {title}
      </h3>
      <p className="dh-note">{detail}</p>
      <p className="dh-tally">
        <span>
          {duel.you.name} <span className="dh-mono">{duel.you.correct}</span>
        </span>
        <span aria-hidden="true">·</span>
        <span>
          {duel.rival.name ?? "Rival"} <span className="dh-mono">{duel.rival.correct}</span>
        </span>
      </p>
      <DuelReview rounds={duel.rounds} onPractice={onPractice} />
      {duel.rounds.length > 0 ? (
        <ol className="dh-ledger dh-verses">
          {duel.rounds.map((r) => (
            <li key={r.index} data-verse={r.yourCorrect ? "hit" : "miss"}>
              <span className="dh-numeral">{roman(r.index + 1)}</span>
              <div className="dh-verse-body">
                <p className="dh-verse-prompt">{r.prompt}</p>
                <p className="dh-reveal-line">
                  <span>
                    Answer <span className="dh-mono">{r.choices[r.answerIndex] ?? "—"}</span>
                  </span>
                  <span className={r.yourCorrect ? "dh-good" : "dh-bad"}>
                    You {r.yourChoice === null ? "— no answer" : `${r.yourCorrect ? "✓" : "✗"} ${r.choices[r.yourChoice]} · ${formatSeconds(r.yourMs)}`}
                  </span>
                  <span className={r.rivalCorrect ? "dh-good" : "dh-bad"}>
                    Rival {r.rivalCorrect ? `✓ ${formatSeconds(r.rivalMs)}` : "✗"}
                  </span>
                </p>
                {r.explanation ? (
                  <details className="dh-explain" open={!r.yourCorrect}>
                    <summary>{r.yourCorrect ? "Why" : "Working"}</summary>
                    <p>{r.explanation}</p>
                  </details>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      ) : null}
      <div className="dh-actions">
        <button type="button" className="dh-primary" onClick={onLeave}>
          New duel
        </button>
        <button type="button" className="dh-btn" onClick={onBack}>
          Back
        </button>
      </div>
    </div>
  );
}
