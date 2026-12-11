"use client";

/**
 * The single owned app shell: whisper-quiet header, mobile wooden dock,
 * floating Sproutling, reward toasts and the AI Gardener drawer.
 * Pages render inside it and own their own <main> + <h1>.
 */
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { GardenerTurnResponse, GardenWallet } from "@/contracts/garden-economy";
import { GardenGlyph, type GardenGlyphName } from "@/components/art/GardenGlyphs";
import { SproutlingAvatar } from "@/components/art/GardenSprites";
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

/* ───────────── Rooms ───────────── */

const ROOMS: Array<{ href: string; label: string; short: string; glyph: GardenGlyphName }> = [
  { href: "/world", label: "3D World", short: "3D", glyph: "sparkle" },
  { href: "/", label: "Meadow", short: "Meadow", glyph: "meadow" },
  { href: "/branches", label: "Canopy", short: "Canopy", glyph: "canopy" },
  { href: "/forecast", label: "Sky Lab", short: "Sky Lab", glyph: "cloud" },
  { href: "/resurface", label: "Dew", short: "Dew", glyph: "droplet" },
  { href: "/studio", label: "Conservatory", short: "Studio", glyph: "quill" },
  { href: "/market", label: "Stall", short: "Stall", glyph: "stall" },
];

const isRoomActive = (pathname: string, href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));

const compact = (n: number) => (n >= 10000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));

const isWallet = (value: unknown): value is GardenWallet =>
  typeof value === "object" && value !== null && typeof (value as GardenWallet).sunbeams === "number" && typeof (value as GardenWallet).dewdrops === "number";

type Toast = { id: number; text: string; reward?: GardenReward; levelUp: boolean };

/* ───────────── Shell ───────────── */

export function GardenShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const isAuthPage = pathname === "/login" || pathname === "/register";
  const [quietMode, setQuietMode] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [wallet, setWallet] = useState<GardenWallet | null>(null);
  const [account, setAccount] = useState<{ displayName: string; email: string; islandName: string } | null>(null);
  const [authRequired, setAuthRequired] = useState(false);
  const [gardenerOpen, setGardenerOpen] = useState(false);
  const [request, setRequest] = useState<(GardenerRequest & { nonce: number }) | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const counter = useRef(0);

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
    if (isWallet(next)) {
      setWallet(next);
      return;
    }
    try {
      const res = await fetch("/api/market?walletOnly=1", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const found = data?.wallet ?? data;
      if (isWallet(found)) setWallet(found);
    } catch {
      /* offline: keep showing the last known wallet */
    }
  }, []);

  useEffect(() => {
    if (isAuthPage) return;
    const onRefresh = () => void refreshWallet();
    onRefresh();
    fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        setAuthRequired(Boolean(data.authRequired));
        if (data.user) setAccount(data.user);
      })
      .catch(() => {});
    window.addEventListener(GARDEN_REFRESH_EVENT, onRefresh);
    return () => window.removeEventListener(GARDEN_REFRESH_EVENT, onRefresh);
  }, [refreshWallet, isAuthPage]);

  const signOut = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST", headers: { "x-idea-branch-ui": "1" } }).catch(() => {});
    setAccount(null);
    router.push("/login");
    router.refresh();
  }, [router]);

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
    () => ({ quietMode, toggleQuietMode, soundEnabled, toggleSound, playGardenChime, wallet, refreshWallet, openGardener, closeGardener, gardenerOpen, showRewardToast }),
    [quietMode, toggleQuietMode, soundEnabled, toggleSound, playGardenChime, wallet, refreshWallet, openGardener, closeGardener, gardenerOpen, showRewardToast],
  );

  const current = (href: string) => (isRoomActive(pathname, href) ? ("page" as const) : undefined);
  const quietTitle = quietMode ? "Quiet mode is on — wake the garden" : "Quiet mode — calm the motion and chimes";

  if (isAuthPage) {
    return <GardenShellContext.Provider value={value}>{children}</GardenShellContext.Provider>;
  }

  return (
    <GardenShellContext.Provider value={value}>
      <div className="garden-shell" data-quiet-mode={quietMode ? "true" : "false"}>
        <a className="shell-skip" href="#garden-content">
          Skip to the garden
        </a>

        <header className="shell-header">
          <Link href="/world" className="shell-brand">
            <img src="/art/tidegrove-emblem.webp" width={34} height={34} alt="" />
            <span className="shell-brand__name">Tidegrove</span>
          </Link>

          <nav className="shell-nav" aria-label="Garden rooms">
            {ROOMS.map((room) => (
              <Link key={room.href} href={room.href} className="shell-nav__link" aria-current={current(room.href)}>
                {room.label}
              </Link>
            ))}
          </nav>

          <div className="shell-tools">
            <Link href="/market" className="wallet-badge" title="Your wallet — open the Seed Stall">
              <span className="wallet-badge__coin">
                <GardenGlyph name="sun" tone="sun" size={18} />
                {wallet ? compact(wallet.sunbeams) : "–"}
                <span className="visually-hidden"> Sunbeams,</span>
              </span>
              <span className="wallet-badge__coin">
                <GardenGlyph name="droplet" tone="dew" size={18} />
                {wallet ? compact(wallet.dewdrops) : "–"}
                <span className="visually-hidden"> Dewdrops. Open the Seed Stall</span>
              </span>
            </Link>
            <Link href="/gate" className="shell-tool" title="Garden Gate — AI clients, approvals and undo" aria-current={current("/gate")}>
              <GardenGlyph name="gate" />
              <span className="shell-tool__label">Gate</span>
            </Link>
            <button type="button" className="shell-tool shell-tool--sproutling" aria-label="Ask Sproutling, your AI gardener" title="Ask Sproutling" onClick={() => openGardener()}>
              <SproutlingAvatar size={28} />
              <span className="shell-tool__label">Sproutling</span>
            </button>
            <button type="button" className="shell-tool shell-tool--quiet" aria-pressed={quietMode} title={quietTitle} onClick={toggleQuietMode}>
              <GardenGlyph name="moon" />
              <span className="shell-tool__label">Quiet</span>
            </button>
            {account && authRequired ? (
              <button type="button" className="shell-tool" title={`Signed in as ${account.displayName} (${account.email}) — click to sign out`} onClick={() => void signOut()}>
                <GardenGlyph name="shield" size={16} />
                <span className="shell-tool__label">{account.displayName.split(" ")[0]} · Out</span>
              </button>
            ) : !account ? (
              <Link href="/login" className="shell-tool" title="Sign in or create your personal Tidegrove account">
                <GardenGlyph name="shield" size={16} />
                <span className="shell-tool__label">Sign in</span>
              </Link>
            ) : null}
          </div>
        </header>

        <div id="garden-content" className="garden-shell__content" tabIndex={-1}>
          {children}
        </div>

        <nav className="shell-dock" aria-label="Garden rooms">
          {ROOMS.map((room) => (
            <Link key={room.href} href={room.href} className="shell-dock__link" aria-current={current(room.href)}>
              <GardenGlyph name={room.glyph} size={22} />
              {room.short}
            </Link>
          ))}
        </nav>

        <button type="button" className="gardener-fab" aria-label="Ask Sproutling, your AI gardener" onClick={() => openGardener()}>
          <span className="gardener-fab__hint" aria-hidden="true">
            Ask Sproutling
          </span>
          <SproutlingAvatar size={76} />
        </button>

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
