"use client";

import * as React from "react";
import Link from "next/link";
import { useActionState } from "react";
import { signIn, signUp, type AuthState } from "@/app/actions/auth";
import { AppleSignInButton } from "@/components/auth/apple-button";
import { GoogleSignInButton } from "@/components/auth/google-button";
import { APPLE_SIGN_IN_ENABLED } from "@/lib/auth-providers";
import { safeNextPath } from "@/lib/safe-next";
import { USERNAME_MAX, USERNAME_MIN } from "@/lib/usernames";

type Mode = "login" | "signup";

/**
 * The sign-in form and the sign-up form. One component, two jobs, because
 * the wiring is the same and only the fields differ: two to sign in, five to
 * sign up.
 *
 * Pit Lane forms: the label above every control, the hint under it, the
 * error in red under the thing it is about, one green submit across the
 * column. The show/hide password control is a real 44px button in the label
 * row, reachable by keyboard, saying which state it is in.
 *
 * Nothing about the submission changed: same two server actions, same
 * `useActionState`, same hidden `next` / `ref` / `via`, same field names and
 * ids, same full page load on success.
 */
export function AuthForm({
  mode,
  next,
  referrer,
  via,
  notice,
  defaultEmail,
}: {
  mode: Mode;
  next?: string;
  referrer?: string;
  /** Which share surface produced a referral link (?via=). */
  via?: string;
  /** "exists": signed up with an email that has an account. "banned": Google
      or Apple made an account for an email or IP on the ban list. */
  notice?: "exists" | "banned";
  defaultEmail?: string;
}) {
  const isSignup = mode === "signup";
  const action = isSignup ? signUp : signIn;

  const [state, formAction, isPending] = useActionState<AuthState, FormData>(
    action,
    undefined
  );

  // On success the action returns redirectTo and we do a FULL page load. A soft
  // client transition would leave the navbar showing "Log in" until the reader
  // manually refreshed.
  const redirecting = !!state?.redirectTo;
  React.useEffect(() => {
    if (state?.redirectTo) window.location.assign(state.redirectTo);
  }, [state?.redirectTo]);
  const busy = isPending || redirecting;

  const [showPassword, setShowPassword] = React.useState(false);

  const nextValue = safeNextPath(next) ?? "";
  const switchHref = isSignup
    ? `/login${nextValue ? `?next=${encodeURIComponent(nextValue)}` : ""}`
    : `/signup${nextValue ? `?next=${encodeURIComponent(nextValue)}` : ""}`;

  return (
    <form action={formAction} className="grid gap-5" noValidate>
      <input type="hidden" name="next" value={nextValue} />
      {isSignup && referrer && <input type="hidden" name="ref" value={referrer} />}
      {/* Which share surface produced the referral. Only meaningful when a
          referrer is present, and the server allow-lists the value. */}
      {isSignup && referrer && via && <input type="hidden" name="via" value={via} />}

      {notice === "exists" && (
        <div className="well" role="status">
          <p className="font-medium">That email already has an account.</p>
          <p className="mt-1 text-muted">
            Sign in below and you&rsquo;re straight back where you were.
          </p>
        </div>
      )}

      {/* BANNED_SIGNUP in src/lib/app/accounts.ts, word for word. */}
      {notice === "banned" && (
        <p className="error rounded-[var(--r-m)] bg-stop-soft px-4 py-3" role="alert">
          This account can&rsquo;t be created. If you believe this is a mistake,
          contact support.
        </p>
      )}

      {state?.error && (
        <p
          className="error rounded-[var(--r-m)] bg-stop-soft px-4 py-3"
          role="alert"
          aria-live="assertive"
        >
          {state.error}
        </p>
      )}

      {/* Apple first and the same size as Google: Apple's guidelines ask for
          Sign in with Apple to be at least as prominent as any other provider.
          Hidden until the Apple keys exist (src/lib/auth-providers.ts). */}
      <div className="grid gap-3">
        {APPLE_SIGN_IN_ENABLED && (
          <AppleSignInButton
            next={nextValue}
            referrer={isSignup ? referrer : undefined}
            via={isSignup ? via : undefined}
          />
        )}

        <GoogleSignInButton
          next={nextValue}
          referrer={isSignup ? referrer : undefined}
          via={isSignup ? via : undefined}
        />
      </div>

      <p className="label flex items-center gap-3" aria-hidden="true">
        <span className="h-px flex-1 bg-line" />
        or use your email
        <span className="h-px flex-1 bg-line" />
      </p>

      {isSignup && (
        <div className="field">
          <label htmlFor="full_name" className="field-label">
            Full name
          </label>
          <input
            id="full_name"
            name="full_name"
            type="text"
            autoComplete="name"
            disabled={busy}
            aria-describedby="full_name-hint"
            className="input"
          />
          <p id="full_name-hint" className="hint">
            Private. It goes on your certificates and nowhere else. Everyone on
            the site sees your username.
          </p>
        </div>
      )}

      <div className="field">
        <label htmlFor={isSignup ? "email" : "identifier"} className="field-label">
          {isSignup ? "Email" : "Email or username"}
        </label>
        <input
          id={isSignup ? "email" : "identifier"}
          name={isSignup ? "email" : "identifier"}
          type={isSignup ? "email" : "text"}
          inputMode={isSignup ? "email" : undefined}
          autoComplete={isSignup ? "email" : "username"}
          required
          defaultValue={!isSignup ? defaultEmail : undefined}
          disabled={busy}
          aria-describedby={!isSignup ? "identifier-hint" : undefined}
          className="input"
        />
        {!isSignup && (
          <p id="identifier-hint" className="hint">
            Either one works.
          </p>
        )}
      </div>

      {isSignup && (
        <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_9.5rem]">
          <div className="field">
            <label htmlFor="username" className="field-label">
              Username
            </label>
            <input
              id="username"
              name="username"
              type="text"
              // "nickname" (not "username") so browsers don't autofill the
              // saved login email here. This is a public handle, never an email.
              autoComplete="nickname"
              required
              minLength={USERNAME_MIN}
              maxLength={USERNAME_MAX}
              pattern="[A-Za-z0-9_]+"
              disabled={busy}
              aria-describedby="username-hint"
              className="input"
            />
            <p id="username-hint" className="hint">
              Public. Letters, numbers and underscores.
            </p>
          </div>
          <div className="field">
            <label htmlFor="team_number" className="field-label">
              Team number<span className="opt-tag"> (optional)</span>
            </label>
            <input
              id="team_number"
              name="team_number"
              type="number"
              inputMode="numeric"
              min={1}
              disabled={busy}
              aria-describedby="team_number-hint"
              className="input"
            />
            <p id="team_number-hint" className="hint">
              Like 5835.
            </p>
          </div>
        </div>
      )}

      <div className="field">
        <div className="-mb-2.5 -mt-2.5 flex items-center justify-between gap-3">
          <label htmlFor="password" className="field-label">
            Password
          </label>
          {/* A real button in the flow, not a glyph parked inside the field:
              it takes focus, it has a 44px target, and it says its state. */}
          <button
            type="button"
            onClick={() => setShowPassword((s) => !s)}
            disabled={busy}
            aria-pressed={showPassword}
            aria-controls="password"
            className="tlink tlink--muted text-[14px]"
          >
            <span>{showPassword ? "Hide password" : "Show password"}</span>
          </button>
        </div>
        <input
          id="password"
          name="password"
          type={showPassword ? "text" : "password"}
          autoComplete={isSignup ? "new-password" : "current-password"}
          required
          minLength={isSignup ? 8 : undefined}
          disabled={busy}
          aria-describedby="password-hint"
          className="input"
        />
        {isSignup ? (
          <p id="password-hint" className="hint">
            At least 8 characters, letters and numbers.
          </p>
        ) : (
          <p id="password-hint" className="hint">
            Forgot it?{" "}
            <Link href="/forgot-password" className="link">
              Get a reset link
            </Link>
            .
          </p>
        )}
      </div>

      {/* Reminder emails are opt-in (owner, 2026-10-12). Unticked by default,
          and the account is created with email_opt_in false unless this is
          ticked; it can be changed later in Settings. The whole row is the
          label, so the tap target is the sentence, not just the box. */}
      {isSignup && (
        <label className="choice items-start">
          <input
            type="checkbox"
            name="email_opt_in"
            disabled={busy}
            className="check mt-px"
          />
          <span>
            Email me the occasional reminder about my next lesson. Optional, and
            you can change it in Settings. Here&rsquo;s the{" "}
            <Link href="/privacy" className="link">
              privacy policy
            </Link>
            .
          </span>
        </label>
      )}

      <button
        type="submit"
        className="btn btn--go btn--full"
        disabled={busy}
        aria-busy={isPending}
      >
        {isPending
          ? isSignup
            ? "Creating your account"
            : "Signing you in"
          : isSignup
            ? "Create my account"
            : "Sign in"}
      </button>

      {/* App Review 1.2: agreeing to the terms, with the zero-tolerance line,
          where an account is made. On the sign-in form too, because Google and
          Apple make an account the first time. The app's sign-up and sign-in
          sheets say the same (TermsAgreementNote). */}
      <p className="small">
        By creating an account or continuing with{" "}
        {APPLE_SIGN_IN_ENABLED ? "Apple or Google" : "Google"}, you agree to the{" "}
        <Link href="/terms" className="link">
          Terms of Service
        </Link>
        . LearnFRC has zero tolerance for objectionable content and abuse.
      </p>

      <p className="border-t border-line pt-5 text-[15px] text-muted">
        {isSignup ? "Already have an account? " : "First time here? "}
        <Link href={switchHref} className="link">
          {isSignup ? "Sign in instead" : "Create a free account"}
        </Link>
      </p>
    </form>
  );
}
