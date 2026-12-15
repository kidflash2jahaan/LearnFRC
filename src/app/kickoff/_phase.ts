/**
 * When the 2027 Kickoff broadcast runs, shared by the server page and the
 * client countdown (a "use client" file can't hand plain values to a server
 * component, so they live here).
 *
 * FIRST's Kickoff page and season calendar both give Saturday, January 9,
 * 2027, 12:00 p.m. ET, with the broadcast running to 1:30 p.m. ET.
 */

/** 12:00 p.m. EST on Jan 9, 2027 is 17:00 UTC. */
export const KICKOFF_START = Date.UTC(2027, 0, 9, 17, 0, 0);
/** The calendar lists the broadcast as 12:00 to 1:30 p.m. ET. */
export const KICKOFF_END = Date.UTC(2027, 0, 9, 18, 30, 0);

/** Before the broadcast, during it, or after it. */
export type KickoffPhase = "before" | "live" | "after";

// which phase a moment falls in
export function kickoffPhase(nowMs: number): KickoffPhase {
  if (nowMs < KICKOFF_START) return "before";
  return nowMs < KICKOFF_END ? "live" : "after";
}
