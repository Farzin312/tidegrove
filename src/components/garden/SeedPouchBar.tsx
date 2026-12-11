"use client";

/**
 * Seed Pouch — the meadow's capture bar. Calm at rest (one growing field, Voice, Plant Seed); Options discloses a
 * species hint, multi-thought split and the private cloche. Offline captures are tucked away and planted on reconnect.
 */
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { CSSProperties, FormEvent, RefObject } from "react";
import { SEED_SPECIES } from "@/contracts/garden-economy";
import type { IdeaSummaryView, SourceFidelity } from "@/contracts/types";
import { GREENHOUSE_ART } from "@/components/art/garden-art-data";
import { StoryButton } from "@/components/ui/GardenPrimitives";
import { useGardenShell } from "@/components/shell/GardenShell";

/** The meadow's JSON transport, owned by MeadowWorkspace. Failures carry `status`; 0 means the network was out of reach. */
export type GardenApi = <T>(path: string, method?: "GET" | "POST" | "PATCH", body?: unknown) => Promise<T>;
const failureStatus = (err: unknown) => (err as { status?: number } | null)?.status ?? -1;

/* ───────────── Capture payloads + the offline pouch ───────────── */
/** Species the soil infers from a theme tag. Spark is the default, Crystal is the cloche, Grafts are earned. */
const HINT_SPECIES = ["venture_sunflower", "story_moonpetal", "philosophy_sage"] as const;
type HintSpecies = (typeof HINT_SPECIES)[number];
const SPECIES_TAG: Record<HintSpecies, string> = { venture_sunflower: "venture", story_moonpetal: "story", philosophy_sage: "philosophy" };

interface CapturePayload {
  rawText?: string;
  items?: Array<{ verbatimText: string; tags: string[] }>;
  autoSplit: boolean;
  fidelity: SourceFidelity;
  idempotencyKey: string;
  privacy?: { clientReadable: false; embeddable: false; resurfaceable: false };
}
type CaptureResult = { ideas: IdeaSummaryView[] };
const QUEUE_KEY = "idea-branch:offline-seeds";
const readQueue = (): CapturePayload[] => {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(QUEUE_KEY) ?? "[]");
    return Array.isArray(stored) ? (stored as CapturePayload[]) : [];
  } catch {
    return [];
  }
};
const writeQueue = (queue: CapturePayload[]) => {
  try {
    window.localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
    return true;
  } catch {
    return false;
  }
};
const newKey = () => (typeof crypto.randomUUID === "function" ? crypto.randomUUID() : `seed-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);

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
  const [tucked, setTucked] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const recognizer = useRef<SpeechRecognizer | null>(null);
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

  /** Plant everything tucked away offline; anything still unreachable stays tucked. */
  const flush = useCallback(async () => {
    if (flushing.current || !navigator.onLine) return;
    flushing.current = true;
    const planted: IdeaSummaryView[] = [];
    let queue = readQueue();
    while (queue.length > 0) {
      const next = queue[0];
      try {
        planted.push(...(await api<CaptureResult>("/api/ideas", "POST", next)).ideas);
      } catch (err) {
        if (failureStatus(err) < 400 || failureStatus(err) >= 500) break;
        /* The garden refused it for good: hand the words back instead of losing them. */
        setText((current) => current || next.rawText || next.items?.[0]?.verbatimText || "");
        setNote(`A tucked thought could not be planted: ${err instanceof Error ? err.message : "the garden refused it"}`);
      }
      queue = queue.slice(1);
      writeQueue(queue);
    }
    setTucked(queue.length);
    flushing.current = false;
    if (planted.length === 0) return;
    playGardenChime("plant");
    onPlanted(planted, true);
  }, [api, onPlanted, playGardenChime]);
  useEffect(() => {
    const onOnline = () => void flush();
    setTucked(readQueue().length);
    onOnline();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [flush]);

  const plant = async (event: FormEvent) => {
    event.preventDefault();
    const thought = text.trim();
    if (!thought) return inputRef.current?.focus();
    if (busy) return;
    recognizer.current?.stop();
    const tag = species && !split ? SPECIES_TAG[species] : null;
    const payload: CapturePayload = {
      ...(tag ? { items: [{ verbatimText: thought, tags: [tag] }] } : { rawText: thought }),
      autoSplit: split,
      fidelity: dictated ? "app_transcript" : "typed",
      idempotencyKey: newKey(),
      ...(cloche ? { privacy: { clientReadable: false, embeddable: false, resurfaceable: false } } : {}),
    };
    const clear = () => {
      setText("");
      setDictated(false);
    };
    playGardenChime("plant");
    setBusy(true);
    setNote(null);
    try {
      if (!navigator.onLine) throw Object.assign(new Error("Offline"), { status: 0 });
      const { ideas } = await api<CaptureResult>("/api/ideas", "POST", payload);
      clear();
      onPlanted(ideas, false);
    } catch (err) {
      const queue = [...readQueue(), payload];
      if (failureStatus(err) !== 0) setNote(err instanceof Error ? err.message : "That seed would not take. Try again.");
      else if (!writeQueue(queue)) setNote("The garden is out of reach and this browser cannot tuck thoughts away. Yours is still in the box.");
      else clear();
      setTucked(readQueue().length);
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
          ref={inputRef} aria-label="A fleeting thought to plant" className="seed-pouch__input" rows={1} dir="auto" value={text} maxLength={12000} autoComplete="off" enterKeyHint={split ? "enter" : "done"}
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
          <StoryButton variant="ghost" size="sm" className="seed-pouch__voice" icon={<MicGlyph />} aria-pressed={listening} onClick={toggleVoice}>Voice</StoryButton>
          <StoryButton variant="ghost" size="sm" aria-expanded={optionsOpen} aria-controls={panelId} onClick={() => setOptionsOpen((open) => !open)}>Options</StoryButton>
          <StoryButton type="submit" disabled={busy}>Plant Seed</StoryButton>
        </div>
      </form>
      <div id={panelId} className="seed-pouch__options" hidden={!optionsOpen}>
        <fieldset className="seed-pouch__group" disabled={split}>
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
        <button type="button" role="switch" className="pouch-switch" aria-checked={split} onClick={() => setSplit((on) => !on)}>
          <span className="pouch-switch__track" aria-hidden="true" />
          <span>Split multi-thought<small>Blank lines, bullets or numbers start a new seed</small></span>
        </button>
        <button type="button" role="switch" className="pouch-switch" data-kind="cloche" aria-checked={cloche} onClick={() => setCloche((on) => !on)}>
          <span className="pouch-switch__track" aria-hidden="true" />
          <span>Private Greenhouse Cloche<small>Kept from AI clients and daily resurfacing</small></span>
          <img src={GREENHOUSE_ART.src} width={GREENHOUSE_ART.w} height={GREENHOUSE_ART.h} alt="" loading="lazy" draggable={false} />
        </button>
      </div>
      <div className="seed-pouch__status" aria-live="polite">
        {listening ? <span className="seed-pouch__chip" data-tone="listening">Listening… tap Voice again when you are done</span> : null}
        {tucked > 0 ? <span className="seed-pouch__chip">Tucked offline · will plant on reconnect{tucked > 1 ? ` (${tucked})` : ""}</span> : null}
        {note ? <span className="seed-pouch__chip" data-tone="note">{note}</span> : null}
      </div>
    </section>
  );
}
