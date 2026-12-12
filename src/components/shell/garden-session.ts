import { VIEWER_CHANGED, VIEWER_HEADER } from "@/contracts/garden-session";

export type Session = {
  authRequired: boolean;
  inviteRequired?: boolean;
  user: { displayName: string; email: string; islandName: string } | null;
  signedIn: boolean;
};
const change = "tidegrove:account-changed";
let binding: Promise<{ viewer: string; session: Session }> | undefined;
let expired = false;
let scope: string | undefined;

/** Opaque login marker for per-tab interface preferences. */
export function viewerScope() { return expired ? undefined : scope; }

function lock() {
  expired = true;
  window.dispatchEvent(new Event(change));
}

export function announceAccountChange() {
  // No identity or credential is written to storage. The server also checks each game request.
  try { window.localStorage.setItem(change, String(Date.now())); } catch { /* Storage may be disabled. */ }
  expired = true;
}

async function readViewer() {
  const result = await fetch("/api/auth/me", { cache: "no-store", credentials: "same-origin" });
  const viewer = result.headers.get(VIEWER_HEADER);
  if (!result.ok || !viewer) throw new Error("Could not confirm the current account.");
  return { viewer, session: await result.json() as Session };
}

export function pageViewer() {
  binding ??= readViewer().then(result => { scope = result.viewer; return result; }).catch(error => { binding = undefined; throw error; });
  return binding;
}

/** Every game request and retry belongs to the same viewer as the first read in this document. */
export async function gardenFetch(path: string, init: RequestInit = {}) {
  if (!path.startsWith("/api/")) throw new Error("Expected a garden route.");
  const { viewer } = await pageViewer();
  if (expired) throw new Error("The account changed.");
  const headers = new Headers(init.headers);
  headers.set(VIEWER_HEADER, viewer);
  if (init.method && init.method !== "GET") headers.set("x-idea-branch-ui", "1");
  const result = await fetch(path, { ...init, headers, credentials: "same-origin" });
  if (result.status === VIEWER_CHANGED) lock();
  return result;
}

/** Hide a stale tab, including one restored from the browser’s back/forward cache. */
export function observeViewer(onChange: () => void) {
  if (expired) onChange();
  const storage = (event: StorageEvent) => { if (event.key === change) lock(); };
  const restore = (event: PageTransitionEvent) => {
    if (event.persisted && binding) {
      void Promise.all([binding, readViewer()]).then(([a, b]) => { if (a.viewer !== b.viewer) lock(); }).catch(lock);
    }
  };
  window.addEventListener(change, onChange);
  window.addEventListener("storage", storage);
  window.addEventListener("pageshow", restore);
  return () => {
    window.removeEventListener(change, onChange);
    window.removeEventListener("storage", storage);
    window.removeEventListener("pageshow", restore);
  };
}
