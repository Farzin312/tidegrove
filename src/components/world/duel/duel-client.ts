import { gardenFetch } from "@/components/shell/garden-session";
import type { DuelConfig, DuelLobbyView, DuelView } from "@/contracts/duel";

/** Thin first-party client for /api/duels (session cookie + explicit UI provenance header). */
export class DuelApiError extends Error {
  constructor(
    public readonly code: string,
    public readonly status: number,
    message: string,
    public readonly details: Record<string, unknown> | null,
  ) {
    super(message);
    this.name = "DuelApiError";
  }
}

async function readJson(res: Response): Promise<Record<string, unknown>> {
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new DuelApiError(
      String(data.error ?? "REQUEST_FAILED"),
      res.status,
      String(data.message ?? "The duel hall could not be reached. Please try again."),
      (data.details as Record<string, unknown> | null) ?? null,
    );
  }
  return data;
}

export async function fetchDuelLobby(duelId: string | null, signal?: AbortSignal): Promise<DuelLobbyView> {
  const url = duelId ? `/api/duels?id=${encodeURIComponent(duelId)}` : "/api/duels";
  const res = await gardenFetch(url, { cache: "no-store", credentials: "same-origin", signal });
  return (await readJson(res)) as unknown as DuelLobbyView;
}

type DuelPost =
  | { action: "create"; config: DuelConfig }
  | { action: "join"; code: string }
  | { action: "answer"; duelId: string; round: number; choice: number }
  | { action: "abandon"; duelId: string };

export async function postDuel(body: DuelPost): Promise<DuelView> {
  const res = await gardenFetch("/api/duels", {
    method: "POST",
    cache: "no-store",
    credentials: "same-origin",
    headers: { "content-type": "application/json", "x-idea-branch-ui": "1" },
    body: JSON.stringify(body),
  });
  const data = await readJson(res);
  return data.duel as DuelView;
}

const ROMAN: Array<[number, string]> = [
  [10, "X"],
  [9, "IX"],
  [5, "V"],
  [4, "IV"],
  [1, "I"],
];

export function roman(n: number): string {
  let out = "";
  let rest = Math.max(0, Math.floor(n));
  for (const [value, glyph] of ROMAN) {
    while (rest >= value) {
      out += glyph;
      rest -= value;
    }
  }
  return out || "—";
}

export function formatSeconds(ms: number | null): string {
  if (ms === null) return "—";
  return `${(ms / 1000).toFixed(1)} s`;
}

export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}
