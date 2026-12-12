"use client";

/**
 * Seed Pouch — the meadow's capture bar. Calm at rest (one growing field, Voice, Plant Seed); Options discloses a
 * species hint, multi-thought split and the private cloche. Offline captures are tucked away and planted on reconnect.
 */
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { CSSProperties, FormEvent, RefObject } from "react";
import { SEED_SPECIES } from "@/contracts/garden-economy";
import type { IdeaSummaryView } from "@/contracts/types";
import { GREENHOUSE_ART } from "@/components/art/garden-art-data";
import { StoryButton } from "@/components/ui/GardenPrimitives";
import { gardenFetch } from "@/components/shell/garden-session";
import { openSeedPouch, type CapturePayload, type SeedPouch } from "./offline-seeds";
import { createSeedReceipt } from "./seed-receipt";
import { useGardenShell } from "@/components/shell/GardenShell";

/** The meadow's JSON transport, owned by MeadowWorkspace. Failures carry `status`; 0 means the network was out of reach. */
export type GardenApi = <T>(path: string, method?: "GET" | "POST" | "PATCH", body?: unknown) => Promise<T>;
const failureStatus = (err: unknown) => (err as { status?: number } | null)?.status ?? -1;

/* ───────────── Capture payloads + the offline pouch ───────────── */
/** Species the soil infers from a theme tag. Spark is the default, Crystal is the cloche, Grafts are earned. */
const HINT_SPECIES = ["venture_sunflower", "story_moonpetal", "philosophy_sage"] as const;
type HintSpecies = (typeof HINT_SPECIES)[number];
const SPECIES_TAG: Record<HintSpecies, string> = { venture_sunflower: "venture", story_moonpetal: "story", philosophy_sage: "philosophy" };

type CaptureResult = { ideas: IdeaSummaryView[] };
type SavedSeed = NonNullable<Awaited<ReturnType<SeedPouch["read"]>>>;

async function unlockPouch() {
  const storage = window.localStorage;
  if (!crypto.subtle) throw new Error("Offline capture needs a secure connection.");
  const response = await gardenFetch("/api/ideas/pouch", {
    method: "POST", cache: "no-store", headers: { "x-idea-branch-ui": "1" },
  });
  if (!response.ok) throw new Error("Could not open the offline pouch.");
  const { key } = await response.json() as { key: string };
  return openSeedPouch(storage, key);
}

async function capture(api: GardenApi, payload: CapturePayload) {
  const result = await api<CaptureResult>("/api/ideas", "POST", payload);
  if (!result?.ideas?.length) throw new Error("Planting is unconfirmed. Try the same seed again.");
  return result.ideas;
}

/* ───────────── Web Speech (not in lib.dom yet) ───────────── */
interface SpeechRecognizer {
  lang: string; continuous: boolean; interimResults: boolean;
  onresult: ((event: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void; stop(): void; abort(): void;
}
type SpeechHost = Partial<Record<"SpeechRecognition" | "webkitSpeechRecognition", new () => SpeechRecognizer>>;
const MIC_BLOCKED = "Microphone access is blocked. Allow it in your browser, or type your thought instead.";
const VOICE_TROUBLE: Record<string, string> = { "not-allowed": MIC_BLOCKED, "service-not-allowed": MIC_BLOCKED, "no-speech": "No words reached the meadow. Tap Voice and try again." };
const MicGlyph = () => (
  <svg className="glyph" width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" />
  </svg>
);

/* ───────────── The bar ───────────── */
export interface SeedPouchBarProps {
  api: GardenApi;
  /** New seeds are in the soil; `fromPouch` marks ones planted from the offline pouch. */
  onPlanted: (ideas: IdeaSummaryView[], fromPouch: boolean) => void;
  inputRef: RefObject<HTMLTextAreaElement | null>;
}

export function SeedPouchBar({ api, onPlanted, inputRef }: SeedPouchBarProps) {
  const { playGardenChime } = useGardenShell();
  const [text, setText] = useState("");
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [species, setSpecies] = useState<HintSpecies | null>(null);
  const [split, setSplit] = useState(false);
  const [cloche, setCloche] = useState(false);
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [dictated, setDictated] = useState(false);
  const [receipt] = useState(createSeedReceipt);
  const [tucked, setTucked] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const recognizer = useRef<SpeechRecognizer | null>(null);
  const pouch = useRef<Promise<SeedPouch> | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncNote, setSyncNote] = useState("");
  const [refused, setRefused] = useState<SavedSeed | null>(null);
  const flushing = useRef(false);
  const panelId = useId();

  useEffect(() => () => recognizer.current?.abort(), []);
  /* One calm row at rest; the field grows with a longer thought. */
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [inputRef, text]);

  const open = useCallback(() => {
    pouch.current ??= unlockPouch().catch(error => { pouch.current = null; throw error; });
    return pouch.current;
  }, []);

  const flush = useCallback(async () => {
    if (flushing.current || !navigator.onLine) return;
    flushing.current = true;
    setSyncing(true);
    setSyncNote("");
    setRefused(null);
    const planted: IdeaSummaryView[] = [];
    try {
      const queue = await open();
      let blocked: SavedSeed | null = null;
      for (const name of queue.entries()) {
        let seed: SavedSeed | null;
        try {
          seed = await queue.read(name);
        } catch {
          setSyncNote("One saved thought could not be opened. Its copy is still on this device.");
          continue;
        }
        if (!seed) continue;
        try {
          planted.push(...await capture(api, seed.payload));
          seed.remove();
        } catch (error) {
          // A rejected draft stays encrypted. Never replace text someone is writing.
          if ([400, 409, 422].includes(failureStatus(error))) {
            blocked ??= seed;
            continue;
          }
          setSyncNote("Still waiting for the garden. Try again once you’re connected.");
          break;
        }
      }
      setTucked(queue.entries().length);
      setRefused(blocked);
    } catch {
      // Storage or the account connection may be unavailable. Online planting still works.
    } finally {
      flushing.current = false;
      setSyncing(false);
    }
    if (planted.length) {
      playGardenChime("plant");
      onPlanted(planted, true);
    }
  }, [api, onPlanted, open, playGardenChime]);

  useEffect(() => {
    const onOnline = () => void flush();
    const onStorage = (event: StorageEvent) => {
      const name = event.key;
      void pouch.current?.then(queue => {
        if (name && !queue.owns(name)) return;
        const count = queue.entries().length;
        setTucked(count);
        if (count === 0) { setSyncNote(""); setRefused(null); }
      }).catch(() => {});
    };
    onOnline();
    window.addEventListener("online", onOnline);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("storage", onStorage);
    };
  }, [flush]);

  const restore = async () => {
    if (!refused || text || busy || listening || syncing) return;
    const { payload } = refused;
    setText(payload.rawText ?? payload.items?.[0].verbatimText ?? "");
    setSplit(payload.autoSplit);
    setSpecies(HINT_SPECIES.find(id => SPECIES_TAG[id] === payload.items?.[0]?.tags[0]) ?? null);
    setCloche(payload.privacy?.clientReadable === false);
    setDictated(payload.fidelity === "app_transcript");
    setOptionsOpen(true);
    inputRef.current?.focus();
    setRefused(null);
    try {
      refused.remove();
      setTucked((await open()).entries().length);
    } catch {
      setNote("The original is still on this device.");
    }
  };

  const plant = async (event: FormEvent) => {
    event.preventDefault();
    const thought = text.trim();
    if (!thought) return inputRef.current?.focus();
    if (busy) return;
    recognizer.current?.stop();
    const tag = species && !split ? SPECIES_TAG[species] : null;
    const payload = receipt.prepare<Omit<CapturePayload, "idempotencyKey">>({
      ...(tag ? { items: [{ verbatimText: thought, tags: [tag] }] } : { rawText: thought }),
      autoSplit: split,
      fidelity: dictated ? "app_transcript" : "typed",
      ...(cloche ? { privacy: { clientReadable: false, embeddable: false, resurfaceable: false } } : {}),
    });
    const clear = () => {
      receipt.confirm(payload.idempotencyKey);
      setText("");
      setDictated(false);
    };
    playGardenChime("plant");
    setBusy(true);
    setNote(null);
    try {
      if (!navigator.onLine) throw Object.assign(new Error("Offline"), { status: 0 });
      const ideas = await capture(api, payload);
      clear();
      onPlanted(ideas, false);
    } catch (err) {
      if (failureStatus(err) !== 0) {
        setNote(err instanceof Error ? err.message : "That seed would not take. Try again.");
        return;
      }
      try {
        const queue = await open();
        await queue.tuck(payload);
        setTucked(queue.entries().length);
        clear();
      } catch {
        setNote("Couldn’t save offline. Your words are still here. Keep this tab open and try again when connected.");
      }
    } finally {
      setBusy(false);
    }
  };

  const toggleVoice = () => {
    if (listening) return recognizer.current?.stop();
    const host = window as unknown as SpeechHost;
    const Ctor = host.SpeechRecognition ?? host.webkitSpeechRecognition;
    if (!Ctor) return setNote("Voice dictation is not available in this browser. Type your thought instead.");
    const rec = new Ctor();
    rec.lang = navigator.language || "en-US";
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (heard) => {
      let words = "";
      for (let i = heard.resultIndex; i < heard.results.length; i += 1) if (heard.results[i].isFinal) words += heard.results[i][0].transcript;
      if (!words.trim()) return;
      setText((current) => `${current ? `${current.trimEnd()}${split ? "\n" : " "}` : ""}${words.trim()}`);
      setDictated(true);
    };
    rec.onerror = ({ error }) => {
      if (error !== "aborted") setNote(VOICE_TROUBLE[error] ?? "Voice dictation stopped unexpectedly. Type your thought instead.");
    };
    rec.onend = () => setListening(false);
    recognizer.current = rec;
    setNote(null);
    try {
      rec.start();
      setListening(true);
    } catch {
      setNote("Voice dictation could not start. Type your thought instead.");
    }
  };

  return (
    <section className="seed-pouch" aria-label="Seed pouch">
      <form className="seed-pouch__bar" onSubmit={plant}>
        <textarea
          ref={inputRef} readOnly={busy} aria-label="A fleeting thought to plant" className="seed-pouch__input" rows={1} dir="auto" value={text} maxLength={12000} autoComplete="off" enterKeyHint={split ? "enter" : "done"}
          placeholder="Drop a fleeting thought into the soil..."
          onKeyDown={(event) => {
            /* Enter plants. With Split on (or Shift held) it starts a new line, because each line becomes a seed. */
            if (event.key !== "Enter" || event.shiftKey || split || event.nativeEvent.isComposing) return;
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }}
          onChange={(event) => {
            setText(event.target.value);
            if (!event.target.value) setDictated(false);
          }}
        />
        <div className="seed-pouch__tools">
          <StoryButton variant="ghost" size="sm" className="seed-pouch__voice" disabled={busy} icon={<MicGlyph />} aria-pressed={listening} onClick={toggleVoice}>Voice</StoryButton>
          <StoryButton variant="ghost" size="sm" aria-expanded={optionsOpen} aria-controls={panelId} onClick={() => setOptionsOpen((open) => !open)}>Options</StoryButton>
          <StoryButton type="submit" disabled={busy}>Plant Seed</StoryButton>
        </div>
      </form>
      <div id={panelId} className="seed-pouch__options" hidden={!optionsOpen}>
        <fieldset className="seed-pouch__group" disabled={busy || split}>
          <legend>Seed species</legend>
          {HINT_SPECIES.map((id) => (
            <button
              key={id} type="button" className="species-chip" aria-pressed={species === id}
              style={{ "--chip-accent": SEED_SPECIES[id].accentToken, "--chip-soft": SEED_SPECIES[id].softToken } as CSSProperties}
              onClick={() => setSpecies((current) => (current === id ? null : id))}
            >
              {SEED_SPECIES[id].label}
            </button>
          ))}
          <p className="seed-pouch__hint">{split ? "Split seeds each find their own species." : species ? SEED_SPECIES[species].mood : "Leave it unset and the soil reads your words."}</p>
        </fieldset>
        <button type="button" role="switch" disabled={busy} className="pouch-switch" aria-checked={split} onClick={() => setSplit((on) => !on)}>
          <span className="pouch-switch__track" aria-hidden="true" />
          <span>Split multi-thought<small>Blank lines, bullets or numbers start a new seed</small></span>
        </button>
        <button type="button" role="switch" disabled={busy} className="pouch-switch" data-kind="cloche" aria-checked={cloche} onClick={() => setCloche((on) => !on)}>
          <span className="pouch-switch__track" aria-hidden="true" />
          <span>Private Greenhouse Cloche<small>Kept from AI clients and daily resurfacing</small></span>
          <img src={GREENHOUSE_ART.src} width={GREENHOUSE_ART.w} height={GREENHOUSE_ART.h} alt="" loading="lazy" draggable={false} />
        </button>
      </div>
      <div className="seed-pouch__status" aria-live="polite">
        {listening ? <span className="seed-pouch__chip" data-tone="listening">Listening… tap Voice again when you are done</span> : null}
        {tucked > 0 && <>
          <span className="seed-pouch__chip">{tucked} {tucked === 1 ? "thought" : "thoughts"} saved on this device · {syncing ? "Planting…" : "Pending sync"}</span>
          <StoryButton variant="ghost" size="sm" disabled={busy || syncing} onClick={() => void flush()}>Retry planting</StoryButton>
        </>}
        {refused && <>
          <span className="seed-pouch__chip" data-tone="note">One thought needs editing. {text ? "Finish your current thought first." : "You can move it back into the box."}</span>
          <StoryButton variant="paper" size="sm" disabled={Boolean(text) || busy || syncing || listening} onClick={() => void restore()}>Move to editor</StoryButton>
        </>}
        {syncNote && <span className="seed-pouch__chip" data-tone="note">{syncNote}</span>}
        {note ? <span className="seed-pouch__chip" data-tone="note">{note}</span> : null}
      </div>
    </section>
  );
}
