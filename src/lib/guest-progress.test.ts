import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SAVE_SHEET_AT,
  SAVE_SHEET_QUIET_DAYS,
  saveSheetDue,
} from "./guest-progress.ts";

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 14, 18);

test("the save sheet waits for the third guest lesson", () => {
  assert.equal(SAVE_SHEET_AT, 3);
  assert.equal(saveSheetDue(0, {}, NOW), false);
  assert.equal(saveSheetDue(2, {}, NOW), false);
  assert.equal(saveSheetDue(3, {}, NOW), true);
  assert.equal(saveSheetDue(12, {}, NOW), true);
  assert.equal(saveSheetDue(Number.NaN, {}, NOW), false);
});

test("once shown, it stays away for 14 days", () => {
  assert.equal(SAVE_SHEET_QUIET_DAYS, 14);
  assert.equal(saveSheetDue(4, { shownAt: NOW - 60_000 }, NOW), false);
  assert.equal(saveSheetDue(4, { shownAt: NOW - 13 * DAY }, NOW), false);
  assert.equal(saveSheetDue(4, { shownAt: NOW - 14 * DAY }, NOW), true);
});

test("a dismissal keeps it away for 14 days from the dismissal", () => {
  const shownAt = NOW - 20 * DAY;
  assert.equal(saveSheetDue(5, { shownAt, dismissedAt: NOW - 3 * DAY }, NOW), false);
  assert.equal(saveSheetDue(5, { shownAt, dismissedAt: NOW - 15 * DAY }, NOW), true);
});

test("a time in the future reads as recent, never as long ago", () => {
  assert.equal(saveSheetDue(5, { dismissedAt: NOW + 30 * DAY }, NOW), false);
});
