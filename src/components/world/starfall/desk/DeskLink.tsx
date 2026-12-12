import { useCallback, useEffect, useRef, useState } from "react";
import type { DeskLedger, DeskRecord } from "@/contracts/study-desk";
import { sanctuaryApi } from "../../SanctuaryModals";

export function deskFromHash(hash = window.location.hash) {
  const id = hash.match(/^#starfall\/desk\/([a-zA-Z0-9_-]+)(?:\/experiment)?$/)?.[1];
  return id ? "atlas:" + id : "";
}

export type DeskAccess = {
  open: (topic: string) => void;
  ledger: DeskLedger;
};

export function useDesk(visible: boolean) {
  const [id, setId] = useState(deskFromHash);
  const [lab, setLab] = useState(() => window.location.hash.endsWith("/experiment"));
  const [ledger, setLedger] = useState<DeskLedger>({});
  const restore = useRef<{ id: string; top: number } | null>(null);
  const sync = useCallback((hash: string) => {
    restore.current = null;
    setLab(hash.endsWith("/experiment"));
    setId(deskFromHash(hash));
  }, []);
  useEffect(() => {
    if (!visible || id) return;
    let ticket = 0;
    const update = () => {
      const version = ++ticket;
      void sanctuaryApi<DeskLedger>("/api/starfall/desk").then(data => {
        if (ticket === version) setLedger(data);
      }).catch(() => { /* A missed count must never block a quest. */ });
    };
    update();
    window.addEventListener("focus", update);
    return () => { ticket++; window.removeEventListener("focus", update); };
  }, [visible, id]);
  const access: DeskAccess = {
    ledger,
    open(topic) {
      restore.current = { id: topic, top: document.querySelector(".starfall[open]")?.scrollTop ?? 0 };
      setLab(false);
      setId(topic);
    },
  };
  const close = () => {
    setId("");
    const from = restore.current;
    restore.current = null;
    if (!from) return;
    requestAnimationFrame(() => {
      const dialog = document.querySelector(".starfall[open]");
      const source = dialog?.querySelector<HTMLButtonElement>('[data-study-desk="' + from.id + '"]');
      if (!source || !dialog) return;
      dialog.scrollTop = from.top;
      source.focus({ preventScroll: true });
      source.scrollIntoView({ block: "nearest" });
    });
  };
  const record = (progress: DeskRecord) => setLedger(prev => ({ ...prev, [id]: progress }));
  return { id, lab, setLab, sync, access, close, dismiss: () => { restore.current = null; setId(""); }, record };
}

export function DeskLink({ access, topic, short = false }: { access: DeskAccess; topic: string; short?: boolean }) {
  const entry = access.ledger[topic];
  return <button type="button" className="sf-link desk-link" data-study-desk={topic} onClick={() => access.open(topic)}>
    {entry?.sealed && <img width={26} height={26} alt="Seal earned" src="/art/starfall/archive/gold.webp" />}
    {entry?.experiment?.complete && <span aria-label="Experiment complete">✦</span>}
    {short ? "Desk" : "Open study desk"}{!short && entry?.finished ? " · " + entry.finished + " done" : ""}
  </button>;
}
