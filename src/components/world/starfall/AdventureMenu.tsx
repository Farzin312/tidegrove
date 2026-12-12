"use client";

import { useEffect, useRef, useState } from "react";
import { starLevel, type StarProfile, type Trial } from "@/contracts/starfall";

export const pages = ["Story", "Tree", "Cottage", "Atlas", "Dungeons", "Together", "Duels", "Books", "Gear"] as const;
export type Page = typeof pages[number];
const entries = {
  Story: ["Adventure", "starfall/archive/gold"],
  Tree: ["Remembering Tree", "stage-tree"],
  Cottage: ["Root Cottage", "starfall/archive/basket"],
  Atlas: ["Learning Atlas", "hud-guide"],
  Dungeons: ["Dungeons", "starfall/archive/chest"],
  Together: ["Together", "starfall/together/ferry"],
  Duels: ["Duels", "spell-storm-sight"],
  Books: ["Story studio", "starfall/archive/folio"],
  Gear: ["Gear & badges", "starfall/relics/crown"],
};

export function AdventureMenu({ page, onChange, onClose, busy, profile, saved }: {
  page: Page; onChange: (page: Page) => void; onClose: () => void; busy: boolean; profile?: StarProfile; saved?: Trial | null;
}) {
  const [open, setOpen] = useState(false);
  const bar = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent | FocusEvent) => {
      if (!bar.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); setOpen(false); toggle.current?.focus(); }
    };
    window.addEventListener("keydown", escape, true);
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      window.removeEventListener("keydown", escape, true);
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, [open]);
  return <header className="sf-head" ref={bar}>
    <button ref={toggle} type="button" className="sf-guide-toggle" onClick={() => setOpen(!open)}
      aria-expanded={open} aria-controls={open ? "sf-contents" : undefined} aria-label={"Open adventure menu · " + entries[page][0]}>
      <img width={36} height={36} src="/art/asterweave/crest.webp" alt="" />
      <b>{entries[page][0]}</b><i aria-hidden="true">{open ? "⌃" : "⌄"}</i>
    </button>
    {open && <nav id="sf-contents" className="sf-contents" aria-label="Adventure menu">
      {pages.map(entry => <button key={entry} type="button" aria-current={entry === page ? "page" : undefined} disabled={busy}
        onClick={() => { setOpen(false); toggle.current?.focus(); onChange(entry); }}>
        <img width={36} height={36} src={"/art/" + entries[entry][1] + ".webp"} alt="" />
        {entry === "Story" && saved ? saved.status === "playing" ? "Resume trial" : "View results" : entries[entry][0]}
      </button>)}
      <a href="/story" target="_blank" rel="noopener" onClick={() => setOpen(false)}>
        <img width={36} height={36} src="/art/starfall/archive/press.webp" alt="" />
        Read the story ↗
      </a>
    </nav>}
    {profile && <span className="sf-rank">Level {starLevel(profile.xp)} · {profile.xp} XP</span>}
    <button className="sf-link sf-to-world" onClick={onClose}>Back to world</button>
  </header>;
}
