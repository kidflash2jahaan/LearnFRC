import { test } from "node:test";
import assert from "node:assert/strict";
import { readTeachDraft } from "./teach-draft-read.ts";

test("a short-form draft restores every field it saved", () => {
  const d = readTeachDraft({
    savedAt: "2026-12-01T10:00:00Z",
    fields: {
      fullSeason: "yes",
      seasons: [{ year: "2026", earlier: "", team: "5835", events: "Orange County Regional" }],
      frcRoles: ["electrical", "programming"],
      otherPrograms: "FLL",
      teachingIdea: "how a CAN bus works",
      teachingSample: "Think about a group chat.",
      scenarioSafety: "I keep it in the class chat.",
      codeQuestions: "",
    },
  });
  assert.deepEqual(d, {
    fullSeason: "yes",
    seasons: [{ year: "2026", earlier: "", team: "5835", events: "Orange County Regional" }],
    frcRoles: ["electrical", "programming"],
    otherPrograms: "FLL",
    teachingIdea: "how a CAN bus works",
    teachingSample: "Think about a group chat.",
    scenarioSafety: "I keep it in the class chat.",
    codeQuestions: "",
  });
});

test("a draft from the longer form keeps what the short form asks and drops the rest", () => {
  const d = readTeachDraft({
    savedAt: "2026-11-20T10:00:00Z",
    fields: {
      fullSeason: "yes",
      seasons: [{ year: "earlier", earlier: "2012", team: "254", events: "Silicon Valley Regional" }],
      frcRoles: ["cad", "astronaut"],
      experience: "I wired the robot.",
      otherPrograms: "",
      topicIds: ["0b8f8d4e-5a7c-4b5e-9d1a-2f3c4d5e6f70"],
      sampleLessonId: "1c9e8d4e-5a7c-4b5e-9d1a-2f3c4d5e6f71",
      teachingSample: "An explanation about one lesson.",
      samplePlan: "A class plan.",
      scenarioSafety: "I say no to Discord.",
      scenarioTeaching: "I say I don't know.",
      motivation: "Hours.",
      teachOften: "weekly",
      availability: "evenings",
      codeQuestions: "none",
    },
  });
  assert.deepEqual(d, {
    fullSeason: "yes",
    seasons: [{ year: "earlier", earlier: "2012", team: "254", events: "Silicon Valley Regional" }],
    frcRoles: ["cad"],
    otherPrograms: "",
    teachingSample: "An explanation about one lesson.",
    scenarioSafety: "I say no to Discord.",
    codeQuestions: "none",
  });
  for (const gone of ["experience", "topicIds", "sampleLessonId", "samplePlan", "scenarioTeaching", "motivation", "teachOften", "availability"])
    assert.equal(d && gone in d, false, gone);
});

test("anything malformed is left out, and nothing throws", () => {
  for (const raw of [null, undefined, "", "draft", 42, [], { fields: null }, { fields: "x" }, { fields: [] }, {}])
    assert.equal(readTeachDraft(raw), null, JSON.stringify(raw));
  const d = readTeachDraft({
    fields: {
      fullSeason: "maybe",
      seasons: [null, "2026", { year: 2026, team: 5835, events: ["x"] }],
      frcRoles: "electrical",
      teachingIdea: 7,
      teachingSample: { text: "hi" },
      scenarioSafety: null,
    },
  });
  assert.deepEqual(d, {
    seasons: [
      { year: "", earlier: "", team: "", events: "" },
      { year: "", earlier: "", team: "", events: "" },
      { year: "", earlier: "", team: "", events: "" },
    ],
  });
});

test("long values and extra season rows are cut", () => {
  const rows = Array.from({ length: 8 }, (_, i) => ({ year: String(2018 + i), earlier: "", team: "1", events: "x".repeat(400) }));
  const d = readTeachDraft({ fields: { seasons: rows, teachingSample: "w ".repeat(4000) } });
  assert.equal(d?.seasons?.length, 5);
  assert.equal(d?.seasons?.[0].events.length, 300);
  assert.equal(d?.teachingSample?.length, 5000);
});
