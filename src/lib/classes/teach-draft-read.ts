/**
 * Reading the teacher application's stored draft (teach-draft.ts has the key
 * and the deletes). Its own module so the sign-out button, which imports
 * teach-draft.ts on every page, doesn't pull in the form's rules. Pure: the
 * form on /apply/teach calls it after mount, and teach-draft-read.test.ts
 * runs it under `node --test`.
 */

import { FRC_ROLES, MAX_SEASONS } from "./teacher-rules.ts";

/** What a stored draft restores, field by field. A field that's left out keeps the form's own value. */
export type TeachDraftFields = {
  fullSeason?: "" | "yes" | "no";
  seasons?: { year: string; earlier: string; team: string; events: string }[];
  frcRoles?: string[];
  otherPrograms?: string;
  teachingIdea?: string;
  teachingSample?: string;
  scenarioSafety?: string;
  codeQuestions?: string;
};

/** The text fields a draft can restore. */
const DRAFT_TEXT = ["otherPrograms", "teachingIdea", "teachingSample", "scenarioSafety", "codeQuestions"] as const;

/**
 * Reads a stored draft (`{ savedAt, fields }`) without trusting it: anything
 * malformed is left out field by field, and so is anything the form doesn't
 * ask any more (an older draft's modules, lesson, class plan, second
 * situation, why, how often and availability). Never throws. Null when
 * there's no draft object at all.
 */
export function readTeachDraft(raw: unknown): TeachDraftFields | null {
  if (!raw || typeof raw !== "object") return null;
  const d = (raw as { fields?: unknown }).fields;
  if (!d || typeof d !== "object" || Array.isArray(d)) return null;
  const r = d as Record<string, unknown>;
  const s = (k: string, max = 5000) => (typeof r[k] === "string" ? (r[k] as string).slice(0, max) : undefined);
  const out: TeachDraftFields = {};
  const fullSeason = s("fullSeason");
  if (fullSeason === "yes" || fullSeason === "no" || fullSeason === "") out.fullSeason = fullSeason;
  if (Array.isArray(r.seasons) && r.seasons.length) {
    out.seasons = (r.seasons as unknown[]).slice(0, MAX_SEASONS).map((row) => {
      const o = (row && typeof row === "object" ? row : {}) as Record<string, unknown>;
      const t = (k: string) => (typeof o[k] === "string" ? (o[k] as string).slice(0, 300) : "");
      return { year: t("year"), earlier: t("earlier"), team: t("team"), events: t("events") };
    });
  }
  if (Array.isArray(r.frcRoles))
    out.frcRoles = (r.frcRoles as unknown[]).filter(
      (x): x is string => typeof x === "string" && FRC_ROLES.some((role) => role.id === x)
    );
  for (const k of DRAFT_TEXT) {
    const v = s(k);
    if (v !== undefined) out[k] = v;
  }
  return out;
}
