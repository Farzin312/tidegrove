"use client";

/**
 * The shared account, preferences, rewards and Gardener for the island and the garden rooms.
 * Pages render inside it and own their own <main> + <h1>.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { GardenerTurnResponse, GardenWallet } from "@/contracts/garden-economy";
import { GardenGlyph } from "@/components/art/GardenGlyphs";
import { announceAccountChange, gardenFetch, observeViewer, pageViewer, type Session } from "./garden-session";
import { WayfarerJournal } from "./WayfarerJournal";
import { RewardToast, StoryButton, type GardenReward } from "@/components/ui/GardenPrimitives";
import { GardenerDrawer, type GardenerRequest } from "./GardenerDrawer";
import { GARDEN_REFRESH_EVENT, readPref, ringGardenChime, writePref, type GardenChime } from "./garden-signals";

export { GARDEN_REFRESH_EVENT, emitGardenRefresh, type GardenChime, type GardenRefreshDetail } from "./garden-signals";
export type { GardenerRequest } from "./GardenerDrawer";

/** `showRewardToast(result.reward)` works as-is with a `WateringResult`. */
export interface RewardToastInput extends GardenReward {
  text?: string;
  celebrationText?: string;
  /** Adds the golden sparkle and the bloom chime. */
  levelUp?: boolean;
}

export interface GardenShellValue {
  account: { displayName: string; islandName: string } | null;
  signOut?: () => Promise<void>;
  quietMode: boolean;
  toggleQuietMode: () => void;
  soundEnabled: boolean;
  toggleSound: () => void;
  /** Tiny synthesized marimba / water-drop chime. Silent when sound is off or in quiet mode. */
  playGardenChime: (kind?: GardenChime) => void;
  wallet: GardenWallet | null;
  /** Re-fetches the wallet, or adopts one you already hold (e.g. `WateringResult.wallet`). */
  refreshWallet: (next?: GardenWallet | null) => Promise<void>;
  /** Opens the AI Gardener: bare, with a prefilled prompt, or with a full request (focus a seed, pick a companion, auto-send). */
  openGardener: (request?: string | GardenerRequest) => void;
  closeGardener: () => void;
  gardenerOpen: boolean;
  /** `showRewardToast("Watered!", { dewdrops: 2 })` or `showRewardToast({ celebrationText, dewdrops, sunbeams, levelUp })`. */
  showRewardToast: (input: string | RewardToastInput, reward?: GardenReward) => void;
}

const noop = () => {};
/** Outside the shell (isolated previews, tests) the hook is inert rather than fatal. */
const INERT: GardenShellValue = {
  account: null,
  quietMode: false,
  toggleQuietMode: noop,
  soundEnabled: false,
  toggleSound: noop,
  playGardenChime: noop,
  wallet: null,
  refreshWallet: async () => {},
  openGardener: noop,
  closeGardener: noop,
  gardenerOpen: false,
  showRewardToast: noop,
};

const GardenShellContext = createContext<GardenShellValue>(INERT);

export function useGardenShell(): GardenShellValue {
  return useContext(GardenShellContext);
}

const isWallet = (value: unknown): value is GardenWallet =>
  typeof value === "object" && value !== null && typeof (value as GardenWallet).sunbeams === "number" && typeof (value as GardenWallet).dewdrops === "number";

type Toast = { id: number; text: string; reward?: GardenReward; levelUp: boolean };

function isPublicPage(pathname: string) {
  return /^\/(login|register|story)(\/|$)/.test(pathname);
}

/** A delayed viewer lookup must not redirect a different page or revive a locked account. */
export function watchGardenSession(pathname: string, onReady: (session: Session) => void, onChange: () => void) {
  let live = true;
  const stop = observeViewer(() => {
    live = false;
    onChange();
  });
  const check = () => {
    void pageViewer().then(({ session }) => {
      if (!live || window.location.pathname !== pathname) return;
      if (session.authRequired && (!session.signedIn || !session.user)) {
        const params = new URLSearchParams(window.location.search);
        params.delete("_rsc");
        const next = pathname + (params.size ? `?${params}` : "");
        window.location.replace(`/login?next=${encodeURIComponent(next)}`);
        return;
      }
      onReady(session);
    }).catch(() => {
      // A connection failure is not evidence of a signed-out account.
      if (live) window.addEventListener("online", check, { once: true });
    });
  };
  if (live && !isPublicPage(pathname)) check();
  return () => {
    live = false;
    stop();
    window.removeEventListener("online", check);
  };
}

/* ───────────── Shell ───────────── */

export function GardenShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/";
  const publicPage = isPublicPage(pathname);
  const [journal, setJournal] = useState(false);
  const [quietMode, setQuietMode] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [wallet, setWallet] = useState<GardenWallet | null>(null);
  const [account, setAccount] = useState<{ displayName: string; email: string; islandName: string } | null>(null);
  const [changed, setChanged] = useState(false);
  const [gardenerOpen, setGardenerOpen] = useState(false);
  const [request, setRequest] = useState<(GardenerRequest & { nonce: number }) | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const counter = useRef(0);
  const walletRequest = useRef(0);

  useEffect(() => {
    setQuietMode(readPref("idea-branch:quiet", false));
    setSoundEnabled(readPref("idea-branch:sound", true));
  }, []);

  const toggleQuietMode = useCallback(() => {
    setQuietMode((on) => {
      writePref("idea-branch:quiet", !on);
      return !on;
    });
  }, []);
  const toggleSound = useCallback(() => {
    setSoundEnabled((on) => {
      writePref("idea-branch:sound", !on);
      return !on;
    });
  }, []);

  const playGardenChime = useCallback(
    (kind?: GardenChime) => {
      if (soundEnabled && !quietMode) ringGardenChime(kind);
    },
    [soundEnabled, quietMode],
  );

  const refreshWallet = useCallback(async (next?: GardenWallet | null) => {
    const requestId = ++walletRequest.current;
    if (isWallet(next)) {
      setWallet(next);
      return;
    }
    try {
      const res = await gardenFetch("/api/market?walletOnly=1", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const found = data?.wallet ?? data;
      if (requestId === walletRequest.current && isWallet(found)) setWallet(found);
    } catch {
      /* offline: keep showing the last known wallet */
    }
  }, []);

  const clearAccount = useCallback(() => {
    walletRequest.current++;
    setJournal(false); setGardenerOpen(false); setRequest(null);
    setAccount(null); setWallet(null); setToast(null);
  }, []);
  useEffect(() => {
    if (changed) return;
    if (publicPage) clearAccount();
    const onRefresh = () => void refreshWallet();
    const stop = watchGardenSession(pathname, (session) => {
      setAccount(session.signedIn ? session.user : null);
      onRefresh();
      window.addEventListener(GARDEN_REFRESH_EVENT, onRefresh);
    }, () => {
      clearAccount();
      setChanged(true);
    });
    return () => {
      stop();
      window.removeEventListener(GARDEN_REFRESH_EVENT, onRefresh);
    };
  }, [refreshWallet, pathname, publicPage, clearAccount, changed]);

  const signOut = useCallback(async () => {
    const result = await gardenFetch("/api/auth/logout", { method: "POST", headers: { "x-idea-branch-ui": "1" } }).catch(() => null);
    if (!result?.ok) {
      setToast({ id: ++counter.current, levelUp: false, text: "Could not sign out. Check your connection and try again." });
      return;
    }
    clearAccount();
    announceAccountChange();
    window.location.replace("/login");
  }, [clearAccount]);

  const openGardener = useCallback((input?: string | GardenerRequest) => {
    /* Tolerates being used directly as an onClick handler: a click event is not a request. */
    const next = typeof input === "string" ? { prompt: input } : input && typeof input === "object" && !("nativeEvent" in input) ? input : null;
    if (next) setRequest({ ...next, nonce: (counter.current += 1) });
    setGardenerOpen(true);
  }, []);
  const closeGardener = useCallback(() => setGardenerOpen(false), []);

  const showRewardToast = useCallback(
    (input: string | RewardToastInput, reward?: GardenReward) => {
      const given = typeof input === "string" ? { text: input, ...reward } : input;
      const coins = { dewdrops: given.dewdrops, sunbeams: given.sunbeams };
      const text = given.text ?? given.celebrationText ?? (given.levelUp ? "Your idea grew a whole stage!" : "The garden thanks you.");
      setToast({ id: (counter.current += 1), text, reward: coins.dewdrops || coins.sunbeams ? coins : undefined, levelUp: Boolean(given.levelUp) });
      playGardenChime(given.levelUp ? "bloom" : "coin");
    },
    [playGardenChime],
  );

  const handleTurn = useCallback(
    (turn: GardenerTurnResponse, changed: boolean) => {
      if (isWallet(turn.wallet)) setWallet(turn.wallet);
      if (changed) playGardenChime("plant");
    },
    [playGardenChime],
  );

  const value = useMemo<GardenShellValue>(
    () => ({ account, signOut: account ? signOut : undefined, quietMode, toggleQuietMode, soundEnabled, toggleSound, playGardenChime, wallet, refreshWallet, openGardener, closeGardener, gardenerOpen, showRewardToast }),
    [account, signOut, quietMode, toggleQuietMode, soundEnabled, toggleSound, playGardenChime, wallet, refreshWallet, openGardener, closeGardener, gardenerOpen, showRewardToast],
  );

  const quietTitle = quietMode ? "Quiet mode is on — wake the garden" : "Quiet mode — calm the motion and chimes";

  if (changed) return <main className="shell-change" role="alert">
    <img src="/art/asterweave/crest.webp" alt="" width={68} height={68} />
    <h1>The account changed</h1>
    <p>This tab has paused. Your saved game is still with your account.</p>
    <StoryButton variant="primary" onClick={() => window.location.replace("/login")}>Choose account</StoryButton>
  </main>;

  if (publicPage) {
    return <GardenShellContext.Provider value={value}>{children}</GardenShellContext.Provider>;
  }

  return (
    <GardenShellContext.Provider value={value}>
      <div className="garden-shell" data-quiet-mode={quietMode ? "true" : "false"} data-route={pathname === "/world" ? "world" : "room"}>
        <a className="shell-skip" href="#garden-content">
          Skip to the garden
        </a>

        {pathname !== "/world" && <>
          <header className="shell-header">
            <Link href="/world" className="shell-brand">
              <img src="/art/asterweave/crest.webp" width={34} height={34} alt="" />
              <span className="shell-brand__name">Asterweave</span>
            </Link>
            <div className="shell-tools">
              <button type="button" className="shell-tool" onClick={() => openGardener()} aria-label="Ask the Gardener">
                <img src="/art/ai-gardener-sproutling.webp" width={32} height={32} alt="" /><span>Gardener</span>
              </button>
              <button type="button" className="shell-tool" aria-haspopup="dialog" aria-expanded={journal} onClick={() => setJournal(true)}>
                <img src="/art/hud-guide.webp" width={28} height={28} alt="" />Journal
              </button>
            </div>
          </header>
          {journal && <WayfarerJournal shell={value} onClose={() => setJournal(false)} />}
        </>}

        <div id="garden-content" className="garden-shell__content" tabIndex={-1}>
          {children}
        </div>

        {toast ? <RewardToast key={toast.id} text={toast.text} reward={toast.reward} levelUp={toast.levelUp} onDone={() => setToast(null)} /> : null}

        <GardenerDrawer
          open={gardenerOpen}
          onClose={closeGardener}
          request={request}
          quietMode={quietMode}
          onTurn={handleTurn}
          settings={
            <span className="gardener__settings">
              <StoryButton variant="ghost" iconOnly aria-label="Quiet mode" aria-pressed={quietMode} title={quietTitle} onClick={toggleQuietMode}>
                <GardenGlyph name="moon" size={20} />
              </StoryButton>
              <StoryButton variant="ghost" iconOnly aria-label="Garden chimes" aria-pressed={soundEnabled} title={soundEnabled ? "Chimes are on" : "Chimes are off"} onClick={toggleSound}>
                <GardenGlyph name={soundEnabled ? "sound-on" : "sound-off"} size={20} />
              </StoryButton>
            </span>
          }
        />
      </div>
    </GardenShellContext.Provider>
  );
}
