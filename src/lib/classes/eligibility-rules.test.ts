import { test } from "node:test";
import assert from "node:assert/strict";
import { PARENT_ATTESTATION_TEXT, PARENT_ATTESTATION_VERSION, PARENT_ATTESTATION_WORDING } from "./notice.ts";
import {
  attestationInput,
  canAttest,
  eligibilityFor,
  parentStanding,
  type AttestationFact,
  type ParentConsentFact,
} from "./eligibility-rules.ts";
import type { AgeBand } from "./types.ts";

const now = new Date("2026-12-01T18:00:00Z");
const later = "2026-12-10T00:00:00Z";
const earlier = "2026-11-20T00:00:00Z";

const standing: AttestationFact = { revoked_at: null };
const revoked: AttestationFact = { revoked_at: "2026-11-30T12:00:00Z" };
const row = (status: string, expires_at = later): ParentConsentFact => ({ status, expires_at });

function teen(parentRows: ParentConsentFact[], attestations: AttestationFact[], ageBand: AgeBand | null = "13-15") {
  return eligibilityFor({ handle: "maya", ageBand, deviceBlocked: false, parentRows, attestations, now });
}

test("a student who ticked the box is ready, like a parent's OK", () => {
  const a = teen([], [standing]);
  assert.equal(a.state, "ready");
  assert.equal(a.clearedBy, "attestation");
  assert.equal(teen([], [standing], "16-17").state, "ready");
});

test("the box isn't enough to teach: teachers still need the parent's OK by email", () => {
  assert.equal(teen([], [standing]).teacherState, "needs_parent");
  // A request is out: the teacher waits on it, the student doesn't.
  const pending = teen([row("sent")], [standing]);
  assert.equal(pending.state, "ready");
  assert.equal(pending.teacherState, "waiting_parent");
  // An expired request is just not asked.
  assert.equal(teen([row("expired", earlier)], [standing]).teacherState, "needs_parent");
  assert.equal(teen([row("sent", earlier)], [standing]).teacherState, "needs_parent");
});

test("a parent's OK by email clears both, box or not", () => {
  for (const atts of [[], [standing], [revoked]]) {
    const a = teen([row("agreed")], atts);
    assert.equal(a.state, "ready");
    assert.equal(a.teacherState, "ready");
    assert.equal(a.clearedBy, "parent");
  }
  // An older agreed request still counts under a newer expired one.
  assert.equal(teen([row("expired", earlier), row("agreed")], []).teacherState, "ready");
});

test("a pending parent request never blocks a student who ticks the box", () => {
  assert.equal(teen([row("sent")], []).state, "waiting_parent");
  assert.equal(teen([row("sent")], [standing]).state, "ready");
});

test("a revoked attestation blocks the next join, and the box can't be ticked again", () => {
  const a = teen([], [revoked]);
  assert.equal(a.state, "parent_declined");
  assert.equal(a.teacherState, "parent_declined");
  assert.equal(a.clearedBy, null);
  assert.equal(canAttest(a.state), false);
  // Ticking again after a revoke still leaves it closed.
  assert.equal(teen([], [revoked, standing]).state, "parent_declined");
});

test("the box never overrides a parent's no or a withdrawn OK", () => {
  assert.equal(teen([row("declined")], [standing]).state, "parent_declined");
  assert.equal(teen([row("revoked")], [standing]).state, "parent_declined");
  assert.equal(teen([row("declined")], [standing]).teacherState, "parent_declined");
});

test("nothing on file: both need the parent step", () => {
  const a = teen([], []);
  assert.equal(a.state, "needs_parent");
  assert.equal(a.teacherState, "needs_parent");
  assert.equal(canAttest(a.state), true);
  assert.equal(canAttest("waiting_parent"), true);
  assert.equal(canAttest("ready"), false);
});

test("under 13 stays blocked, whatever is on file", () => {
  for (const atts of [[], [standing]]) {
    const a = teen([row("agreed")], atts, "under13");
    assert.equal(a.state, "device_blocked");
    assert.equal(a.teacherState, "device_blocked");
  }
  // The device guard: no answer yet, but the under-13 cookie is on the device.
  const cookie = eligibilityFor({ handle: "maya", ageBand: null, deviceBlocked: true, parentRows: [], attestations: [standing], now });
  assert.equal(cookie.state, "device_blocked");
  assert.equal(canAttest(cookie.state), false);
});

test("adults stay out, whatever is on file", () => {
  const a = teen([row("agreed")], [standing], "18+");
  assert.equal(a.state, "adult");
  assert.equal(a.teacherState, "adult");
  assert.equal(canAttest(a.state), false);
});

test("no handle or no age answer comes before the parent step", () => {
  assert.equal(eligibilityFor({ handle: null, ageBand: "13-15", deviceBlocked: false, parentRows: [], attestations: [standing], now }).state, "needs_handle");
  const noAge = eligibilityFor({ handle: "maya", ageBand: null, deviceBlocked: false, parentRows: [], attestations: [standing], now });
  assert.equal(noAge.state, "needs_age");
  assert.equal(canAttest(noAge.state), false);
});

test("parentStanding: the student and teacher answers side by side", () => {
  assert.deepEqual(parentStanding({ parentRows: [], attestations: [standing], now }), {
    student: "ready",
    teacher: "needs_parent",
    clearedBy: "attestation",
  });
  assert.deepEqual(parentStanding({ parentRows: [row("agreed")], attestations: [], now }), {
    student: "ready",
    teacher: "ready",
    clearedBy: "parent",
  });
});

test("the form has to be ticked, with the wording it showed", () => {
  assert.deepEqual(attestationInput({ confirmed: "yes", version: PARENT_ATTESTATION_VERSION }), {
    ok: true,
    version: PARENT_ATTESTATION_VERSION,
  });
  assert.deepEqual(attestationInput({ confirmed: true, version: ` ${PARENT_ATTESTATION_VERSION} ` }), {
    ok: true,
    version: PARENT_ATTESTATION_VERSION,
  });
  assert.deepEqual(attestationInput({ confirmed: "", version: PARENT_ATTESTATION_VERSION }), { ok: false, reason: "unticked" });
  assert.deepEqual(attestationInput({ confirmed: "on", version: PARENT_ATTESTATION_VERSION }), { ok: false, reason: "unticked" });
  assert.deepEqual(attestationInput({ confirmed: "yes", version: "2026-01-01" }), { ok: false, reason: "old_version" });
  assert.deepEqual(attestationInput({ confirmed: "yes", version: undefined }), { ok: false, reason: "old_version" });
});

test("the wording is plain and on file for the desk", () => {
  assert.equal(PARENT_ATTESTATION_WORDING[PARENT_ATTESTATION_VERSION], PARENT_ATTESTATION_TEXT);
  assert.match(PARENT_ATTESTATION_TEXT, /parent or guardian knows/);
  assert.match(PARENT_ATTESTATION_TEXT, /recorded and reviewed/);
  assert.doesNotMatch(PARENT_ATTESTATION_TEXT, /[\u2013\u2014]/);
});
