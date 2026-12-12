"use client";

/**
 * AI Gardener drawer — a chat that only ever acts through MCP tools.
 * Each turn goes to POST /api/gardener; every tool call comes back as an
 * expandable mcp:// trace, and any change to the garden fires the refresh
 * event so the room behind the drawer updates live.
 */
import { gardenFetch } from "@/components/shell/garden-session";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { GARDEN_COMPANIONS, type GardenCompanionPreset } from "@/contracts/companions";
import type { GardenerToolTrace, GardenerTurnResponse } from "@/contracts/garden-economy";
import type { SpokenPrompt } from "@/contracts/spoken-study";
import { StoryAtmosphere } from "../world/starfall/StoryAtmosphere";
import { guidePlaces } from "../world/starfall/guide-places";
import { resolveAtmosphereSpec } from "../world/starfall/story-atmosphere-catalog";
import { CompanionStage } from "../world/CompanionStage";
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

type ChatLine = { role: "you"; text: string } | { role: "error"; text: string; retry?: string } | { role: "gardener"; speaker: CompanionId; text: string; task?: SpokenPrompt; desk?: GardenerTurnResponse["desk"]; traces: GardenerToolTrace[] };
type ChatEntry = ChatLine & { id: number };

const introductions = {
  sproutling: "Tell me what’s on your mind. I can keep your exact words or help you find a thought you saved.",
  bramble: "Which idea would you like to test? Let’s see where it might stumble and what you could try first.",
  pip: "Give me a topic and we’ll look for a connection between two ideas in your garden.",
  barnaby: "Some ideas are worth digging up twice. Shall we see what’s ready for another look?",
};

type Prompt = { id?: string; label: string; send?: string; prefill?: string; lens?: CompanionId };

/* Ideas first: plant, find, connect, test, revisit. Study and the optional vitality log stay one tap away under More. */
const QUICK_PROMPTS: Prompt[] = [
  { id: "plant", label: "Plant a thought", prefill: "Plant this thought: ", lens: "sproutling" },
  { id: "find", label: "Find a saved thought", prefill: "What did I think about " },
  { id: "connect", label: "Connect two ideas", prefill: "Connect ", lens: "pip" },
  { id: "risks", label: "Check an idea for risks", send: "Run a pre-mortem on my newest idea.", lens: "bramble" },
  { id: "revisit", label: "Revisit an idea", send: "What should I revisit today?" },
  { id: "voice", label: "Practise by voice", send: "Practise by voice" },
  { id: "study", label: "My study plan", send: "My study plan" },
  { id: "undo", label: "Undo last change", send: "Undo the last change." },
  { id: "meal", label: "Log a meal (optional)", prefill: "Log my lunch of " },
];
const LEAD_PROMPT: Record<CompanionId, string> = { sproutling: "plant", bramble: "risks", pip: "connect", barnaby: "revisit" };

const READ_TOOLS = new Set(["search_and_recall", "inspect_idea", "get_spoken_lesson", "get_study_plan"]);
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
        <summary className="trace-pill" data-ok={trace.ok ? "true" : "false"}>
          <GardenGlyph name={trace.ok ? "check" : "shield"} size={14} />
          mcp://{trace.toolName}
        </summary>
        <div className="trace__body">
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

function Traces({ traces }: { traces: GardenerToolTrace[] }) {
  if (!traces.length) return null;
  const list = <ul className="gardener__traces" aria-label="MCP tool calls">
    {traces.map((trace, i) => <TracePill key={i} trace={trace} />)}
  </ul>;
  const study = traces.some(t => ["get_spoken_lesson", "practice_by_voice"].includes(t.toolName));
  return <details className="gardener__record">
    <summary>{traces.some(t => !t.ok) ? "Check what happened" : study ? "Practice details" : "What I did"} · {traces.length} {traces.length === 1 ? "call" : "calls"}</summary>
    {list}
  </details>;
}

function PracticeReply({ text, task, answer }: { text: string; task?: SpokenPrompt; answer: (message: string) => void }) {
  const lead = task?.card && text.endsWith(task.prompt) ? text.slice(0, -task.prompt.length).trim() : text;
  return <>
    {lead && <p className="gardener__msg gardener__msg--gardener">{richText(lead)}</p>}
    {task?.card && <fieldset className="gardener__question">
      <legend>{task.card.question}</legend>
      {task.card.options.map((option, i) => (
        <button type="button" key={i} onClick={() => answer(i === 0 ? "My answer is one" : "My answer is two")}>
          <b>{i + 1}</b> {option}
        </button>
      ))}
    </fieldset>}
  </>;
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
  const [switching, setSwitching] = useState(false);
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const entryId = useRef(0);
  const practiceTask = useRef<string | undefined>(undefined);
  const logRef = useRef<HTMLOListElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const companion = GARDEN_COMPANIONS.find((c) => c.id === companionId) ?? GARDEN_COMPANIONS[0];
  const displayName = quietMode ? companion.quietName : companion.name;
  const push = (line: ChatLine) => setEntries((list) => [...list, { ...line, id: (entryId.current += 1) }]);

  useEffect(() => {
    // Keep the newest question in view, including the choices on small screens.
    logRef.current?.lastElementChild?.scrollIntoView({ block: "start" });
  }, [entries.length, pending]);

  const send = async (text: string, lens: CompanionId = companionId, focusedIdeaId: string | null = focus?.id ?? null) => {
    const message = text.trim();
    if (!message || busy.current) return;
    busy.current = true;
    push({ role: "you", text: message });
    setDraft("");
    setPending(true);
    try {
      const res = await gardenFetch("/api/gardener", {
        method: "POST",
        headers: { "content-type": "application/json", "x-idea-branch-ui": "1" },
        body: JSON.stringify({ companionId: lens, message, focusedIdeaId, practiceTaskId: practiceTask.current }),
      });
      const data = (await res.json().catch(() => null)) as (Partial<GardenerTurnResponse> & { turn?: GardenerTurnResponse; message?: string }) | null;
      if (!res.ok || !data) throw new Error(data?.message ?? `The gardeners could not be reached (${res.status}).`);
      const turn = (data.turn ?? data) as GardenerTurnResponse;
      const traces = turn.mcpTraces ?? [];
      // A delayed answer must refer to the question this drawer actually showed.
      let task: SpokenPrompt | undefined;
      for (const trace of traces) {
        if (!trace.ok || !["practice_by_voice", "get_spoken_lesson"].includes(trace.toolName)) continue;
        if (trace.toolName === "get_spoken_lesson" && trace.arguments?.search) continue;
        const raw = trace.rawResult as { data?: { task?: SpokenPrompt }; task?: SpokenPrompt } | null;
        task = (raw?.data ?? raw)?.task ?? undefined;
        practiceTask.current = task?.id;
      }
      const changed = traces.some(changedGarden);
      const menu = turn.suggestedFollowUps?.length > 1 && turn.suggestedFollowUps.every(value => value.startsWith("Practise Atlas "));
      const reply = menu ? "Which lesson would you like to practise?" : turn.reply ?? "";
      push({ role: "gardener", speaker: lens, text: reply, task, desk: turn.desk, traces });
      setFollowUps(turn.suggestedFollowUps ?? []);
      onTurn?.(turn, changed);
      if (changed) emitGardenRefresh({ affectedIdeaIds: turn.affectedIdeaIds ?? [], source: "gardener" });
    } catch (err) {
      // An answer tied to a displayed task has a stable server receipt. Other
      // Gardener requests can change the garden and must never be resent blindly.
      if (err instanceof TypeError && practiceTask.current && /^(?:my answer is [a-z -]+|(?:my answer is )?\d{1,3}|one|two)$/i.test(message)) {
        push({ role: "error", text: "No reply arrived. You can safely send the same answer again.", retry: message });
        setFollowUps(["Repeat the question"]);
      } else push({ role: "error", text: err instanceof Error ? err.message : "Something rustled, but nothing answered." });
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
    setSwitching(false);
    if (!request) return;
    if (request.companionId) setCompanionId(request.companionId);
    const nextFocus = request.focusedIdeaId === undefined ? undefined : request.focusedIdeaId ? { id: request.focusedIdeaId, title: request.focusedIdeaTitle } : null;
    if (nextFocus !== undefined) setFocus(nextFocus);
    if (request.prompt === undefined) return;
    if (request.autoSend) void sendRef.current(request.prompt, request.companionId, nextFocus === undefined ? undefined : (nextFocus?.id ?? null));
    else setDraft(request.prompt);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the nonce alone
  }, [request?.nonce]);

  const scene = guidePlaces[companionId];
  const latest = entries.at(-1);
  const mood = pending ? "think" : draft.trim() ? "attentive" : latest?.role === "error" ? "care" : "listen";
  const lead = LEAD_PROMPT[companionId];
  const second = lead === "connect" ? "find" : "connect";
  const quick = QUICK_PROMPTS.map((prompt) => prompt.id === "risks" && focus
    ? { ...prompt, label: "Check this idea for risks", send: "Run a pre-mortem on this idea." } : prompt);
  const prompts: Prompt[] = followUps.length > 0 ? followUps.slice(0, 4).map((send) => ({
    label: send.replace(/^Practise Atlas /, ""), send,
  })) : [lead, second].map((id) => quick.find((prompt) => prompt.id === id)!).concat(quick.filter((prompt) => prompt.id !== lead && prompt.id !== second));
  const pickPrompt = (prompt: Prompt) => {
    if (prompt.lens) setCompanionId(prompt.lens);
    if (prompt.prefill) {
      setDraft(prompt.prefill);
      inputRef.current?.focus();
    } else if (prompt.send) {
      void send(prompt.send, prompt.lens ?? companionId);
    }
  };

  const option = (prompt: Prompt) => (
    <button key={prompt.label} type="button" className="gardener__prompt" onClick={() => pickPrompt(prompt)}>
      {prompt.label}<span aria-hidden="true">→</span>
    </button>
  );

  return (
    <JournalDrawer
      open={open}
      onClose={onClose}
      className={"guide-chat guide-chat--" + companionId}
      title={displayName}
      eyebrow={<button type="button" className="guide-chat__switch" aria-expanded={switching} onClick={() => setSwitching(value => !value)}>
        {switching ? "Hide guides" : "Change guide"} <span aria-hidden="true">{switching ? "▴" : "▾"}</span>
      </button>}
      lead={open && <>
        <div className="guide-chat__place" style={{ backgroundImage: "url(/art/starfall/" + scene + ".webp)" }} aria-hidden="true" />
        <StoryAtmosphere scene={scene} quiet={quietMode} calm={!!latest && latest.role === "gardener" && !!latest.task} />
        <CompanionStage pet={companionId} still={quietMode} mood={mood} beat={entries.length}
          palette={resolveAtmosphereSpec(scene)?.palette} plinth>
          <CompanionFace companion={companion} size={84} />
        </CompanionStage>
      </>}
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
              placeholder={"Ask " + (quietMode ? "your guide" : displayName.split(" ")[0]) + "…"}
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
            <Link href="/gate" onClick={onClose}>Review changes at Garden Gate</Link>
            {settings}
          </div>
        </>
      }
    >
      <div className="gardener">
        {switching && <div className="gardener__lenses" role="group" aria-label="Choose a gardener">
          {GARDEN_COMPANIONS.map((c) => (
            <button key={c.id} type="button" className="gardener__lens" aria-pressed={c.id === companionId} onClick={() => { setCompanionId(c.id); setSwitching(false); }}>
              <CompanionFace companion={c} size={44} />
              {quietMode ? c.quietName : c.name.split(" ")[0]}
            </button>
          ))}
        </div>}

        {focus ? (
          <p className="gardener__focus">
            <GardenGlyph name="meadow" size={18} />
            <span className="gardener__focus-name">{focus.title || "Selected idea"}</span>
            <StoryButton variant="ghost" size="sm" onClick={() => setFocus(null)}>
              Clear focus
            </StoryButton>
          </p>
        ) : null}

        {entries.length === 0 ? (
          <p className="gardener__bubble">
            {focus ? "Let’s take a closer look at this idea. What would you like to explore?" : introductions[companionId]}
          </p>
        ) : (
          <ol className="gardener__log" ref={logRef} aria-live="polite">
            {entries.map((entry) => (
              <li key={entry.id} className="gardener__turn">
                {entry.role === "you" ? <p className="gardener__msg gardener__msg--you">{entry.text}</p> : null}
                {entry.role === "error" && <>
                  <p className="gardener__msg gardener__msg--error" role="alert">{entry.text}</p>
                  {entry.retry && entry === entries.at(-1) && <button type="button" disabled={pending}
                    className="gardener__prompt" onClick={() => void send(entry.retry!)}>Resend answer</button>}
                </>}
                {entry.role === "gardener" ? (
                  <>
                    <span className="guide-chat__speaker">{GARDEN_COMPANIONS.find(c => c.id === entry.speaker)?.[quietMode ? "quietName" : "name"]}</span>
                    <PracticeReply text={entry.text} task={!pending && entry === entries.at(-1) ? entry.task : undefined}
                      answer={message => void send(message)} />
                    {entry.desk && (
                      <a className="gardener__desk" onClick={onClose}
                        href={"/world#starfall/desk/" + encodeURIComponent(entry.desk.topic.slice(6))}>
                        <img width={46} height={46} src="/art/starfall/archive/press.webp" alt="" />
                        <span><b>Open this study desk</b>{entry.desk.title}</span>
                      </a>
                    )}
                    <Traces traces={entry.traces} />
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
                <p className="gardener__msg gardener__msg--gardener">{displayName} is checking your Sanctuary…</p>
              </li>
            ) : null}
          </ol>
        )}

        {!pending && <div className="gardener__prompts">
          {prompts.slice(0, followUps.length ? 4 : 2).map(option)}
          {!followUps.length && <details>
            <summary>More things to try</summary>
            {prompts.slice(2).map(option)}
          </details>}
        </div>}
      </div>
    </JournalDrawer>
  );
}
