"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  DEFAULT_WAYFARER_PROFILE,
  WAYFARER_ARCHETYPES,
  WAYFARER_CLOAKS,
  WAYFARER_FAMILIARS,
  WAYFARER_HAIR_COLORS,
  WAYFARER_HAIR_STYLES,
  WAYFARER_HEADGEAR,
  WAYFARER_SKIN_TONES,
  WAYFARER_TOOLS,
  type WayfarerProfile,
} from "@/contracts/avatar";
import type { AuthUser } from "@/domain/auth-service";
import { GardenGlyph } from "@/components/art/GardenGlyphs";
import { StoryButton, storyButtonClass } from "@/components/ui/GardenPrimitives";
import "../login/auth.css";

interface MeResponse {
  user: AuthUser | null;
  authRequired: boolean;
}

const STARTER_CLOAKS = WAYFARER_CLOAKS.filter((c) => !c.unlockKey);
const STARTER_HEADGEAR = WAYFARER_HEADGEAR.filter((h) => !h.unlockKey);
const STARTER_TOOLS = WAYFARER_TOOLS.filter((t) => !t.unlockKey);

function resolveSafeNext(raw: string | null): string {
  if (!raw) return "/world";
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return "/world";
  }
  if (
    trimmed === "/login" ||
    trimmed.startsWith("/login?") ||
    trimmed === "/register" ||
    trimmed.startsWith("/register?")
  ) {
    return "/world";
  }
  return trimmed;
}

function detectTimezone(): string | undefined {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return tz && tz.length >= 2 ? tz : undefined;
  } catch {
    return undefined;
  }
}

function RegisterFormContent() {
  const searchParams = useSearchParams();
  const nextPath = resolveSafeNext(searchParams.get("next"));
  const loginHref =
    nextPath !== "/world" ? `/login?next=${encodeURIComponent(nextPath)}` : "/login";

  const [displayName, setDisplayName] = useState("");
  const [islandName, setIslandName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [wayfarer, setWayfarer] = useState<WayfarerProfile>({
    ...DEFAULT_WAYFARER_PROFILE,
    customized: true,
  });
  const [showFineTune, setShowFineTune] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sessionState, setSessionState] = useState<MeResponse | null>(null);

  useEffect(() => {
    document.title = "Plant Your Tidegrove — Create Sanctuary & Wayfarer";
    let active = true;
    fetch("/api/auth/me", { cache: "no-store", credentials: "same-origin" })
      .then((res) => (res.ok ? (res.json() as Promise<MeResponse>) : null))
      .then((data) => {
        if (active && data) setSessionState(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const trimmedName = displayName.trim();
    const trimmedEmail = email.trim();
    const trimmedIsland = islandName.trim();

    if (!trimmedName) {
      setError("Please enter your name so we can welcome you.");
      return;
    }
    if (!trimmedEmail) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        displayName: trimmedName,
        email: trimmedEmail,
        password,
        wayfarer: { ...wayfarer, customized: true },
      };
      if (trimmedIsland) payload.islandName = trimmedIsland;
      const timezone = detectTimezone();
      if (timezone) payload.timezone = timezone;

      const res = await fetch("/api/auth/register", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "content-type": "application/json",
          "x-idea-branch-ui": "1",
        },
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => null)) as { message?: string; user?: AuthUser } | null;
      if (!res.ok) {
        setError(data?.message ?? "We could not plant your sanctuary right now. Please try again.");
        setSubmitting(false);
        return;
      }

      window.location.assign(nextPath);
    } catch {
      setError("Could not reach the Tidegrove gate right now. Please try again.");
      setSubmitting(false);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    setError(null);
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
        headers: { "x-idea-branch-ui": "1" },
      });
      setSessionState((prev) =>
        prev ? { ...prev, user: null } : { user: null, authRequired: true },
      );
    } catch {
      setError("Could not sign out right now. Please try again.");
    } finally {
      setSigningOut(false);
    }
  }

  const activeAccount =
    sessionState?.authRequired && sessionState.user ? sessionState.user : null;

  return (
    <main className="auth-stage">
      <div className="auth-shell auth-shell--wide">
        <section className="auth-card" aria-labelledby="register-heading">
          <div className="auth-hero">
            <div className="auth-crest">
              <img
                className="auth-crest__img"
                src="/art/tidegrove-emblem.webp"
                alt="Tidegrove crest — lantern oak rising from gentle waves"
                width={60}
                height={60}
                draggable={false}
              />
            </div>

            <span className="auth-eyebrow">
              <GardenGlyph name="meadow" size={14} />
              Tidegrove · Home of Idea Branch
            </span>

            <h1 id="register-heading" className="auth-title">
              Plant Your Sanctuary &amp; Choose Your Wayfarer
            </h1>

            <p className="auth-subtitle">
              Your private, MCP-connected archipelago for ideas, body rhythm, Learning Atlas paths, and daily habits — where every unlock is earned through real life.
            </p>
          </div>

          <hr className="auth-divider" />

          {activeAccount ? (
            <div className="auth-session" role="status">
              <p className="auth-session__title">You already have an active session</p>
              <p className="auth-session__meta">
                Signed in as <strong>{activeAccount.displayName}</strong> ({activeAccount.islandName}).
              </p>
              <div className="auth-session__actions">
                <Link href={nextPath} className={storyButtonClass({ variant: "primary" })}>
                  Enter Sanctuary
                </Link>
                <StoryButton variant="paper" onClick={() => void handleSignOut()} disabled={signingOut}>
                  {signingOut ? "Signing out…" : "Sign out"}
                </StoryButton>
              </div>
            </div>
          ) : null}

          {sessionState && !sessionState.authRequired ? (
            <div className="auth-local-note">
              <span>Local sanctuary mode is open — enter right away or create a personal account.</span>
              <Link href={nextPath} className="auth-local-note__link">
                Open Sanctuary
              </Link>
            </div>
          ) : null}

          {error ? (
            <div className="auth-alert" role="alert" aria-live="assertive">
              <GardenGlyph name="shield" size={18} className="auth-alert__icon" />
              <span>{error}</span>
            </div>
          ) : null}

          <div className="auth-split">
            <div className="auth-creator" aria-label="Starting Wayfarer Character Creator">
              <div className="auth-creator__head">
                <h2 className="auth-creator__title">1. Your Wayfarer</h2>
                <button
                  type="button"
                  className="auth-chip"
                  aria-pressed={showFineTune}
                  onClick={() => setShowFineTune((v) => !v)}
                >
                  {showFineTune ? "Hide Details" : "Customize Look"}
                </button>
              </div>

              <div className="auth-archetypes" role="radiogroup" aria-label="Starter archetypes">
                {WAYFARER_ARCHETYPES.map((arch) => (
                  <button
                    key={arch.id}
                    type="button"
                    className="auth-archetype"
                    aria-pressed={wayfarer.archetypeId === arch.id}
                    onClick={() =>
                      setWayfarer((cur) => ({
                        ...arch.profile,
                        skinTone: cur.skinTone,
                      }))
                    }
                  >
                    <span className="auth-archetype__name">{arch.name}</span>
                    <span className="auth-archetype__desc">{arch.tagline}</span>
                  </button>
                ))}
              </div>

              <div className="auth-field">
                <span className="auth-label">Skin Tone</span>
                <div className="auth-swatches">
                  {WAYFARER_SKIN_TONES.map((tone) => (
                    <button
                      key={tone.id}
                      type="button"
                      className="auth-swatch"
                      title={tone.label}
                      aria-label={tone.label}
                      aria-pressed={wayfarer.skinTone === tone.hex}
                      style={{ backgroundColor: tone.hex }}
                      onClick={() => setWayfarer((cur) => ({ ...cur, skinTone: tone.hex }))}
                    />
                  ))}
                </div>
              </div>

              {showFineTune ? (
                <>
                  <div className="auth-field">
                    <span className="auth-label">Hair Style</span>
                    <div className="auth-chip-row">
                      {WAYFARER_HAIR_STYLES.map((style) => (
                        <button
                          key={style.id}
                          type="button"
                          className="auth-chip"
                          aria-pressed={wayfarer.hairStyle === style.id}
                          onClick={() => setWayfarer((cur) => ({ ...cur, hairStyle: style.id }))}
                        >
                          {style.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="auth-field">
                    <span className="auth-label">Hair Color</span>
                    <div className="auth-swatches">
                      {WAYFARER_HAIR_COLORS.map((hc) => (
                        <button
                          key={hc.id}
                          type="button"
                          className="auth-swatch"
                          title={hc.label}
                          aria-label={hc.label}
                          aria-pressed={wayfarer.hairColor === hc.hex}
                          style={{ backgroundColor: hc.hex }}
                          onClick={() => setWayfarer((cur) => ({ ...cur, hairColor: hc.hex }))}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="auth-field">
                    <span className="auth-label">Starter Cloak</span>
                    <div className="auth-chip-row">
                      {STARTER_CLOAKS.map((cloak) => (
                        <button
                          key={cloak.id}
                          type="button"
                          className="auth-chip"
                          aria-pressed={wayfarer.cloakId === cloak.id}
                          onClick={() => setWayfarer((cur) => ({ ...cur, cloakId: cloak.id }))}
                        >
                          {cloak.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="auth-field">
                    <span className="auth-label">Headgear &amp; Tool</span>
                    <div className="auth-chip-row">
                      {STARTER_HEADGEAR.map((hg) => (
                        <button
                          key={hg.id}
                          type="button"
                          className="auth-chip"
                          aria-pressed={wayfarer.headgear === hg.id}
                          onClick={() => setWayfarer((cur) => ({ ...cur, headgear: hg.id }))}
                        >
                          {hg.label}
                        </button>
                      ))}
                    </div>
                    <div className="auth-chip-row">
                      {STARTER_TOOLS.map((tool) => (
                        <button
                          key={tool.id}
                          type="button"
                          className="auth-chip"
                          aria-pressed={wayfarer.tool === tool.id}
                          onClick={() => setWayfarer((cur) => ({ ...cur, tool: tool.id }))}
                        >
                          {tool.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="auth-field">
                    <span className="auth-label">Shoulder Companion</span>
                    <div className="auth-chip-row">
                      {WAYFARER_FAMILIARS.map((fam) => (
                        <button
                          key={fam.id}
                          type="button"
                          className="auth-chip"
                          aria-pressed={wayfarer.familiar === fam.id}
                          onClick={() => setWayfarer((cur) => ({ ...cur, familiar: fam.id }))}
                        >
                          {fam.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              ) : null}

              <p className="auth-hint">
                Prestige cloaks, circlets, astrolabes, and Cloud-Glider wings unlock strictly as you grow real ideas, body tide, and built Learning Atlas skills.
              </p>
            </div>

            <form className="auth-form" onSubmit={(event) => void handleSubmit(event)} noValidate>
              <h2 className="auth-creator__title">2. Your Sanctuary Account</h2>

              <div className="auth-row">
                <div className="auth-field">
                  <label className="auth-label" htmlFor="register-name">Your name</label>
                  <input
                    id="register-name"
                    name="displayName"
                    type="text"
                    className="auth-input"
                    autoComplete="name"
                    placeholder="Farzin"
                    maxLength={80}
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                    aria-invalid={Boolean(error) && !displayName.trim()}
                    required
                  />
                </div>

                <div className="auth-field">
                  <div className="auth-label-row">
                    <label className="auth-label" htmlFor="register-island">Home island</label>
                    <span className="auth-optional">Optional</span>
                  </div>
                  <input
                    id="register-island"
                    name="islandName"
                    type="text"
                    className="auth-input"
                    placeholder="Lantern Cove"
                    maxLength={80}
                    value={islandName}
                    onChange={(event) => setIslandName(event.target.value)}
                  />
                </div>
              </div>

              <div className="auth-field">
                <label className="auth-label" htmlFor="register-email">Email address</label>
                <input
                  id="register-email"
                  name="email"
                  type="email"
                  className="auth-input"
                  autoComplete="email"
                  inputMode="email"
                  placeholder="you@example.com"
                  maxLength={180}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  aria-invalid={Boolean(error) && !email.trim()}
                  required
                />
              </div>

              <div className="auth-field">
                <label className="auth-label" htmlFor="register-password">Password</label>
                <div className="auth-password">
                  <input
                    id="register-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    className="auth-input"
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    minLength={8}
                    maxLength={128}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    aria-describedby="register-password-hint"
                    aria-invalid={Boolean(error) && password.length < 8}
                    required
                  />
                  <button
                    type="button"
                    className="auth-password__toggle"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
                <span id="register-password-hint" className="auth-hint">
                  Minimum 8 characters. Salted and hashed with scrypt.
                </span>
              </div>

              <div className="auth-submit">
                <StoryButton type="submit" variant="primary" block disabled={submitting}>
                  {submitting ? "Planting your island…" : "Enter My Tidegrove"}
                </StoryButton>
              </div>
            </form>
          </div>

          <div className="auth-switch">
            <span>Already have a sanctuary?</span>
            <Link href={loginHref} className="auth-switch__link">
              Sign in instead
            </Link>
          </div>
        </section>

        <p className="auth-trust">
          Private by default · Live 3D Wayfarer customization anytime · Scoped MCP visitor passes
        </p>
      </div>
    </main>
  );
}

function RegisterFallback() {
  return (
    <main className="auth-stage">
      <div className="auth-shell">
        <section className="auth-card" aria-labelledby="register-loading-heading">
          <div className="auth-hero">
            <div className="auth-crest">
              <img
                className="auth-crest__img"
                src="/art/tidegrove-emblem.webp"
                alt="Tidegrove crest — lantern oak rising from gentle waves"
                width={60}
                height={60}
                draggable={false}
              />
            </div>
            <h1 id="register-loading-heading" className="auth-title">
              Plant Your Tidegrove
            </h1>
            <p className="auth-subtitle">Preparing your island gate…</p>
          </div>
        </section>
      </div>
    </main>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<RegisterFallback />}>
      <RegisterFormContent />
    </Suspense>
  );
}
