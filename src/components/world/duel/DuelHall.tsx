"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import type { WayfarerProfile } from "@/contracts/avatar";
import {
  isLiveDuel,
  type DuelLobbyView,
  type DuelView,
} from "@/contracts/duel";
import { DuelLobby, InvitePlate } from "./DuelLobby";
import { DuelArena } from "./DuelArena";
import { DuelApiError, fetchDuelLobby, postDuel } from "./duel-client";

export interface DuelHallProps {
  wayfarer: WayfarerProfile;
  onBack: () => void;
  onMood?: (mood: "calm" | "battle" | "return") => void;
  /** Starts three Foundations practice problems outside the story; undefined while occupied. */
  onPractice?: (topic: string) => void;
}

const POLL_MS = 1_000;

/** Private two-account Knowledge Duels: lobby, invite, live arena, and sealed results. */
export function DuelHall({ wayfarer, onBack, onMood, onPractice }: DuelHallProps) {
  const [lobby, setLobby] = useState<DuelLobbyView | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [connection, setConnection] = useState<string | null>(null);
  const [fatal, setFatal] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [, setTick] = useState(0);
  const offsetRef = useRef(0);
  const generation = useRef(0);
  const applied = useRef(0);
  const focusRef = useRef<string | null>(null);
  focusRef.current = focusId;

  const serverNow = useCallback(() => Date.now() + offsetRef.current, []);

  const refresh = useCallback(async () => {
    const request = ++generation.current;
    try {
      const sentAt = Date.now();
      const next = await fetchDuelLobby(focusRef.current);
      if (request < applied.current) return;
      applied.current = request;
      const receivedAt = Date.now();
      offsetRef.current = Date.parse(next.serverNow) - (sentAt + receivedAt) / 2;
      setConnection(null);
      setLobby(next);
      setFatal(null);
      if (next.duel && focusRef.current !== next.duel.id) setFocusId(next.duel.id);
      return next.duel;
    } catch (err) {
      if (request < applied.current) return;
      applied.current = request;
      if (err instanceof DuelApiError && err.status === 404 && focusRef.current) {
        setFocusId(null);
        focusRef.current = null;
        return;
      }
      if (err instanceof DuelApiError && (err.status === 401 || err.status === 403)) {
        setFatal(err.message);
        return;
      }
      setConnection(err instanceof DuelApiError ? err.message : "The duel hall could not be reached.");
    }
  }, []);

  const duel = lobby?.duel ?? null;
  const mood = duel?.status === "active" ? "battle" : duel?.status === "finished" ? "return" : "calm";
  useEffect(() => { onMood?.(mood); }, [onMood, mood]);
  const live = duel ? isLiveDuel(duel.status) : false;

  useEffect(() => {
    void refresh();
  }, [refresh, focusId]);

  // Poll while a duel is live; pause while the tab is hidden.
  useEffect(() => {
    if (!live) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [live, refresh]);

  // Re-fetch exactly at server-clock boundaries (verse opens / closes) for a crisp reveal.
  const round = duel?.currentRound ?? null;
  const boundary = round ? (round.phase === "countdown" ? round.opensAt : round.closesAt) : null;
  useEffect(() => {
    if (!boundary) return;
    const wait = Date.parse(boundary) - serverNow() + 80;
    if (wait < 0 || wait > 120_000) return;
    const id = window.setTimeout(() => void refresh(), wait);
    return () => window.clearTimeout(id);
  }, [boundary, refresh, serverNow]);

  // Local display clock for countdowns.
  useEffect(() => {
    if (!live) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 250);
    return () => window.clearInterval(id);
  }, [live]);

  const run = useCallback(
    async (label: string, action: () => Promise<DuelView>) => {
      setBusy(label);
      setError(null);
      try {
        const view = await action();
        applied.current = ++generation.current;
        setLobby((prev) => ({ serverNow: prev?.serverNow ?? new Date().toISOString(), recent: prev?.recent ?? [], duel: view }));
        setConnection(null);
        setFocusId(view.id);
        focusRef.current = view.id;
        return true;
      } catch (err) {
        if (err instanceof DuelApiError && err.code === "ALREADY_IN_DUEL" && typeof err.details?.duelId === "string") {
          setFocusId(err.details.duelId);
          focusRef.current = err.details.duelId;
          setError("You already have a duel in progress — here it is.");
          void refresh();
          return false;
        }
        // A lost response may have committed. Re-read before asking anyone to act twice.
        if (!(err instanceof DuelApiError) || err.status === 409 || err.status >= 500) {
          const recovered = await refresh();
          if (recovered) {
            if (label === "create" || label === "join") return true;
            if (label === "answer" && recovered.id === duel?.id) {
              const index = duel.currentRound?.index;
              const submitted = recovered.currentRound?.index === index
                ? recovered.currentRound?.yourChoice : recovered.rounds.find(r => r.index === index)?.yourChoice;
              if (submitted != null) return true;
            }
            if ((label === "forfeit" || label === "withdraw") && !isLiveDuel(recovered.status)) return true;
          }
        }
        setError(err instanceof DuelApiError ? err.message : "We couldn’t confirm that move. Check the duel and try again.");
        return false;
      } finally {
        setBusy(null);
      }
    },
    [refresh, duel],
  );

  const leaveResults = useCallback(() => {
    applied.current = ++generation.current;
    setFocusId(null);
    focusRef.current = null;
    setLobby((prev) => (prev ? { ...prev, duel: null } : prev));
    setError(null);
    void refresh();
  }, [refresh]);

  let body: ReactNode;
  if (fatal) {
    body = (
      <div className="dh-folio dh-empty" role="alert">
        <p className="dh-kicker">Sign-in required</p>
        <p>{fatal}</p>
        <p className="dh-note">Each wayfarer duels from their own signed-in account. Agents and Visitor Passes cannot enter.</p>
        <Link href="/login?next=%2Fworld%23starfall%2Fduels" className="dh-link">Sign in for duels</Link>
      </div>
    );
  } else if (!lobby) {
    body = connection ? null : (
      <p className="dh-note dh-loading" role="status">
        Opening the duel hall…
      </p>
    );
  } else if (duel && duel.status === "open" && duel.role === "host") {
    body = <InvitePlate duel={duel} now={serverNow()} busy={busy} onWithdraw={() => run("withdraw", () => postDuel({ action: "abandon", duelId: duel.id }))} />;
  } else if (duel) {
    body = (
      <DuelArena
        duel={duel}
        wayfarer={wayfarer}
        now={serverNow()}
        busy={busy}
        onAnswer={(roundIndex, choice) => run("answer", () => postDuel({ action: "answer", duelId: duel.id, round: roundIndex, choice }))}
        onForfeit={() => run("forfeit", () => postDuel({ action: "abandon", duelId: duel.id }))}
        onLeave={leaveResults}
        onBack={onBack}
        onPractice={onPractice}
      />
    );
  } else {
    body = (
      <DuelLobby
        recent={lobby.recent}
        busy={busy}
        onCreate={(config) => run("create", () => postDuel({ action: "create", config }))}
        onJoin={(code) => run("join", () => postDuel({ action: "join", code }))}
      />
    );
  }

  return (
    <div className="duel-hall">
      <header className="dh-top">
        <button type="button" className="dh-link" onClick={onBack}>
          ← Back
        </button>
        <p className="dh-kicker">Knowledge Duels · private, two wayfarers</p>
      </header>
      {connection && !fatal && <div role="alert" className="dh-alert">
        {connection} <button type="button" className="dh-link" onClick={() => void refresh()}>Reconnect</button>
      </div>}
      {error ? (
        <p className="dh-alert" role="alert">
          {error}
        </p>
      ) : null}
      {body}
    </div>
  );
}
