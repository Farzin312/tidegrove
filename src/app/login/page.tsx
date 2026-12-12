"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { announceAccountChange, gardenFetch, pageViewer, type Session } from "@/components/shell/garden-session";
import type { AuthUser } from "@/domain/auth-service";
import { GardenGlyph } from "@/components/art/GardenGlyphs";
import { StoryButton, storyButtonClass } from "@/components/ui/GardenPrimitives";
import "./auth.css";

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

function LoginFormContent() {
  const searchParams = useSearchParams();
  const nextPath = resolveSafeNext(searchParams.get("next"));
  const registerHref =
    nextPath !== "/world" ? `/register?next=${encodeURIComponent(nextPath)}` : "/register";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sessionState, setSessionState] = useState<Session | null>(null);

  useEffect(() => {
    document.title = "Welcome to Asterweave — Sign In";
    let active = true;
    void pageViewer()
      .then(({ session }) => { if (active) setSessionState(session); })
      .catch(() => {
        /* ignore offline preflight check */
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError("Please enter your email address.");
      return;
    }
    if (!password) {
      setError("Please enter your password.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "content-type": "application/json",
          "x-idea-branch-ui": "1",
        },
        body: JSON.stringify({ email: trimmedEmail, password }),
      });

      const data = (await res.json().catch(() => null)) as { message?: string; user?: AuthUser } | null;
      if (!res.ok) {
        setError(data?.message ?? "We could not sign you in. Please check your email and password.");
        setSubmitting(false);
        return;
      }

      announceAccountChange();
      window.location.assign(nextPath);
    } catch {
      setError("Could not reach the Asterweave gate right now. Please try again.");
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
      setError("Could not sign out right now. Please try again.");
    } finally {
      setSigningOut(false);
    }
  }

  const activeAccount =
    sessionState?.signedIn && sessionState.user ? sessionState.user : null;

  return (
    <main className="auth-stage">
      <div className="auth-shell auth-arrival">
        <figure className="auth-painting">
          <picture>
            <source media="(min-width: 791px) and (max-width: 1150px)" srcSet="/art/asterweave/first-bell-tall.webp" />
            <img src="/art/asterweave/first-bell.webp" alt="A Wayfarer and Barnaby listen as a star lights up the old ferry bell." />
          </picture>
          <figcaption>Eleven winters after the flood, the ferry bell rang back.</figcaption>
        </figure>
        <section className="auth-card" aria-labelledby="login-heading">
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

            <h1 id="login-heading" className="auth-title">Asterweave</h1>
            <p className="auth-subtitle">
              Explore the islands, build a machine, or follow a question into your garden.
            </p>
          </div>

          <hr className="auth-divider" />

          {activeAccount ? (
            <div className="auth-session" role="status">
              <p className="auth-session__title">Already at the garden gate</p>
              <p className="auth-session__meta">
                Signed in as <strong>{activeAccount.displayName}</strong> ({activeAccount.islandName}).
              </p>
              <div className="auth-session__actions">
                <Link href={nextPath} className={storyButtonClass({ variant: "primary" })}>
                  Continue your journey
                </Link>
                <StoryButton
                  variant="paper"
                  onClick={() => void handleSignOut()}
                  disabled={signingOut}
                >
                  {signingOut ? "Signing out…" : "Sign out"}
                </StoryButton>
              </div>
            </div>
          ) : null}

          {sessionState && !sessionState.authRequired && !activeAccount ? (
            <div className="auth-local-note">
              <span>Playing on this device?</span>
              <Link href={nextPath} className="auth-local-note__link">
                Open local garden
              </Link>
            </div>
          ) : null}

          {error ? (
            <div className="auth-alert" role="alert" aria-live="assertive">
              <GardenGlyph name="shield" size={18} className="auth-alert__icon" />
              <span>{error}</span>
            </div>
          ) : null}

          <form className="auth-form" onSubmit={(event) => void handleSubmit(event)} noValidate>
            <div className="auth-field">
              <label className="auth-label" htmlFor="login-email">
                Email address
              </label>
              <input
                id="login-email"
                name="email"
                type="email"
                className="auth-input"
                autoComplete="email"
                inputMode="email"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={Boolean(error) && !email.trim()}
                required
              />
            </div>

            <div className="auth-field">
              <label className="auth-label" htmlFor="login-password">
                Password
              </label>
              <div className="auth-password">
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  className="auth-input"
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  aria-invalid={Boolean(error) && !password}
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
            </div>

            <div className="auth-submit">
              <StoryButton type="submit" variant="primary" block disabled={submitting}>
                {submitting ? "Opening your sanctuary…" : "Enter Asterweave"}
              </StoryButton>
            </div>
          </form>

          <div className="auth-switch">
            <span>New to Asterweave?</span>
            <Link href={registerHref} className="auth-switch__link">
              Create your Wayfarer
            </Link>
          </div>
        </section>

        <p className="auth-trust">
          {sessionState?.authRequired ? "Your garden stays private from other players." : "Use a personal account to keep your garden separate on a shared device."}
        </p>
      </div>
    </main>
  );
}

function LoginFallback() {
  return (
    <main className="auth-stage">
      <div className="auth-shell">
        <section className="auth-card" aria-labelledby="login-loading-heading">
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
            <h1 id="login-loading-heading" className="auth-title">
              Welcome to Asterweave
            </h1>
            <p className="auth-subtitle">Opening the sanctuary gate…</p>
          </div>
        </section>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<LoginFallback />}>
      <LoginFormContent />
    </Suspense>
  );
}
