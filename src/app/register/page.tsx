"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { DEFAULT_WAYFARER_PROFILE, type WayfarerProfile } from "@/contracts/avatar";
import { announceAccountChange, gardenFetch, pageViewer, type Session } from "@/components/shell/garden-session";
import type { AuthUser } from "@/domain/auth-service";
import { GardenGlyph } from "@/components/art/GardenGlyphs";
import { StoryButton, storyButtonClass } from "@/components/ui/GardenPrimitives";
import { WayfarerCreator } from "./WayfarerCreator";
import "../login/auth.css";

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

type RegistrationIssue = {
  field: "name" | "email" | "invite" | "password" | "form" | "session";
  message: string;
};

function RegisterFormContent() {
  const searchParams = useSearchParams();
  const nextPath = resolveSafeNext(searchParams.get("next"));
  const loginHref =
    nextPath !== "/world" ? `/login?next=${encodeURIComponent(nextPath)}` : "/login";

  const [displayName, setDisplayName] = useState("");
  const [islandName, setIslandName] = useState("");
  const [email, setEmail] = useState("");
  const [invite, setInvite] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [wayfarer, setWayfarer] = useState<WayfarerProfile>({
    ...DEFAULT_WAYFARER_PROFILE,
    origin: "promise",
    customized: true,
  });
  const [submitting, setSubmitting] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<RegistrationIssue | null>(null);
  const [inviteRequested, setInviteRequested] = useState(false);
  const [sessionState, setSessionState] = useState<Session | null>(null);

  useEffect(() => {
    document.title = "Join Asterweave — Create Sanctuary & Wayfarer";
    let active = true;
    void pageViewer()
      .then(({ session }) => { if (active) setSessionState(session); })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!error) return;
    const alert = document.getElementById("registration-issue");
    const field = document.getElementById("register-" + error.field);
    (field ?? alert)?.focus({ preventScroll: true });
    (field?.closest(".auth-field") ?? alert)?.scrollIntoView({ block: "center" });
  }, [error]);

  function feedback(field: RegistrationIssue["field"]) {
    return error?.field === field ? (
      <div id="registration-issue" className="auth-alert" role="alert" tabIndex={-1}>
        <GardenGlyph name="shield" size={18} className="auth-alert__icon" />
        <span>{error.message}</span>
      </div>
    ) : null;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const trimmedName = displayName.trim();
    const trimmedEmail = email.trim();
    const trimmedIsland = islandName.trim();

    if (!trimmedName) {
      setError({ field: "name", message: "Enter the name you’d like us to use." });
      return;
    }
    if (!trimmedEmail || !event.currentTarget.querySelector<HTMLInputElement>("#register-email")?.validity.valid) {
      setError({ field: "email", message: "Enter your email address." });
      return;
    }
    if (password.length < 8) {
      setError({ field: "password", message: "Use at least 8 characters." });
      return;
    }

    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        displayName: trimmedName,
        email: trimmedEmail,
        invite: invite.trim(),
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

      const data = (await res.json().catch(() => null)) as { error?: string; message?: string; user?: AuthUser } | null;
      if (!res.ok) {
        const needsCode = data?.error === "INVITE_REQUIRED";
        if (needsCode) setInviteRequested(true);
        setError({
          field: needsCode ? "invite" : data?.error === "EMAIL_TAKEN" ? "email" : "form",
          message: data?.message ?? "We couldn’t create your island. Please try again.",
        });
        setSubmitting(false);
        return;
      }

      announceAccountChange();
      window.location.assign(nextPath === "/world" ? "/world#starfall" : nextPath);
    } catch {
      setError({ field: "form", message: "Couldn’t reach the gate. Check your connection and try again." });
      setSubmitting(false);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    setError(null);
    try {
      const response = await gardenFetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
        headers: { "x-idea-branch-ui": "1" },
      });
      if (!response.ok) throw new Error();
      announceAccountChange();
      window.location.reload();
    } catch {
      setError({ field: "session", message: "Couldn’t sign out. Please try again." });
    } finally {
      setSigningOut(false);
    }
  }

  const activeAccount =
    sessionState?.signedIn && sessionState.user ? sessionState.user : null;

  return (
    <main className="auth-stage">
      <div className="auth-shell auth-shell--wide">
        <section className="auth-card" aria-labelledby="register-heading">
          <div className="auth-hero">
            <div className="auth-crest">
              <img
                className="auth-crest__img"
                src="/art/asterweave/crest.webp"
                alt="Asterweave woven star"
                width={60}
                height={60}
                draggable={false}
              />
            </div>

            <span className="auth-eyebrow">
              <GardenGlyph name="meadow" size={14} />
              Asterweave · The first crossing
            </span>

            <h1 id="register-heading" className="auth-title">
              Who will answer the bell?
            </h1>

            <p className="auth-subtitle">
              Eleven winters after the flood, someone is calling from the far shore. Choose your Wayfarer and the reason you came to Tidegrove.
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

          {sessionState && !sessionState.authRequired && !activeAccount ? (
            <div className="auth-local-note">
              <span>Local sanctuary mode is open — enter right away or create a personal account.</span>
              <Link href={nextPath} className="auth-local-note__link">
                Open Sanctuary
              </Link>
            </div>
          ) : null}

          {feedback("session")}

          <div className="auth-split">
            <WayfarerCreator wayfarer={wayfarer} onChange={setWayfarer} />

            <form className="auth-form wf-sticky" onSubmit={(event) => void handleSubmit(event)} noValidate>
              <h2 className="auth-creator__title">2. Your account</h2>

              <div className="auth-row">
                <div className="auth-field">
                  <label className="auth-label" htmlFor="register-name">Your name</label>
                  <input
                    id="register-name"
                    name="displayName"
                    type="text"
                    className="auth-input"
                    autoComplete="name"
                    placeholder="Your name or nickname"
                    maxLength={80}
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                    aria-invalid={error?.field === "name"}
                    aria-describedby={error?.field === "name" ? "registration-issue" : undefined}
                    required
                  />
                  {feedback("name")}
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
                  aria-invalid={error?.field === "email"}
                  aria-describedby={error?.field === "email" ? "registration-issue" : undefined}
                  required
                />
                {feedback("email")}
              </div>

              {sessionState?.inviteRequired || inviteRequested ? (
                <div className="auth-field">
                  <label className="auth-label" htmlFor="register-invite">Free beta invitation</label>
                  <input className="auth-input" id="register-invite" required autoComplete="off" spellCheck={false}
                    aria-invalid={error?.field === "invite"}
                    aria-describedby={error?.field === "invite" ? "registration-issue" : undefined}
                    value={invite} onChange={event => setInvite(event.target.value)} placeholder="Paste your invitation code" />
                  {feedback("invite")}
                </div>
              ) : null}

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
                    aria-describedby={error?.field === "password" ? "registration-issue" : "register-password-hint"}
                    aria-invalid={error?.field === "password"}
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
                {error?.field === "password" ? feedback("password") :
                  <span id="register-password-hint" className="auth-hint">Use at least 8 characters.</span>}
              </div>

              {feedback("form")}
              <div className="auth-submit">
                <StoryButton type="submit" variant="primary" block disabled={submitting}>
                  {submitting ? "Planting your island…" : "Begin my journey"}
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
          Your garden is yours. You choose who gets a Visitor Pass.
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
                src="/art/asterweave/crest.webp"
                alt="Asterweave woven star"
                width={60}
                height={60}
                draggable={false}
              />
            </div>
            <h1 id="register-loading-heading" className="auth-title">
              Join Asterweave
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
