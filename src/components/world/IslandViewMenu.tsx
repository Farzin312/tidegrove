import { useEffect, useState } from "react";
import { order, savedView, viewKey, views, type ViewRequest, type LensCommand } from "./island-camera";
import type { WayfarerEmote } from "@/contracts/avatar";

export function useIslandView() {
  const [view, set] = useState<ViewRequest>({ mode: "follow", command: "follow", nonce: 0 });
  useEffect(() => {
    const mode = savedView();
    if (mode !== "follow") set({ mode, command: mode, nonce: 1 });
  }, []);
  const change = (command: LensCommand) => {
    if (command === "reset" || command === "nearer" || command === "farther") {
      set(prev => ({ ...prev, command, nonce: prev.nonce + 1 }));
    } else {
      try { localStorage.setItem(viewKey, command); } catch { /* Session only. */ }
      set(prev => ({ mode: command, command, nonce: prev.nonce + 1 }));
    }
  };
  return { view, change };
}

export interface ViewControls {
  lens: ReturnType<typeof useIslandView>;
  emote: (kind: WayfarerEmote) => void;
}

export function IslandViewMenu({ lens, emote, close, vista }: ViewControls & { close: () => void; vista: () => void }) {
  const { mode } = lens.view;
  return <section className="island-lens" aria-label="Camera and gestures">
    <div className="island-lens-row" role="group" aria-label="Camera view">
      {order.map(id => <button key={id} type="button" aria-pressed={mode === id}
        onClick={() => lens.change(id)}>{views[id].name}</button>)}
    </div>
    <p aria-live="polite">{views[mode].hint}</p>
    <div className="island-lens-row">
      <button type="button" onClick={() => lens.change("nearer")}>Closer</button>
      <button type="button" onClick={() => lens.change("farther")}>Farther</button>
      <button type="button" onClick={() => lens.change("reset")}>Recenter</button>
    </div>
    <button type="button" onClick={vista}>View the whole tree</button>
    <div className="island-lens-row" role="group" aria-label="Gestures">
      {([["wave", "Wave"], ["reflect", "Sit"], ["lantern", "Lift item"], ["celebrate", "Cheer"]] as const).map(([id, name]) =>
        <button key={id} type="button" onClick={() => { close(); emote(id); }}>{name}</button>)}
    </div>
  </section>;
}
