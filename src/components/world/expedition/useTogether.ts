"use client";

import { gardenFetch } from "@/components/shell/garden-session";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ExpeditionAction, ExpeditionLobbyView } from "@/contracts/expedition";

type Gesture<T> = T extends ExpeditionAction ? Omit<T, "requestId"> : never;
export type PlayTogether = (gesture: Gesture<ExpeditionAction>) => void;

class ExpeditionError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}
async function request(id?: string, body?: ExpeditionAction, signal?: AbortSignal): Promise<ExpeditionLobbyView> {
  const url = "/api/expeditions" + (!body && id ? "?id=" + encodeURIComponent(id) : "");
  const response = await gardenFetch(url, {
    method: body ? "POST" : "GET",
    signal, cache: "no-store",
    headers: { "x-idea-branch-ui": "1", "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new ExpeditionError(response.status, data.message ?? "This room is unavailable.");
  return data;
}

const reason = (err: unknown) => err instanceof ExpeditionError ? err.message : "The connection broke. Your last saved turn is safe.";

/** The server owns both seats. Invalidate outstanding reads on every write and room change. */
export function useTogether() {
  const [lobby, setLobby] = useState<ExpeditionLobbyView>();
  const [problem, setProblem] = useState("");
  const [offline, setOffline] = useState("");
  const [pending, setPending] = useState(false);
  const [retry, setRetry] = useState<ExpeditionAction>();
  const [auth, setAuth] = useState(false);
  const epoch = useRef(0);
  const saving = useRef(false);
  const reading = useRef<AbortController | null>(null);
  const offset = useRef(0);
  const serverNow = useCallback(() => Date.now() + offset.current, []);
  const live = lobby?.expedition;
  const roomId = live?.id;
  const playing = live?.status === "open" || live?.status === "active";

  const update = useCallback((next: ExpeditionLobbyView) => {
    offset.current = Date.parse(next.serverNow) - Date.now();
    setLobby(last => {
      const a = last?.expedition, b = next.expedition;
      if (a && b && a.id === b.id && (a.role !== b.role || a.revision >= b.revision)) return last;
      return next;
    });
    setOffline("");
    setAuth(false);
  }, []);
  const refresh = useCallback(async (id?: string, background = false) => {
    if (saving.current || (background && reading.current)) return;
    const n = ++epoch.current;
    reading.current?.abort();
    const controller = new AbortController();
    reading.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 12000);
    try {
      const result = await request(id, undefined, controller.signal);
      if (epoch.current === n) update(result);
    } catch (err) {
      if (epoch.current !== n) return;
      if (err instanceof ExpeditionError && err.status === 404 && id) {
        setProblem("This expedition is no longer on file.");
        void refresh();
      } else {
        const signIn = err instanceof ExpeditionError && [401, 403].includes(err.status);
        if (signIn) { setAuth(true); setLobby(undefined); setRetry(undefined); }
        setOffline(reason(err));
      }
    } finally {
      clearTimeout(timeout);
      if (reading.current === controller) reading.current = null;
    }
  }, [update]);

  useEffect(() => {
    void refresh();
    const invalidate = () => { epoch.current += 1; reading.current?.abort(); };
    return invalidate;
  }, [refresh]);

  useEffect(() => {
    if (!playing || auth || retry) return;
    const sync = () => { if (!document.hidden) void refresh(roomId, true); };
    const timer = window.setInterval(sync, offline ? 4800 : 1400);
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("online", sync);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("online", sync);
    };
  }, [playing, auth, roomId, refresh, offline, retry]);

  async function submit(body: ExpeditionAction) {
    if (saving.current) return;
    saving.current = true;
    const n = ++epoch.current;
    reading.current?.abort();
    setPending(true);
    setProblem("");
    setRetry(undefined);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    let reload = false;
    try {
      const next = await request(undefined, body, controller.signal);
      if (n === epoch.current) update(next);
    } catch (err) {
      if (n !== epoch.current) return;
      if (!(err instanceof ExpeditionError) || err.status >= 500) {
        // A dropped response may hide a committed move. Reuse the whole request on retry.
        setRetry(body);
        setProblem("We couldn’t confirm that move. Check it again without repeating it.");
      } else {
        setProblem(reason(err));
        reload = err.status === 409 || err.status === 401 || err.status === 403 ||
          (err.status === 404 && body.action !== "join");
      }
    } finally {
      clearTimeout(timeout);
      saving.current = false;
      if (epoch.current === n) {
        setPending(false);
        if (reload) void refresh("expeditionId" in body ? body.expeditionId : undefined);
      }
    }
  }
  const play: PlayTogether = gesture => {
    if (saving.current || retry) return;
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    const requestId = Array.from(bytes, n => n.toString(16).padStart(2, "0")).join("");
    void submit({ ...gesture, requestId });
  };
  function open(id?: string) {
    if (saving.current) return;
    setProblem("");
    setRetry(undefined);
    void refresh(id);
  }
  return {
    lobby, problem, offline, pending, locked: pending || !!retry, auth, play, open,
    retry: retry ? () => void submit(retry) : undefined,
    serverNow,
  };
}
