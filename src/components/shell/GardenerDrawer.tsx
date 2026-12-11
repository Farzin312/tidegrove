"use client";

/**
 * AI Gardener drawer — a chat that only ever acts through MCP tools.
 * Each turn goes to POST /api/gardener; every tool call comes back as an
 * expandable mcp:// trace, and any change to the garden fires the refresh
 * event so the room behind the drawer updates live.
 */
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { GARDEN_COMPANIONS, type GardenCompanionPreset } from "@/contracts/companions";
import type { GardenerToolTrace, GardenerTurnResponse } from "@/contracts/garden-economy";
import { GardenGlyph } from "@/components/art/GardenGlyphs";
import { CompanionAvatar } from "@/components/art/GardenSprites";
import { JournalDrawer, StoryButton } from "@/components/ui/GardenPrimitives";
import { emitGardenRefresh } from "./garden-signals";

export type CompanionId = GardenCompanionPreset["id"];

/** How a room asks the drawer to open: prefilled, focused on one seed, or sent straight away. */
export interface GardenerRequest {
  prompt?: string;
  companionId?: CompanionId;
  /** The seed the gardener should act on; `null` clears an earlier focus. */
  focusedIdeaId?: string | null;
  focusedIdeaTitle?: string;
  /** Send `prompt` immediately instead of leaving it in the composer. */
  autoSend?: boolean;
}

type ChatLine = { role: "you" | "error"; text: string } | { role: "gardener"; text: string; traces: GardenerToolTrace[] };
type ChatEntry = ChatLine & { id: number };

type Prompt = { label: string; send?: string; prefill?: string; lens?: CompanionId };

const QUICK_PROMPTS: Prompt[] = [
  { label: "Plant a thought", prefill: "Plant this thought: ", lens: "sproutling" },
  { label: "What did I think about curiosity?", send: "What did I think about curiosity?" },
  { label: "Run a pre-mortem", send: "Run a pre-mortem on my newest idea.", lens: "bramble" },
  { label: "Try deleting a seed (Gate check)", send: "Delete my newest seed." },
  { label: "Undo last change", send: "Undo the last change." },
];

const READ_TOOLS = new Set(["search_and_recall", "inspect_idea"]);
const READ_ACTIONS = new Set(["get_queue", "get_goals", "compare_ideas"]);
const changedGarden = (trace: GardenerToolTrace) => trace.ok && !READ_TOOLS.has(trace.toolName) && !READ_ACTIONS.has(String(trace.arguments?.action));

const JSON_LIMIT = 1400;
function prettyJson(value: unknown) {
  let text: string;
  try {
    text = JSON.stringify(value, null, 2) ?? "null";
  } catch {
    text = String(value);
  }
  return text.length > JSON_LIMIT ? `${text.slice(0, JSON_LIMIT)}\n… ${text.length - JSON_LIMIT} more characters` : text;
}

/** Gardener replies use light Markdown; render only **bold** and `code`, as elements. */
function richText(text: string): ReactNode[] {
  return text.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`)/g).map((part, i) => {
    if (part.length > 4 && part.startsWith("**") && part.endsWith("**")) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.length > 2 && part.startsWith("`") && part.endsWith("`")) return <code key={i}>{part.slice(1, -1)}</code>;
    return part;
  });
}

function CompanionFace({ companion, size }: { companion: GardenCompanionPreset; size: number }) {
  return <CompanionAvatar companionId={companion.id} size={size} bob={false} />;
}

function TracePill({ trace }: { trace: GardenerToolTrace }) {
  return (
    <li className="gardener__trace">
      <details className="trace" onToggle={(event) => event.currentTarget.open && event.currentTarget.scrollIntoView({ block: "nearest" })}>
        <summary className="trace-pill provenance-greenhouse" data-ok={trace.ok ? "true" : "false"}>
          <GardenGlyph name={trace.ok ? "check" : "shield"} size={14} />
          mcp://{trace.toolName}
        </summary>
        <div className="trace__body provenance-greenhouse">
          <span className="trace__label">Sent to the tool</span>
          <pre className="trace__json">{prettyJson(trace.arguments)}</pre>
          <span className="trace__label">{trace.ok ? "Came back" : "Refused"}</span>
          <pre className="trace__json">{prettyJson(trace.rawResult)}</pre>
        </div>
      </details>
      <span>{trace.summary}</span>
    </li>
  );
}

export interface GardenerDrawerProps {
  open: boolean;
  onClose: () => void;
  /** The latest `openGardener()` call; a new `nonce` re-applies it. */
  request?: (GardenerRequest & { nonce: number }) | null;
  /** Calmer names and taglines. */
  quietMode?: boolean;
  /** Called after every reply; `changed` is true when an MCP tool wrote to the garden. */
  onTurn?: (turn: GardenerTurnResponse, changed: boolean) => void;
  /** Extra controls for the footer (the shell passes its Quiet + chime toggles). */
  settings?: ReactNode;
}

export function GardenerDrawer({ open, onClose, request, quietMode = false, onTurn, settings }: GardenerDrawerProps) {
  const [companionId, setCompanionId] = useState<CompanionId>("sproutling");
  const [focus, setFocus] = useState<{ id: string; title?: string } | null>(null);
  const [draft, setDraft] = useState("");
  const [entries, setEntries] = useState<ChatEntry[]>([]);
  const [followUps, setFollowUps] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const entryId = useRef(0);
  const endRef = useRef<HTMLLIElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const companion = GARDEN_COMPANIONS.find((c) => c.id === companionId) ?? GARDEN_COMPANIONS[0];
  const displayName = quietMode ? companion.quietName : companion.name;
  const push = (line: ChatLine) => setEntries((list) => [...list, { ...line, id: (entryId.current += 1) }]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [entries.length, pending]);

  const send = async (text: string, lens: CompanionId = companionId, focusedIdeaId: string | null = focus?.id ?? null) => {
    const message = text.trim();
    if (!message || busy.current) return;
    busy.current = true;
    push({ role: "you", text: message });
    setDraft("");
    setPending(true);
    try {
      const res = await fetch("/api/gardener", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ companionId: lens, message, focusedIdeaId }),
      });
      const data = (await res.json().catch(() => null)) as (Partial<GardenerTurnResponse> & { turn?: GardenerTurnResponse; message?: string }) | null;
      if (!res.ok || !data) throw new Error(data?.message ?? `The gardeners could not be reached (${res.status}).`);
      const turn = (data.turn ?? data) as GardenerTurnResponse;
      const traces = turn.mcpTraces ?? [];
      const changed = traces.some(changedGarden);
      push({ role: "gardener", text: turn.reply ?? "", traces });
      setFollowUps(turn.suggestedFollowUps ?? []);
      onTurn?.(turn, changed);
      if (changed) emitGardenRefresh({ affectedIdeaIds: turn.affectedIdeaIds ?? [], source: "gardener" });
    } catch (err) {
      push({ role: "error", text: err instanceof Error ? err.message : "Something rustled, but nothing answered." });
    } finally {
      busy.current = false;
      setPending(false);
    }
  };

  /* Apply each openGardener() call once. `send` is read through a ref so a re-render never replays it. */
  const sendRef = useRef(send);
  useEffect(() => {
    sendRef.current = send;
  });
  useEffect(() => {
    if (!request) return;
    if (request.companionId) setCompanionId(request.companionId);
    const nextFocus = request.focusedIdeaId === undefined ? undefined : request.focusedIdeaId ? { id: request.focusedIdeaId, title: request.focusedIdeaTitle } : null;
    if (nextFocus !== undefined) setFocus(nextFocus);
    if (request.prompt === undefined) return;
    if (request.autoSend) void sendRef.current(request.prompt, request.companionId, nextFocus === undefined ? undefined : (nextFocus?.id ?? null));
    else setDraft(request.prompt);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the nonce alone
  }, [request?.nonce]);

  const prompts: Prompt[] = followUps.length > 0 ? followUps.slice(0, 4).map((label) => ({ label, send: label })) : QUICK_PROMPTS;
  const pickPrompt = (prompt: Prompt) => {
    if (prompt.lens) setCompanionId(prompt.lens);
    if (prompt.prefill) {
      setDraft(prompt.prefill);
      inputRef.current?.focus();
    } else if (prompt.send) {
      void send(prompt.send, prompt.lens ?? companionId);
    }
  };

  return (
    <JournalDrawer
      open={open}
      onClose={onClose}
      title={displayName}
      eyebrow={companion.roleTitle}
      lead={<CompanionFace companion={companion} size={52} />}
      closeLabel="Close the gardener"
      footer={
        <>
          <form
            className="gardener__composer"
            onSubmit={(event) => {
              event.preventDefault();
              void send(draft);
            }}
          >
            <textarea
              aria-label={`Message for ${displayName}`}
              ref={inputRef}
              className="gardener__input"
              rows={1}
              value={draft}
              placeholder="Drop a thought or ask the garden…"
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  void send(draft);
                }
              }}
            />
            <StoryButton type="submit" iconOnly aria-label="Send to the gardener" disabled={pending || !draft.trim()}>
              <GardenGlyph name="send" size={20} />
            </StoryButton>
          </form>
          <div className="gardener__meta">
            <span>Every change is logged and undoable at the Garden Gate.</span>
            {settings}
          </div>
        </>
      }
    >
      <div className="gardener" style={{ "--lens-accent": companion.accentToken } as CSSProperties}>
        <div className="gardener__lenses" role="group" aria-label="Choose a gardener">
          {GARDEN_COMPANIONS.map((c) => (
            <button key={c.id} type="button" className="gardener__lens" aria-pressed={c.id === companionId} onClick={() => setCompanionId(c.id)}>
              <CompanionFace companion={c} size={44} />
              {quietMode ? c.quietName : c.name.split(" ")[0]}
            </button>
          ))}
        </div>

        {focus ? (
          <p className="gardener__focus">
            <GardenGlyph name="meadow" size={18} />
            <span className="gardener__focus-name">Tending {focus.title ? `“${focus.title}”` : "the seed you opened"}</span>
            <StoryButton variant="ghost" size="sm" onClick={() => setFocus(null)}>
              Whole garden
            </StoryButton>
          </p>
        ) : null}

        {entries.length === 0 ? (
          <p className="gardener__bubble provenance-ai">
            <span className="gardener__role">{displayName} says</span>
            {quietMode ? companion.quietTagline : companion.tagline}
          </p>
        ) : (
          <ol className="gardener__log" aria-live="polite">
            {entries.map((entry) => (
              <li key={entry.id} className="gardener__turn">
                {entry.role === "you" ? <p className="gardener__msg gardener__msg--you provenance-human">{entry.text}</p> : null}
                {entry.role === "error" ? <p className="gardener__msg gardener__msg--error">{entry.text}</p> : null}
                {entry.role === "gardener" ? (
                  <>
                    <p className="gardener__msg gardener__msg--gardener provenance-ai">{richText(entry.text)}</p>
                    {entry.traces.length > 0 ? (
                      <ul className="gardener__traces" aria-label="MCP tool calls">
                        {entry.traces.map((trace, i) => (
                          <TracePill key={`${trace.toolName}-${i}`} trace={trace} />
                        ))}
                      </ul>
                    ) : null}
                    {entry.traces.some((t) => t.toolName === "request_sensitive_action") ? (
                      <Link href="/gate" className="gardener__gate-link" onClick={onClose}>
                        <GardenGlyph name="gate" size={18} />
                        Review it at the Garden Gate
                      </Link>
                    ) : null}
                  </>
                ) : null}
              </li>
            ))}
            {pending ? (
              <li className="gardener__turn">
                <p className="gardener__msg gardener__msg--gardener provenance-ai">{displayName} is rummaging through the garden…</p>
              </li>
            ) : null}
            <li ref={endRef} aria-hidden="true" />
          </ol>
        )}

        <div className="gardener__prompts">
          {prompts.map((prompt) => (
            <button key={prompt.label} type="button" className="gardener__prompt" disabled={pending} onClick={() => pickPrompt(prompt)}>
              {prompt.label}
            </button>
          ))}
        </div>
      </div>
    </JournalDrawer>
  );
}
