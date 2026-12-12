"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { GardenGlyph } from "@/components/art/GardenGlyphs";
import type { GardenShellValue } from "./GardenShell";

const rooms = [
  ["/world", "World", "Walk the island", "hud-archipelago"],
  ["/", "Meadow", "Capture and tend ideas", "stage-sapling"],
  ["/branches", "Canopy", "Connect your ideas", "spell-arcane-branch"],
  ["/forecast", "Sky Lab", "Test a plan", "weather-compass"],
  ["/resurface", "Dew", "Revisit old thoughts", "spell-rain-cloud"],
  ["/studio", "Conservatory", "Write and export", "hud-guide"],
  ["/market", "Seed Stall", "Browse upgrades", "upgrade-brass-can"],
  ["/gate", "Garden Gate", "AI access and approvals", "garden-gate-mcp"],
] as const;

export function JournalEntry({ label, detail, art, onClick, href, current }: {
  label: string; detail?: string; art: string; onClick: () => void; href?: string; current?: boolean;
}) {
  const content = <>
    <img src={"/art/" + art + ".webp"} alt="" width={42} height={42} draggable={false} />
    <span><strong>{label}</strong>{detail && <small>{detail}</small>}</span>
  </>;
  return href
    ? <Link href={href} className="journal-entry" onClick={onClick} aria-current={current ? "page" : undefined}>{content}</Link>
    : <button type="button" className="journal-entry" onClick={onClick}>{content}</button>;
}

/** Mount on demand. A native dialog keeps keyboard focus inside the book until it closes. */
export function WayfarerJournal({ shell, onClose, children, title, settings, places, initial, pending = 0 }: {
  shell: GardenShellValue; onClose: () => void; children?: ReactNode; title?: string;
  places?: ReactNode; settings?: ReactNode; initial?: "Island" | "Play" | "Garden" | "Settings"; pending?: number;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const [page, setPage] = useState(initial ?? (children ? "Play" : "Garden"));
  const { account, wallet, quietMode, soundEnabled, toggleQuietMode, toggleSound, signOut, openGardener } = shell;
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return <dialog className="bound-journal" ref={dialog} aria-label="Wayfarer’s journal"
    onClick={event => { if (event.target === event.currentTarget) onClose(); }}
    onCancel={event => { event.preventDefault(); onClose(); }}>
    <section>
      <header>
        <img src="/art/asterweave/crest.webp" width="49" height="49" alt="" />
        <div><small>{title || "Asterweave"}</small><h2>Wayfarer’s journal</h2></div>
        <button type="button" className="journal-close" aria-label="Close journal" onClick={onClose}><GardenGlyph name="close" /></button>
      </header>
      <nav aria-label="Journal pages">
        {(["Play", "Island", "Garden", "Settings"] as const).map(tab => (tab !== "Play" || children) && (tab !== "Island" || places) &&
          <button type="button" key={tab} aria-current={page === tab ? "page" : undefined} onClick={() => {
            setPage(tab);
            body.current?.scrollTo(0, 0);
          }}>{tab}</button>)}
      </nav>
      <div ref={body} className="bound-journal__body">
        {page === "Play" && children}
        {page === "Island" && places}
        {page === "Garden" && <>
          <div className="journal-entries">
            {rooms.map(([href, label, info, art]) => <JournalEntry key={href} href={href}
              current={pathname === href} onClick={onClose} label={label} art={art}
              detail={href === "/gate" && pending ? pending + " awaiting approval" : info} />)}
          </div>
          {wallet && <p className="journal-wallet"><GardenGlyph name="sun" tone="sun" /> {wallet.sunbeams} Sunbeams
            <GardenGlyph name="droplet" tone="dew" /> {wallet.dewdrops} Dewdrops</p>}
        </>}
        {page === "Settings" && <>
          <div className="journal-options">
            <button type="button" aria-pressed={quietMode} onClick={toggleQuietMode}><GardenGlyph name="moon" />
              <span>Quiet mode<small>Reduce motion and mute music and chimes</small></span>
              <b>{quietMode ? "On" : "Off"}</b></button>
            <button type="button" aria-pressed={soundEnabled} onClick={toggleSound}><GardenGlyph name={soundEnabled ? "sound-on" : "sound-off"} />
              <span>Sound<small>{quietMode ? "Muted while quiet mode is on" : "Chimes and optional music"}</small></span>
              <b>{soundEnabled ? "On" : "Off"}</b></button>
          </div>
          {settings}
          <div className="journal-options">
            {account ? <div><GardenGlyph name="shield" /><span>{account.displayName}<small>{account.islandName}</small></span>
              {signOut && <button type="button" onClick={() => { onClose(); void signOut(); }}>Sign out</button>}</div>
              : <Link href="/login" onClick={onClose}>Sign in or create an account</Link>}
          </div>
        </>}
      </div>
      <footer>
        <button type="button" onClick={() => { onClose(); openGardener(); }}>
          <img alt="" width={36} height={36} src="/art/ai-gardener-sproutling.webp" /> Ask the Gardener
        </button>
        <button type="button" onClick={onClose}>{children ? "Back to world" : "Close"}</button>
      </footer>
    </section>
  </dialog>;
}
