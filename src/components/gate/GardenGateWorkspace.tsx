"use client";

import { gardenFetch } from "@/components/shell/garden-session";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { ChangeEvent, FormEvent, ReactNode } from "react";
import type { ClientConnectionRecord, ClientScope, FixturePreset, OperationChangesetRecord, PendingApprovalRecord } from "@/contracts/types";
import { GardenGlyph, IllustratedWorldHero } from "@/components/art/GardenSprites";
import { GARDEN_REFRESH_EVENT, useGardenShell } from "@/components/shell/GardenShell";
import { StoryButton, WoodStakeLabel } from "@/components/ui/GardenPrimitives";
import "./gate.css";

type GateTab = "approvals" | "passes" | "playground" | "backup";
interface GateState { canLoadFixture?: boolean; activeFixture: string; clients: ClientConnectionRecord[]; pendingApprovals: PendingApprovalRecord[]; operations: OperationChangesetRecord[]; }

const ALL_SCOPES: ClientScope[] = ["capture_only", "read", "cultivate", "draft"];
const UNDOABLE = new Set(["update_idea", "adopt_sprout", "stance_changed_mind", "capture_idea", "capture_batch", "create_branch", "link_ideas", "schedule_review"]);
const ACTION_LABELS: Record<PendingApprovalRecord["actionType"], string> = {
  delete_idea: "Permanent Delete Request",
  export_ideas: "Bulk Export Request",
  merge_ideas: "Merge Seeds Request",
};
const SANDBOX_PROFILES: Array<{ id: "claude" | "voice" | "chatgpt"; label: string; kind: ClientConnectionRecord["clientKind"]; scopes: ClientScope[] }> = [
  { id: "claude", label: "Sandbox Partner (full cultivate)", kind: "claude_desktop", scopes: ["capture_only", "read", "cultivate", "draft"] },
  { id: "voice", label: "Sandbox Voice [capture_only]", kind: "voice_shortcut", scopes: ["capture_only"] },
  { id: "chatgpt", label: "Sandbox Reader [capture_only, read]", kind: "chatgpt", scopes: ["capture_only", "read"] },
];

const MCP_PRESETS = [
  { id: "search", label: "search_and_recall (curiosity)", tool: "search_and_recall", args: { query: "curiosity", limit: 5 } },
  { id: "capture", label: "capture_ideas (plant seed via MCP)", tool: "capture_ideas", args: { raw_text: "Glass-backed MCP garden note captured live from the Garden Gate.", fidelity: "assistant_relayed" } },
  { id: "delete_gate", label: "request_sensitive_action [delete]", tool: "request_sensitive_action", args: { action_type: "delete_idea", idea_id: "idea_curiosity", rationale: "Live Gate demo: AI deletion request must pause for human approval" } },
  { id: "scope_denied", label: "search_and_recall [scope-denied on capture_only!]", tool: "search_and_recall", args: { query: "curiosity", limit: 3 }, forceProfile: "voice" as const },
  { id: "canary", label: "search_and_recall [Private Greenhouse canary test!]", tool: "search_and_recall", args: { query: "sabbatical CONFIDENTIAL_CANARY_TOKEN_99481", limit: 10 } },
];

const FIXTURES: Array<{ id: FixturePreset; label: string; desc: string }> = [
  { id: "empty", label: "Empty", desc: "Fresh soil, zero seeds" },
  { id: "first-run", label: "First-Run", desc: "Starter walk & 1–2 seeds" },
  { id: "typical", label: "Typical", desc: "Rich meadow, branches & Gate demo" },
  { id: "dense", label: "Dense (112)", desc: "112 seeds across 8 themes" },
  { id: "hostile", label: "Hostile", desc: "Unbroken strings & injection canary" },
];

const STDIO_SNIPPET = JSON.stringify({ mcpServers: { "asterweave": { command: "npm", args: ["run", "--silent", "mcp:stdio"], env: { TIDEGROVE_MCP_TOKEN: "<paste-visitor-pass-token>" } } } }, null, 2);
const HTTP_SNIPPET = JSON.stringify({ mcpServers: { "asterweave-http": { url: "http://127.0.0.1:3000/api/mcp", headers: { Authorization: "Bearer <paste-visitor-pass-token>", Accept: "application/json, text/event-stream" } } } }, null, 2);
const CODEX_SNIPPET = `codex mcp add asterweave --env TIDEGROVE_MCP_TOKEN=<paste-visitor-pass-token> -- npm run --silent mcp:stdio`;
const WEBHOOK_SNIPPET = `curl -X POST http://127.0.0.1:3000/api/v1/intake \\
  -H "Authorization: Bearer <paste-visitor-pass-token>" \\
  -H "Content-Type: application/json" \\
  -d '{"kind":"vitality","category":"training","title":"45m Strength (Tidemark)","amountLabel":"45 min"}'`;
const fmtDate = (iso: string | null) => (iso ? new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "Never");
function downloadText(filename: string, content: string, mime: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = document.createElement("a"); a.href = url; a.download = filename; a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function parseMcpResponse(raw: string): { parsed: unknown; inner: Record<string, unknown> | null } {
  const lines = raw.split(/\r?\n/).filter((l) => l.startsWith("data:")).map((l) => l.slice(5).trim()).filter(Boolean);
  const candidate = lines.length > 0 ? lines[lines.length - 1] : raw.trim();
  try {
    const rpc = JSON.parse(candidate) as { result?: { content?: Array<{ text?: string }>; isError?: boolean } };
    const text = rpc?.result?.content?.[0]?.text;
    if (typeof text !== "string") return { parsed: rpc, inner: null };
    try { return { parsed: rpc, inner: JSON.parse(text) as Record<string, unknown> }; }
    catch { return { parsed: rpc, inner: { text } }; }
  } catch { return { parsed: raw, inner: null }; }
}

function PanelHead({ id, title, sub, right }: { id?: string; title: string; sub?: ReactNode; right?: ReactNode }) {
  return (
    <div className="gate-panel__head">
      <div><h2 id={id} className="gate-panel__title">{title}</h2>{sub ? <p className="gate-panel__sub">{sub}</p> : null}</div>
      {right}
    </div>
  );
}

export function GardenGateWorkspace() {
  const { wallet, refreshWallet, playGardenChime, showRewardToast } = useGardenShell();
  const [tab, setTab] = useState<GateTab>("approvals");
  const [gate, setGate] = useState<GateState>({ activeFixture: "typical", clients: [], pendingApprovals: [], operations: [] });
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ kind: "ok" | "conflict"; text: string } | null>(null);
  const [newName, setNewName] = useState("");
  const [newKind, setNewKind] = useState<ClientConnectionRecord["clientKind"]>("claude_desktop");
  const [newScopes, setNewScopes] = useState<ClientScope[]>(["capture_only", "read"]);
  const [mintedToken, setMintedToken] = useState<string | null>(null);
  const [sandboxProfileId, setSandboxProfileId] = useState<(typeof SANDBOX_PROFILES)[number]["id"]>("claude");
  const [playgroundToken, setPlaygroundToken] = useState("");
  const [presetId, setPresetId] = useState(MCP_PRESETS[0].id);
  const [mcpResult, setMcpResult] = useState<{ status: number; isError: boolean; taint: string | null; body: string } | null>(null);
  const [restoreText, setRestoreText] = useState("");
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [confirmFixture, setConfirmFixture] = useState<FixturePreset | null>(null);

  const loadGate = useCallback(async () => {
    try { const res = await gardenFetch("/api/gate", { cache: "no-store" }); if (res.ok) setGate((await res.json()) as GateState); }
    catch { setBanner({ kind: "conflict", text: "Could not load Garden Gate state." }); }
  }, []);
  useEffect(() => {
    void loadGate();
    const onRefresh = () => void loadGate();
    window.addEventListener(GARDEN_REFRESH_EVENT, onRefresh);
    return () => window.removeEventListener(GARDEN_REFRESH_EVENT, onRefresh);
  }, [loadGate]);

  const pendingOnly = useMemo(() => gate.pendingApprovals.filter((a) => a.status === "pending"), [gate.pendingApprovals]);
  const resolvedApprovals = useMemo(() => gate.pendingApprovals.filter((a) => a.status !== "pending").slice(0, 6), [gate.pendingApprovals]);
  const activeClients = useMemo(() => gate.clients.filter((c) => !c.revokedAt).length, [gate.clients]);

  const postGate = async (payload: Record<string, unknown>, key: string) => {
    setBanner(null); setBusyKey(key);
    try {
      const res = await gardenFetch("/api/gate", { method: "POST", headers: { "content-type": "application/json", "x-idea-branch-ui": "1" }, body: JSON.stringify(payload) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setBanner({ kind: "conflict", text: `${res.status === 409 ? "409 Conflict — " : ""}${data?.message ?? `Request failed (${res.status}).`}` }); return null; }
      return data;
    } catch { setBanner({ kind: "conflict", text: "Network error reaching /api/gate." }); return null; }
    finally { setBusyKey(null); }
  };

  const emitRefresh = () => window.dispatchEvent(new CustomEvent(GARDEN_REFRESH_EVENT));

  const resolveApproval = async (approvalId: string, decision: "approved" | "rejected") => {
    if (!(await postGate({ action: "resolve_approval", approvalId, decision }, `appr:${approvalId}`))) return;
    playGardenChime(decision === "approved" ? "plant" : "water");
    showRewardToast(decision === "approved" ? "Gate approval confirmed." : "Visitor request turned away.");
    emitRefresh(); await loadGate();
  };
  const undoOperation = async (operationId: string) => {
    const data = await postGate({ action: "undo", operationId }, `undo:${operationId}`);
    if (!data) return;
    setBanner({ kind: "ok", text: data.message ?? `Undid ${operationId}.` });
    playGardenChime("water"); emitRefresh(); await loadGate();
  };
  const toggleScope = (scope: ClientScope) =>
    setNewScopes((prev) => (prev.includes(scope) ? (prev.length > 1 ? prev.filter((s) => s !== scope) : prev) : [...prev, scope]));
  const mintPass = async (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const data = await postGate({ action: "mint_client", input: { name: newName.trim(), clientKind: newKind, scopes: newScopes } }, "mint");
    if (!data) return;
    setMintedToken(data.plainTokenOnce ?? null); setNewName("");
    if (data.plainTokenOnce) setPlaygroundToken(data.plainTokenOnce);
    playGardenChime("coin"); showRewardToast("Minted new scoped visitor pass"); await loadGate();
  };
  const revokeClient = async (clientId: string) => {
    if (!(await postGate({ action: "revoke_client", clientId }, `rev:${clientId}`))) return;
    showRewardToast("Gate closed for visitor pass."); await loadGate();
  };
  const copyText = async (label: string, text: string) => {
    try { await navigator.clipboard.writeText(text); showRewardToast(`Copied ${label}`); }
    catch { setBanner({ kind: "conflict", text: `Could not copy ${label} automatically.` }); }
  };

  const mintSandboxPass = async (profileId = sandboxProfileId) => {
    const prof = SANDBOX_PROFILES.find((p) => p.id === profileId) ?? SANDBOX_PROFILES[0];
    const data = await postGate({ action: "mint_client", input: { name: `${prof.label} (${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })})`, clientKind: prof.kind, scopes: prof.scopes } }, "mint-sandbox");
    if (!data?.plainTokenOnce) return null;
    setPlaygroundToken(data.plainTokenOnce);
    playGardenChime("coin"); showRewardToast(`Minted ephemeral ${prof.label}`); await loadGate();
    return data.plainTokenOnce as string;
  };

  const runLiveMcp = async () => {
    const preset = MCP_PRESETS.find((p) => p.id === presetId) ?? MCP_PRESETS[0];
    let token = playgroundToken.trim();
    if (!token) {
      const minted = await mintSandboxPass(preset.forceProfile ?? sandboxProfileId);
      if (!minted) return;
      token = minted;
    }
    setBanner(null); setBusyKey("mcp");
    try {
      const res = await fetch("/api/mcp", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json, text/event-stream", authorization: `Bearer ${token}` },
        body: JSON.stringify({ jsonrpc: "2.0", id: Date.now(), method: "tools/call", params: { name: preset.tool, arguments: preset.args } }),
      });
      const { parsed, inner } = parseMcpResponse(await res.text());
      const isError = !res.ok || Boolean((parsed as { result?: { isError?: boolean } })?.result?.isError) || Boolean(inner?.error);
      setMcpResult({ status: res.status, isError, taint: typeof inner?.taintLevel === "string" ? inner.taintLevel : null, body: JSON.stringify(inner ?? parsed, null, 2) });
      if (preset.tool === "capture_ideas" || preset.tool === "request_sensitive_action") { emitRefresh(); await loadGate(); }
    } catch { setBanner({ kind: "conflict", text: "Live MCP call failed to connect to /api/mcp." }); }
    finally { setBusyKey(null); }
  };

  const handleExport = async (kind: "json" | "md") => {
    const date = new Date().toISOString().slice(0, 10);
    if (kind === "json") {
      const data = await postGate({ action: "export_json", includePrivate: true }, "exp-json");
      if (data?.bundle) { downloadText(`asterweave-backup-${date}.json`, JSON.stringify(data.bundle, null, 2), "application/json"); showRewardToast("Downloaded full JSON backup"); }
      return;
    }
    const data = await postGate({ action: "export_markdown", includePrivate: false }, "exp-md");
    if (typeof data?.markdown === "string") { downloadText(`asterweave-export-${date}.md`, data.markdown, "text/markdown"); showRewardToast("Downloaded Markdown export (private excluded)"); }
  };

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; if (f) void f.text().then(setRestoreText); };
  const handleRestore = async () => {
    let parsed: unknown;
    try { parsed = JSON.parse(restoreText); }
    catch { setBanner({ kind: "conflict", text: "Backup JSON is invalid — paste or upload a valid idea-branch-v1 bundle." }); return; }
    if (!confirmRestore) { setConfirmRestore(true); return; }
    setConfirmRestore(false);
    const data = await postGate({ action: "restore_json", bundle: parsed }, "restore");
    if (!data) return;
    setBanner({ kind: "ok", text: `Restored ${data.restoredIdeas ?? 0} seed(s) and ${data.restoredDrafts ?? 0} draft(s).` });
    await refreshWallet(); emitRefresh(); await loadGate();
  };
  const switchFixture = async (preset: FixturePreset) => {
    if (confirmFixture !== preset) { setConfirmFixture(preset); return; }
    setConfirmFixture(null);
    if (!(await postGate({ action: "load_fixture", preset }, `fix:${preset}`))) return;
    await refreshWallet(); emitRefresh(); playGardenChime("plant"); showRewardToast(`Loaded '${preset}' garden fixture`); await loadGate();
  };

  return (
    <main className="garden-page gate-room">
      <IllustratedWorldHero scene="gate" size="room" eyebrow="Model-Agnostic MCP Hub" title="The Garden Gate" subtitle="Scoped visitor passes for Claude, ChatGPT, Codex & voice shortcuts — with human-in-the-loop safety and undo rings." unlockedUpgrades={wallet?.unlockedUpgrades} />

      <div className="gate-tabs" role="tablist" aria-label="Garden Gate sections">
        <button type="button" role="tab" className="gate-tab" aria-selected={tab === "approvals"} onClick={() => setTab("approvals")}>Approvals &amp; Undo <span className={`gate-count${pendingOnly.length > 0 ? " gate-count--alert" : ""}`}>{pendingOnly.length}</span></button>
        <button type="button" role="tab" className="gate-tab" aria-selected={tab === "passes"} onClick={() => setTab("passes")}>AI Visitor Passes <span className="gate-count">{activeClients}</span></button>
        <button type="button" role="tab" className="gate-tab" aria-selected={tab === "playground"} onClick={() => setTab("playground")}>Live MCP Playground</button>
        <button type="button" role="tab" className="gate-tab" aria-selected={tab === "backup"} onClick={() => setTab("backup")}>Backup &amp; Fixtures</button>
      </div>

      {banner ? (
        <div className={`gate-banner${banner.kind === "conflict" ? " gate-banner--conflict" : ""}`} role={banner.kind === "conflict" ? "alert" : "status"}>
          <span>{banner.text}</span>
          <StoryButton variant="ghost" size="sm" onClick={() => setBanner(null)}>Dismiss</StoryButton>
        </div>
      ) : null}

      {tab === "approvals" ? (
        <div className="gate-stack" role="tabpanel">
          <section className="gate-panel" aria-labelledby="gate-approvals-h">
            <PanelHead id="gate-approvals-h" title="Human-in-the-Loop Gate Approvals" sub="External clients never delete, bulk-export, or merge seeds silently — they wait here for you." right={<WoodStakeLabel tilt={-0.7}>{pendingOnly.length} awaiting</WoodStakeLabel>} />
            {pendingOnly.length === 0 ? <p className="gate-panel__sub">The gate latch is calm — no sensitive MCP actions are waiting right now.</p> : (
              <ul className="gate-list">
                {pendingOnly.map((item) => {
                  const targetTitle = typeof item.payload.targetTitle === "string" ? item.payload.targetTitle : null;
                  const targetExcerpt = typeof item.payload.targetExcerpt === "string" ? item.payload.targetExcerpt : null;
                  const tagScope = typeof item.payload.tag === "string" ? item.payload.tag : null;
                  return (
                    <li key={item.id} className="gate-row provenance-ai">
                      <div className="gate-row__top"><span className="gate-pill gate-pill--danger">{ACTION_LABELS[item.actionType]}</span><span className="gate-row__meta">Requested by {item.requestedByLabel} · {fmtDate(item.createdAt)}</span></div>
                      <p className="gate-row__desc">{item.rationale}</p>
                      {targetTitle ? (
                        <div className="gate-target-preview">
                          <strong>Target seed: {targetTitle}</strong>
                          {targetExcerpt ? <p className="gate-row__meta">&ldquo;{targetExcerpt}&rdquo;</p> : null}
                        </div>
                      ) : tagScope ? (
                        <p className="gate-row__meta">Scope filter: <code>#{tagScope}</code> (Private Greenhouse always excluded)</p>
                      ) : null}
                      <details className="gate-disclosure">
                        <summary className="gate-disclosure__sum">Inspect technical request payload</summary>
                        <pre className="gate-code">{JSON.stringify(item.payload, null, 2)}</pre>
                      </details>
                      <div className="gate-row__actions">
                        <StoryButton variant="primary" size="sm" disabled={busyKey === `appr:${item.id}`} onClick={() => void resolveApproval(item.id, "approved")}>Approve</StoryButton>
                        <StoryButton variant="danger" size="sm" disabled={busyKey === `appr:${item.id}`} onClick={() => void resolveApproval(item.id, "rejected")}>Turn Away</StoryButton>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            {resolvedApprovals.length > 0 ? (
              <ul className="gate-list" aria-label="Recently resolved approvals">
                {resolvedApprovals.map((item) => (
                  <li key={item.id} className="gate-row gate-row--muted">
                    <div className="gate-row__top"><span className="gate-row__title">{item.actionType} — {item.requestedByLabel}</span><span className={`gate-pill ${item.status === "approved" ? "gate-pill--leaf" : "gate-pill--danger"}`}>{item.status}</span></div>
                    <p className="gate-row__meta">{item.rationale}</p>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          <section className="gate-panel" aria-labelledby="gate-ops-h">
            <PanelHead id="gate-ops-h" title="Operation Changeset Journal & Undo Rings" sub="Append-only audit trail. Safe Undo protects newer human revisions with a 409 conflict alert." right={<WoodStakeLabel tilt={0.8}>{gate.operations.length} rings</WoodStakeLabel>} />
            <ul className="gate-list">
              {gate.operations.map((op) => (
                <li key={op.id} className={`gate-row ${op.actorType === "external_client" ? "provenance-ai" : "gate-row--muted"}`}>
                  <div className="gate-row__top">
                    <div className="gate-pills">
                      <span className="gate-pill gate-pill--sun">{op.action}</span><span className="gate-pill">{op.claimedActorLabel}</span>
                      {op.undoneByOperationId ? <span className="gate-pill gate-pill--leaf">Undone</span> : null}
                    </div>
                    <span className="gate-row__meta">{fmtDate(op.createdAt)}</span>
                  </div>
                  <p className="gate-row__desc">{op.summary}</p>
                  {!op.undoneByOperationId && UNDOABLE.has(op.action) ? (
                    <div className="gate-row__actions"><StoryButton variant="paper" size="sm" disabled={busyKey === `undo:${op.id}`} onClick={() => void undoOperation(op.id)}>{busyKey === `undo:${op.id}` ? "Checking Rings…" : "Safe Undo"}</StoryButton></div>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        </div>
      ) : null}

      {tab === "passes" ? (
        <div className="gate-stack" role="tabpanel">
          <div className="gate-split">
            <section className="gate-panel" aria-labelledby="gate-clients-h">
              <PanelHead id="gate-clients-h" title="Connected AI Visitor Passes" right={<WoodStakeLabel tilt={-0.6}>{activeClients} active</WoodStakeLabel>} />
              <ul className="gate-list">
                {gate.clients.map((c) => (
                  <li key={c.id} className="gate-row gate-row--muted">
                    <div className="gate-row__top"><span className="gate-row__title">{c.name}</span><span className={`gate-pill ${c.revokedAt ? "gate-pill--danger" : "gate-pill--leaf"}`}>{c.revokedAt ? "Gate Closed" : "Active"}</span></div>
                    <p className="gate-row__meta">{c.clientKind} · <code>{c.tokenPreview}</code> · Last seen: {fmtDate(c.lastUsedAt)}</p>
                    <div className="gate-pills">{c.scopes.map((s) => <span key={s} className="gate-pill gate-pill--sky">{s}</span>)}</div>
                    {!c.revokedAt ? <div className="gate-row__actions"><StoryButton variant="danger" size="sm" disabled={busyKey === `rev:${c.id}`} onClick={() => void revokeClient(c.id)}>Close Gate (Revoke)</StoryButton></div> : null}
                  </li>
                ))}
              </ul>
            </section>

            <section className="gate-panel" aria-labelledby="gate-mint-h">
              <PanelHead id="gate-mint-h" title="Mint New Visitor Pass" />
              <form className="gate-form" onSubmit={(e) => void mintPass(e)}>
                <div className="gate-field">
                  <label className="gate-label" htmlFor="mint-name">Pass label</label>
                  <input id="mint-name" className="gate-input" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Codex CLI Garden Helper" required />
                </div>
                <div className="gate-field">
                  <label className="gate-label" htmlFor="mint-kind">Client kind</label>
                  <select id="mint-kind" className="gate-select" value={newKind} onChange={(e) => setNewKind(e.target.value as ClientConnectionRecord["clientKind"])}>
                    <option value="claude_desktop">Claude Desktop / Claude Code</option><option value="chatgpt">ChatGPT Connector</option>
                    <option value="codex">Codex</option><option value="voice_shortcut">Voice Shortcut</option><option value="custom_mcp">Custom MCP Client</option>
                  </select>
                </div>
                <div className="gate-field">
                  <span className="gate-label">Attested scopes</span>
                  <div className="gate-scope-grid">
                    {ALL_SCOPES.map((s) => (
                      <label key={s} className="gate-scope-chip" data-checked={newScopes.includes(s) ? "true" : "false"}><input type="checkbox" checked={newScopes.includes(s)} onChange={() => toggleScope(s)} /> {s}</label>
                    ))}
                  </div>
                </div>
                <div><StoryButton type="submit" variant="primary" disabled={busyKey === "mint" || !newName.trim()}>{busyKey === "mint" ? "Minting…" : "Mint Visitor Pass"}</StoryButton></div>
              </form>
              {mintedToken ? (
                <div className="gate-token-box" role="status">
                  <strong className="gate-label">Copy your bearer token now (shown once):</strong>
                  <pre className="gate-code">{mintedToken}</pre>
                  <div><StoryButton variant="paper" size="sm" onClick={() => void copyText("bearer token", mintedToken)}>Copy Token</StoryButton></div>
                </div>
              ) : null}
            </section>
          </div>
          <div className="gate-split">
            <section className="gate-panel">
              <PanelHead title="Claude Desktop / Claude Code / Antigravity (stdio)" right={<StoryButton variant="paper" size="sm" onClick={() => void copyText("stdio MCP config", STDIO_SNIPPET)}>Copy</StoryButton>} />
              <pre className="gate-code">{STDIO_SNIPPET}</pre>
            </section>
            <section className="gate-panel">
              <PanelHead title="Remote Streamable HTTP MCP (/api/mcp)" right={<StoryButton variant="paper" size="sm" onClick={() => void copyText("HTTP MCP config", HTTP_SNIPPET)}>Copy</StoryButton>} />
              <pre className="gate-code">{HTTP_SNIPPET}</pre>
            </section>
            <section className="gate-panel">
              <PanelHead title="Codex CLI / Bring-Your-Own-Agent" right={<StoryButton variant="paper" size="sm" onClick={() => void copyText("Codex CLI command", CODEX_SNIPPET)}>Copy</StoryButton>} />
              <pre className="gate-code">{CODEX_SNIPPET}</pre>
            </section>
            <section className="gate-panel">
              <PanelHead title="iPhone Shortcuts / Tidemark / Learning Atlas Webhook" right={<StoryButton variant="paper" size="sm" onClick={() => void copyText("Intake Webhook curl", WEBHOOK_SNIPPET)}>Copy</StoryButton>} />
              <pre className="gate-code">{WEBHOOK_SNIPPET}</pre>
            </section>
          </div>
        </div>
      ) : null}

      {tab === "playground" ? (
        <section className="gate-panel" role="tabpanel" aria-labelledby="gate-play-h">
          <PanelHead id="gate-play-h" title="Live MCP Glass-Back Playground" sub={<>Fire real Streamable HTTP JSON-RPC calls against <code>POST /api/mcp</code> and inspect scope checks &amp; untrusted-data envelopes.</>} />
          <div className="gate-split">
            <div className="gate-form">
              <div className="gate-field">
                <label className="gate-label" htmlFor="pg-profile">Ephemeral Sandbox Profile</label>
                <select id="pg-profile" className="gate-select" value={sandboxProfileId} onChange={(e) => setSandboxProfileId(e.target.value as (typeof SANDBOX_PROFILES)[number]["id"])}>
                  {SANDBOX_PROFILES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                </select>
              </div>
              <div className="gate-field">
                <label className="gate-label" htmlFor="pg-token">Bearer Token (minted locally — never hard-coded)</label>
                <input id="pg-token" type="password" className="gate-input" value={playgroundToken} onChange={(e) => setPlaygroundToken(e.target.value)} placeholder="Paste a minted token or click Mint Sandbox Pass…" />
              </div>
              <div className="gate-field">
                <label className="gate-label" htmlFor="pg-preset">Preset JSON-RPC Tool Call</label>
                <select id="pg-preset" className="gate-select" value={presetId} onChange={(e) => { setPresetId(e.target.value); const found = MCP_PRESETS.find((p) => p.id === e.target.value); if (found?.forceProfile) { setSandboxProfileId(found.forceProfile); setPlaygroundToken(""); } }}>
                  {MCP_PRESETS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                </select>
              </div>
              <div className="gate-row__actions">
                <StoryButton variant="paper" size="sm" disabled={busyKey === "mint-sandbox"} onClick={() => void mintSandboxPass()}>{busyKey === "mint-sandbox" ? "Minting…" : "Mint Sandbox Pass"}</StoryButton>
                <StoryButton variant="water" disabled={busyKey === "mcp"} icon={<GardenGlyph name="gate" size={18} />} onClick={() => void runLiveMcp()}>{busyKey === "mcp" ? "Calling /api/mcp…" : "Run Live MCP Call"}</StoryButton>
              </div>
            </div>
            <div className="gate-form">
              <div className="gate-pills">
                {mcpResult ? <span className={`gate-pill ${mcpResult.isError ? "gate-pill--danger" : "gate-pill--leaf"}`}>HTTP {mcpResult.status} · {mcpResult.isError ? "Blocked / Error" : "200 OK"}</span> : null}
                {mcpResult?.taint ? <span className="gate-pill gate-pill--frost">Envelope: {mcpResult.taint}</span> : null}
              </div>
              <pre className="gate-code">{mcpResult ? mcpResult.body : "Select a pass and preset on the left, then click Run Live MCP Call to inspect the live response."}</pre>
            </div>
          </div>
        </section>
      ) : null}

      {tab === "backup" ? (
        <div className="gate-stack" role="tabpanel">
          <div className="gate-split">
            <section className="gate-panel">
              <PanelHead title="Portable Exports" />
              <p className="gate-panel__sub">Your thoughts stay local-first and portable. Markdown export excludes Private Greenhouse seeds by default.</p>
              <div className="gate-row__actions">
                <StoryButton variant="primary" disabled={busyKey === "exp-json"} onClick={() => void handleExport("json")}>Download Full JSON Backup</StoryButton>
                <StoryButton variant="paper" disabled={busyKey === "exp-md"} onClick={() => void handleExport("md")}>Download Markdown Export</StoryButton>
              </div>
            </section>
            <section className="gate-panel">
              <PanelHead title="Verify & Restore JSON Backup" />
              <input type="file" accept="application/json,.json" aria-label="Upload backup JSON file" className="gate-input" onChange={handleFileUpload} />
              <textarea className="gate-textarea" value={restoreText} onChange={(e) => { setRestoreText(e.target.value); setConfirmRestore(false); }} placeholder='Paste an "idea-branch-v1" JSON bundle here…' />
              <div className="gate-row__actions">
                <StoryButton variant={confirmRestore ? "danger" : "sun"} disabled={busyKey === "restore" || !restoreText.trim()} onClick={() => void handleRestore()}>{busyKey === "restore" ? "Restoring…" : confirmRestore ? "Confirm Replace Garden" : "Verify & Restore JSON Backup"}</StoryButton>
                {confirmRestore ? <StoryButton variant="ghost" size="sm" onClick={() => setConfirmRestore(false)}>Cancel</StoryButton> : null}
              </div>
            </section>
          </div>
          {gate.canLoadFixture && <section className="gate-panel" aria-labelledby="gate-fixtures-h">
            <details className="gate-disclosure">
              <summary className="gate-disclosure__sum" id="gate-fixtures-h">Developer &amp; QA Garden Fixtures (Active: {gate.activeFixture}) — resets this local garden and game saves</summary>
              <div className="gate-fixtures-wrap">
                <p className="gate-panel__sub">Switch live SQLite datasets to verify empty states, dense 112-seed meadows, or hostile prompt-injection &amp; overflow cases. Requires two clicks to prevent accidental resets.</p>
                <div className="gate-fixtures">
                  {FIXTURES.map((fx) => (
                    <button key={fx.id} type="button" className="gate-fixture-btn" aria-pressed={gate.activeFixture === fx.id} disabled={busyKey === `fix:${fx.id}`} onClick={() => void switchFixture(fx.id)}>
                      <span className="gate-fixture-btn__name">{confirmFixture === fx.id ? `Click again to load ${fx.label}` : fx.label}</span>
                      <span className="gate-fixture-btn__desc">{fx.desc}</span>
                    </button>
                  ))}
                </div>
              </div>
            </details>
          </section>}
        </div>
      ) : null}
    </main>
  );
}
