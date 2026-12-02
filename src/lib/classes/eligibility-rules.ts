/**
 * Live classes: where someone stands, as pure rules (classes-design.md
 * section 4, and the student attestation decided on Dec 1).
 *
 * Students 13 to 17 are cleared for classes by a parent or guardian's OK by
 * email, or by ticking the box on /classes/ready that says a parent or
 * guardian knows (a `parent_attestation` row in class_consents). Teachers are
 * cleared only by the parent's OK by email: the box doesn't count for
 * teaching.
 *
 * No `@/` imports and no `server-only`, so `node --test` runs every rule
 * (eligibility-rules.test.ts). classEligibilityDetail in
 * src/lib/app/classes.ts reads the rows and decides with these, and the chat's
 * read policy (is_class_member in
 * supabase/migrations/20261201150000_class_parent_attestation.sql) mirrors
 * parentStanding's student answer.
 */

import { PARENT_ATTESTATION_VERSION } from "./notice.ts";
import type { AgeBand, Eligibility } from "./types.ts";

/** A class_parent_consents row, as far as eligibility reads it. */
export type ParentConsentFact = { status: string; expires_at: string };

/** A `parent_attestation` row in class_consents. */
export type AttestationFact = { revoked_at: string | null };

export type ConsentFacts = {
  /** The account's parent OK requests, newest first. */
  parentRows: readonly ParentConsentFact[];
  /** The account's attestations, any order. */
  attestations: readonly AttestationFact[];
  now: Date;
};

/** The parent step for a 13 to 17 year old. */
export type ParentStanding = Extract<Eligibility, "needs_parent" | "waiting_parent" | "parent_declined" | "ready">;

/** What cleared a 13 to 17 year old for classes as a student. */
export type ClearedBy = "parent" | "attestation";

export type Standing = {
  /** Joining, enrolling, the room and the chat as a student. */
  student: ParentStanding;
  /** Teaching: scheduling, and joining your own class as its teacher. */
  teacher: ParentStanding;
  /** Null unless `student` is `ready`. */
  clearedBy: ClearedBy | null;
};

/**
 * The parent step, for a student and for a teacher, in this order:
 *
 * 1. A parent's OK by email (any agreed request) clears both.
 * 2. A parent who said no, or whose OK staff withdrew, as the latest answer,
 *    or an attestation staff revoked, closes both. Ticking the box never
 *    overrides a parent's no or a revoke.
 * 3. A standing attestation clears the student. The teacher still waits on
 *    the email (`waiting_parent` while a request is open, else
 *    `needs_parent`).
 * 4. Otherwise both wait on an open request, or need one.
 */
export function parentStanding(f: ConsentFacts): Standing {
  if (f.parentRows.some((r) => r.status === "agreed")) {
    return { student: "ready", teacher: "ready", clearedBy: "parent" };
  }
  const latest = f.parentRows[0] ?? null;
  const parentSaidNo = !!latest && (latest.status === "declined" || latest.status === "revoked");
  if (parentSaidNo || f.attestations.some((a) => !!a.revoked_at)) {
    return { student: "parent_declined", teacher: "parent_declined", clearedBy: null };
  }
  const waiting = !!latest && latest.status === "sent" && Date.parse(latest.expires_at) > f.now.getTime();
  const teacher: ParentStanding = waiting ? "waiting_parent" : "needs_parent";
  if (f.attestations.some((a) => !a.revoked_at)) return { student: "ready", teacher, clearedBy: "attestation" };
  return { student: teacher, teacher, clearedBy: null };
}

export type EligibilityAnswer = {
  /** As a student (what classEligibility answers). */
  state: Eligibility;
  /** As a teacher: only a parent's OK by email counts. */
  teacherState: Eligibility;
  clearedBy: ClearedBy | null;
};

/**
 * Where a signed-in account with classes visible stands, from its facts. The
 * age band comes from the stored answer (ageBandOn in age.ts), null without
 * one; `deviceBlocked` is the under-13 cookie, which only matters before an
 * answer exists. Under 13 and 18+ stay closed whatever else is on file.
 */
export function eligibilityFor(
  input: { handle: string | null; ageBand: AgeBand | null; deviceBlocked: boolean } & ConsentFacts
): EligibilityAnswer {
  const both = (s: Eligibility): EligibilityAnswer => ({ state: s, teacherState: s, clearedBy: null });
  if (!input.handle) return both("needs_handle");
  if (!input.ageBand) return both(input.deviceBlocked ? "device_blocked" : "needs_age");
  if (input.ageBand === "under13") return both("device_blocked");
  if (input.ageBand === "18+") return both("adult");
  const s = parentStanding(input);
  return { state: s.student, teacherState: s.teacher, clearedBy: s.clearedBy };
}

/**
 * Whether someone can tick the box now: 13 to 17 (needs_parent or
 * waiting_parent as a student). Already cleared, or closed by a parent's no
 * or a revoke, can't; everyone else hasn't reached the step.
 */
export function canAttest(state: Eligibility): boolean {
  return state === "needs_parent" || state === "waiting_parent";
}

/** The form's tick and the wording version it showed, checked. */
export function attestationInput(input: {
  confirmed: unknown;
  version: unknown;
}): { ok: true; version: string } | { ok: false; reason: "unticked" | "old_version" } {
  if (input.confirmed !== true && input.confirmed !== "yes") return { ok: false, reason: "unticked" };
  const version = typeof input.version === "string" ? input.version.trim() : "";
  if (version !== PARENT_ATTESTATION_VERSION) return { ok: false, reason: "old_version" };
  return { ok: true, version };
}
