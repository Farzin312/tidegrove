"use client";

/**
 * Reflection Nook — an optional, quiet pause under the Seed Pouch. One gentle question about the ideas
 * you are tending; whatever you write is planted under the private greenhouse cloche (kept from AI clients,
 * embeddings and daily resurfacing). Nothing happens until you choose to keep it: no AI, no prompts to
 * return, no streaks, no scores.
 */
import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { IdeaSummaryView } from "@/contracts/types";
import { StoryButton } from "@/components/ui/GardenPrimitives";
import { REFLECTION_QUESTIONS, reflectionPayload } from "./reflection";
import { createSeedReceipt } from "./seed-receipt";
import type { GardenApi } from "./SeedPouchBar";

export interface ReflectionNookProps {
  api: GardenApi;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** A reflection was kept privately. */
  onKept: (ideas: IdeaSummaryView[]) => void;
}

export function ReflectionNook({ api, open, onOpenChange, onKept }: ReflectionNookProps) {
  const [turn, setTurn] = useState(0);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [receipt] = useState(createSeedReceipt);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const panelId = useId();
  const question = REFLECTION_QUESTIONS[turn % REFLECTION_QUESTIONS.length];

  useEffect(() => {
    if (open) fieldRef.current?.focus();
  }, [open]);

  const keep = async (event: FormEvent) => {
    event.preventDefault();
    const words = text.trim();
    if (!words) return fieldRef.current?.focus();
    if (busy) return;
    const payload = receipt.prepare(reflectionPayload(words, question));
    setBusy(true);
    setNote(null);
    try {
      const result = await api<{ ideas: IdeaSummaryView[] }>("/api/ideas", "POST", payload);
      if (!result?.ideas?.length) throw new Error("Keeping it is unconfirmed. Your words are still here; try again.");
      receipt.confirm(payload.idempotencyKey);
      setText("");
      setTurn((n) => n + 1);
      onOpenChange(false);
      onKept(result.ideas);
    } catch (err) {
      const offline = (err as { status?: number } | null)?.status === 0;
      setNote(offline ? "The garden is out of reach. Your words are still here, only on this screen." : err instanceof Error ? err.message : "That could not be kept. Your words are still here.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="reflection" aria-label="Reflection nook">
      {open ? null : (
        <button type="button" className="reflection__invite" aria-expanded={false} aria-controls={panelId} onClick={() => onOpenChange(true)}>
          <span className="reflection__invite-label">Pause to reflect</span>
          <span className="reflection__invite-whisper">Optional · private</span>
        </button>
      )}
      <form id={panelId} className="reflection__panel" hidden={!open} onSubmit={keep}>
        <div className="reflection__head">
          <label className="reflection__question" htmlFor={`${panelId}-words`}>{question}</label>
          <StoryButton variant="ghost" size="sm" disabled={busy} onClick={() => setTurn((n) => n + 1)}>Another question</StoryButton>
        </div>
        <textarea
          id={`${panelId}-words`} ref={fieldRef} readOnly={busy} className="soft-field reflection__field" rows={3} dir="auto" maxLength={12000} autoComplete="off"
          value={text} placeholder="A few words are plenty. Skip anything you'd rather not answer." onChange={(event) => setText(event.target.value)}
        />
        <p className="reflection__privacy">Kept under your private greenhouse cloche: hidden from AI clients and daily resurfacing. Open, change or let it rest from its journal.</p>
        {note ? <p className="reflection__note" role="status">{note}</p> : null}
        <div className="reflection__actions">
          <StoryButton variant="ghost" size="sm" disabled={busy} onClick={() => onOpenChange(false)}>Not now</StoryButton>
          <StoryButton type="submit" size="sm" disabled={busy || !text.trim()}>Keep privately</StoryButton>
        </div>
      </form>
    </section>
  );
}
