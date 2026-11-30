"use client";

import * as React from "react";
import { useActionState } from "react";
import { toast } from "sonner";
import {
  updateProfile,
  deleteAccount,
  type ProfileState,
} from "@/app/actions/profile";
import { Avatar } from "@/components/ui/avatar";
import { Led } from "@/components/ui/led";
import { isApplePrivateRelayEmail } from "@/lib/auth-providers";
import { dropAllTeachDrafts } from "@/lib/classes/teach-draft";
import type { Profile } from "@/lib/types";
import { USERNAME_MAX, USERNAME_MIN } from "@/lib/usernames";

const ROLES = [
  { value: "student", label: "Student" },
  { value: "mentor", label: "Mentor" },
  { value: "alum", label: "Alum" },
  { value: "coach", label: "Coach" },
  { value: "other", label: "Other" },
] as const;

const BIO_MAX = 500;

/**
 * The profile form: the one place a member edits their own record.
 *
 * Pit Lane fields (`.field`, `.field-label`, `.input`, `.hint`): the label
 * above, the hint under, the error in red at the top where the save comes
 * back. No icons parked inside inputs and no entrance animation: a settings
 * form that choreographs itself on every load delays the fields the visit
 * exists to reach.
 *
 * Everything that talks to the server is untouched: the same action, the same
 * field names, the same validation, the same success toast.
 *
 * There is no avatar field. Profile pictures are initials only
 * (src/lib/app/avatar.ts), so the strip above the form previews the initials.
 * While an old photo link is still stored (`storedPhotoLink`), a box deletes
 * it with the next save.
 *
 * The delete step is its own export, `DangerZone`, so the settings page can
 * put it last, under the session card, instead of inside the profile card.
 */
export function SettingsForm({
  profile,
  email,
  storedPhotoLink = false,
}: {
  profile: Profile | null;
  email?: string | null;
  storedPhotoLink?: boolean;
}) {
  const [state, formAction, isPending] = useActionState<ProfileState, FormData>(
    updateProfile,
    undefined
  );

  // Preview values for the strip at the top of the form. The inputs stay
  // uncontrolled so a rejected submit keeps what was typed; these only mirror.
  const [fullName, setFullName] = React.useState(profile?.full_name ?? "");
  const [username, setUsername] = React.useState(profile?.username ?? "");
  const [bioLength, setBioLength] = React.useState(profile?.bio?.length ?? 0);

  // Toast on success, once per successful submit.
  const lastSuccess = React.useRef(false);
  React.useEffect(() => {
    if (state?.success && !lastSuccess.current) {
      lastSuccess.current = true;
      toast.success("Profile saved", {
        description: "Your changes are live across LearnFRC.",
      });
    }
    if (!state?.success) lastSuccess.current = false;
  }, [state?.success]);

  return (
    <form action={formAction} className="grid gap-5">
        {/* ---- what the rest of the site will see ---------------------- */}
        <div className="well flex items-center gap-4">
          <Avatar
            name={fullName || username || email}
            seed={username || email || undefined}
            className="h-12 w-12 shrink-0 bg-surface text-[15px]"
          />
          <div className="min-w-0">
            <p className="label">How you appear to everyone else</p>
            <p className="mt-0.5 truncate font-medium">
              {username ? `@${username}` : "No username yet"}
            </p>
          </div>
        </div>

        {/* Server-side validation failure, in red, where the save lands. */}
        {state?.error && (
          <p
            role="alert"
            aria-live="assertive"
            className="error rounded-[var(--r-m)] bg-stop-soft px-4 py-3"
          >
            {state.error}
          </p>
        )}

        {state?.success && (
          <p role="status" aria-live="polite" className="well flex items-center gap-3 bg-go-soft">
            <Led on />
            <span>Saved. Your public profile and presence are up to date.</span>
          </p>
        )}

        {/* ---- identity ------------------------------------------------- */}
        <div className="field">
          <label htmlFor="email" className="field-label">
            Email
          </label>
          <input
            id="email"
            type="email"
            value={email ?? ""}
            readOnly
            disabled
            aria-describedby="email-help"
            className="input"
          />
          <p id="email-help" className="hint">
            {/* Sign in with Apple's "Hide My Email" gives a made-up address.
                Saying where it goes stops it reading like a mistake. */}
            {isApplePrivateRelayEmail(email)
              ? "A private address from Apple’s Hide My Email. Mail sent to it reaches your own inbox. It can’t be changed here."
              : "Your sign-in email. It can’t be changed here."}
          </p>
        </div>

        <div className="field">
          <label htmlFor="full_name" className="field-label">
            Full name
          </label>
          <input
            id="full_name"
            name="full_name"
            type="text"
            autoComplete="name"
            defaultValue={profile?.full_name ?? ""}
            onChange={(e) => setFullName(e.target.value)}
            disabled={isPending}
            aria-describedby="full-name-help"
            className="input"
          />
          <p id="full-name-help" className="hint">
            Private. Used only on your certificate, never shown publicly.
            Everyone else sees your username.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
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
              placeholder="janebuilds"
              // A username can't be cleared (src/lib/usernames.ts). The 20
              // cap only stops typing: a longer name someone already has
              // still saves.
              required
              minLength={USERNAME_MIN}
              maxLength={USERNAME_MAX}
              pattern="[A-Za-z0-9_]+"
              defaultValue={profile?.username ?? ""}
              onChange={(e) =>
                setUsername(
                  e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "")
                )
              }
              aria-describedby="username-help"
              disabled={isPending}
              className="input"
            />
            <p id="username-help" className="hint">
              Letters, numbers and underscores. Your public page is at
              /u/your-name.
            </p>
          </div>

          <div className="field">
            <label htmlFor="team_number" className="field-label">
              FRC team number<span className="opt-tag"> (optional)</span>
            </label>
            <input
              id="team_number"
              name="team_number"
              type="number"
              inputMode="numeric"
              min={1}
              max={99999}
              defaultValue={profile?.team_number ?? ""}
              aria-describedby="team-help"
              disabled={isPending}
              className="input"
            />
            {/* No example placeholder: on an edit form an empty field that
                shows "5835" reads as a saved team. The example is here. */}
            <p id="team-help" className="hint">
              Like 5835. It groups you with teammates who entered the same
              number.
            </p>
          </div>
        </div>

        <div className="field">
          <label htmlFor="role" className="field-label">
            Role on your team
          </label>
          <select
            id="role"
            name="role"
            defaultValue={profile?.role ?? "student"}
            disabled={isPending}
            className="input select"
          >
            {ROLES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <label htmlFor="bio" className="field-label">
              Bio
            </label>
            <span id="bio-count" className="label tabular-nums">
              {bioLength} / {BIO_MAX}
            </span>
          </div>
          <textarea
            id="bio"
            name="bio"
            rows={4}
            maxLength={BIO_MAX}
            placeholder="Your role, what you build, what you're learning."
            defaultValue={profile?.bio ?? ""}
            onChange={(e) => setBioLength(e.target.value.length)}
            aria-describedby="bio-count bio-help"
            disabled={isPending}
            className="input"
          />
          <p id="bio-help" className="hint">
            Shown on your public profile.
          </p>
        </div>

        {/* Only while one is stored. The whole row is the label, like the
            reminder box at signup. Saving with it ticked deletes the link,
            and the row goes away when the page refreshes. */}
        {storedPhotoLink && (
          <div className="field">
            <p className="field-label">Old profile photo</p>
            <label className="choice">
              <input
                type="checkbox"
                name="delete_photo_link"
                disabled={isPending}
                aria-describedby="photo-help"
                className="check"
              />
              <span>Delete the photo link saved on my account</span>
            </label>
            <p id="photo-help" className="hint">
              It came from Google sign-in, or was typed in here in the past.
              Profile pictures are initials only, so LearnFRC doesn&rsquo;t show
              it anywhere. Tick this and save to delete it.
            </p>
          </div>
        )}

        <div className="border-t border-line pt-5">
          <button
            type="submit"
            disabled={isPending}
            aria-busy={isPending}
            className="btn btn--go w-full sm:w-auto"
          >
            {isPending ? "Saving" : "Save changes"}
          </button>
        </div>
      </form>
  );
}

/**
 * Account deletion. Kept behind a typed confirmation because it takes the
 * profile, the progress, the XP and the bookmarks with it and there is no undo.
 * The only red on the settings page: red is for destructive actions.
 */
export function DangerZone() {
  const [confirming, setConfirming] = React.useState(false);
  const [text, setText] = React.useState("");
  const [pending, startTransition] = React.useTransition();

  const onDelete = () => {
    startTransition(async () => {
      // Before the call: on success it signs out and redirects, and nothing
      // after it runs. An unsent teacher draft doesn't outlive the account.
      dropAllTeachDrafts();
      const r = await deleteAccount();
      // On success the server action signs out and redirects; only errors return.
      if (r?.error) toast.error(r.error);
    });
  };

  return (
    <section aria-labelledby="danger" className="card">
      <h2 id="danger" className="h3">
        Delete this account
      </h2>
      <p className="mt-2 max-w-[56ch] text-muted">
        This removes your profile, your progress, your XP and your bookmarks.
        Certificates you&rsquo;ve already downloaded stay on your computer, but
        nothing here can be restored.
      </p>

      {!confirming ? (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="btn btn--danger mt-5"
        >
          Delete my account
        </button>
      ) : (
        <div className="mt-5 grid gap-4 border-t border-line pt-5">
          <div className="field max-w-xs">
            <label htmlFor="confirm-delete" className="field-label">
              Type DELETE to confirm
            </label>
            <input
              id="confirm-delete"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="DELETE"
              autoComplete="off"
              autoCapitalize="characters"
              disabled={pending}
              className="input font-code"
            />
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onDelete}
              disabled={pending || text !== "DELETE"}
              aria-busy={pending}
              className="btn btn--danger"
            >
              {pending ? "Deleting" : "Permanently delete"}
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirming(false);
                setText("");
              }}
              disabled={pending}
              className="btn btn--line"
            >
              Keep my account
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
