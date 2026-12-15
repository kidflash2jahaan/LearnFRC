import { test } from "node:test";
import assert from "node:assert/strict";
import { APP_PATHS, PATHS, isLessonPath, stepHref } from "./paths-data.ts";

test("the app only gets paths whose steps are whole departments", () => {
  for (const p of APP_PATHS) {
    for (const s of p.steps) assert.equal(s.lessonHref, undefined, `${p.slug}: ${s.label}`);
  }
  // every department path still goes to the app
  assert.deepEqual(
    APP_PATHS.map((p) => p.slug),
    PATHS.filter((p) => p.steps.every((s) => !s.lessonHref)).map((p) => p.slug),
  );
});

test("lesson steps link to a lesson inside their own department", () => {
  for (const p of PATHS.filter(isLessonPath)) {
    for (const s of p.steps) {
      assert.match(stepHref(s), new RegExp(`^/guides/${s.deptSlug}/[a-z0-9-]+/[a-z0-9-]+$`), s.label);
    }
  }
});
