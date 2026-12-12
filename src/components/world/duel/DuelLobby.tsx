"use client";

import { useState, type FormEvent } from "react";
import {
  DUEL_BANDS,
  DUEL_RULES,
  formatInviteCode,
  type DuelBand,
  type DuelConfig,
  type DuelSummaryView,
  type DuelView,
} from "@/contracts/duel";
import { formatClock } from "./duel-client";

export function DuelLobby({
  recent,
  busy,
  onCreate,
  onJoin,
}: {
  recent: DuelSummaryView[];
  busy: string | null;
  onCreate: (config: DuelConfig) => Promise<boolean>;
  onJoin: (code: string) => Promise<boolean>;
}) {
  const [rounds, setRounds] = useState<DuelConfig["rounds"]>(5);
  const [seconds, setSeconds] = useState<DuelConfig["roundSeconds"]>(20);
  const [band, setBand] = useState<DuelBand>("grove");
  const [code, setCode] = useState("");

  const submitCreate = (e: FormEvent) => {
    e.preventDefault();
    void onCreate({ rounds, roundSeconds: seconds, band });
  };
  const submitJoin = (e: FormEvent) => {
    e.preventDefault();
    void onJoin(code);
  };

  return (
    <div className="dh-lobby">
      <p className="dh-crossroads" data-mode="duel">
        <span>Race one friend on the same verses. No hints; accuracy wins.</span>
        <a className="dh-link" href="#starfall/together">
          Rather work as a team? Together
        </a>
      </p>
      <div className="dh-spread">
        <form className="dh-folio dh-form" onSubmit={submitCreate} aria-labelledby="dh-create-title">
          <p className="dh-kicker">I · Issue a challenge</p>
          <h3 id="dh-create-title" className="dh-title">
            Send a private invite
          </h3>
          <OptionRow
            legend="Verses"
            name="dh-rounds"
            value={rounds}
            options={DUEL_RULES.roundOptions.map((n) => ({ value: n, label: String(n) }))}
            onChange={(v) => setRounds(v as DuelConfig["rounds"])}
          />
          <OptionRow
            legend="Seconds per verse"
            name="dh-seconds"
            value={seconds}
            options={DUEL_RULES.secondOptions.map((n) => ({ value: n, label: `${n} s` }))}
            onChange={(v) => setSeconds(v as DuelConfig["roundSeconds"])}
          />
          <OptionRow
            legend="Difficulty"
            name="dh-band"
            value={band}
            options={(Object.keys(DUEL_BANDS) as DuelBand[]).map((b) => ({ value: b, label: DUEL_BANDS[b].label }))}
            onChange={(v) => setBand(v as DuelBand)}
          />
          <p className="dh-note">{DUEL_BANDS[band].blurb}</p>
          <button type="submit" className="dh-primary" disabled={busy !== null}>
            {busy === "create" ? "Minting…" : "Mint invite code"}
          </button>
        </form>

        <form className="dh-folio dh-form" onSubmit={submitJoin} aria-labelledby="dh-join-title">
          <p className="dh-kicker">II · Accept a challenge</p>
          <h3 id="dh-join-title" className="dh-title">
            Enter your rival&rsquo;s code
          </h3>
          <label className="dh-field">
            <span>Invite code</span>
            <input
              className="dh-input dh-code-input"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 12))}
              placeholder="KQ7M-3TXA"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              required
              minLength={8}
            />
          </label>
          <button type="submit" className="dh-btn" disabled={busy !== null || code.replace(/[\s-]/g, "").length < 8}>
            {busy === "join" ? "Joining…" : "Join duel"}
          </button>
          <p className="dh-note">Codes are single-use and lapse after {Math.round(DUEL_RULES.inviteTtlMs / 60_000)} minutes.</p>
        </form>
      </div>

      <section className="dh-section" aria-labelledby="dh-rules-title">
        <h3 id="dh-rules-title" className="dh-title">
          Articles of the duel
        </h3>
        <ol className="dh-ledger">
          <li>
            <span className="dh-numeral">I</span>
            <span>Both wayfarers face the same verse in the same window, timed by the hall&rsquo;s clock — not yours.</span>
          </li>
          <li>
            <span className="dh-numeral">II</span>
            <span>Accuracy first: the most correct answers wins. Speed only splits a level score.</span>
          </li>
          <li>
            <span className="dh-numeral">III</span>
            <span>
              Ties stay fair — if total correct-answer time is within {DUEL_RULES.tieToleranceMsPerRound / 1000} s per verse, it is a draw.
            </span>
          </li>
          <li>
            <span className="dh-numeral">IV</span>
            <span>No gear advantage. Cloaks, tools and unlocks are for show; your rival sees only your first name.</span>
          </li>
          <li>
            <span className="dh-numeral">V</span>
            <span>Afterwards, each miss shows its working. Duels never change your story progress.</span>
          </li>
        </ol>
      </section>

      {recent.length > 0 ? (
        <section className="dh-section" aria-labelledby="dh-record-title">
          <h3 id="dh-record-title" className="dh-title">
            Recent duels
          </h3>
          <ul className="dh-record">
            {recent.map((r) => (
              <li key={r.id}>
                <span className={`dh-verdict dh-verdict--${r.outcome ?? "none"}`}>{summaryLabel(r)}</span>
                <span>vs {r.rivalName ?? "—"}</span>
                <span className="dh-mono">
                  {r.yourCorrect}–{r.rivalCorrect}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function summaryLabel(r: DuelSummaryView): string {
  if (r.reason === "cancelled") return "Withdrawn";
  if (r.reason === "expired") return "Lapsed";
  if (r.outcome === "win") return r.reason === "abandoned" ? "Won by forfeit" : "Victory";
  if (r.outcome === "loss") return r.reason === "abandoned" ? "Forfeited" : "Defeat";
  return "Draw";
}

function OptionRow<T extends string | number>({
  legend,
  name,
  value,
  options,
  onChange,
}: {
  legend: string;
  name: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="dh-options">
      <legend>{legend}</legend>
      <div className="dh-options-row">
        {options.map((o) => (
          <label key={String(o.value)} className="dh-option">
            <input type="radio" name={name} checked={o.value === value} onChange={() => onChange(o.value)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/* ── Invite plate (host waiting) ───────────────────────────────────────── */

export function InvitePlate({ duel, now, busy, onWithdraw }: { duel: DuelView; now: number; busy: string | null; onWithdraw: () => void }) {
  const [copied, setCopied] = useState(false);
  const code = duel.inviteCode ? formatInviteCode(duel.inviteCode) : "—";
  const remaining = duel.inviteExpiresAt ? Date.parse(duel.inviteExpiresAt) - now : 0;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2_000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="dh-folio dh-invite" aria-labelledby="dh-invite-title">
      <p className="dh-kicker">Challenge issued</p>
      <h3 id="dh-invite-title" className="dh-title">
        Share this code with your rival
      </h3>
      <p className="dh-code" aria-label={`Invite code ${code.split("").join(" ")}`}>
        {code}
      </p>
      <div className="dh-actions">
        <button type="button" className="dh-btn" onClick={copy}>
          {copied ? "Copied" : "Copy code"}
        </button>
        <span className="dh-note" role="timer" aria-live="off">
          Lapses in <span className="dh-mono">{formatClock(remaining)}</span>
        </span>
      </div>
      <p className="dh-note">
        {duel.config.rounds} verses · {duel.config.roundSeconds} s each · {DUEL_BANDS[duel.config.band].label}. The duel begins the
        moment they join.
      </p>
      <p className="dh-note" role="status">
        Waiting for your rival…
      </p>
      <button type="button" className="dh-link dh-danger" onClick={onWithdraw} disabled={busy !== null}>
        Withdraw challenge
      </button>
    </section>
  );
}
