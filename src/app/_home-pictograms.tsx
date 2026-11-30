import type { ReactNode } from "react";
import s from "./_home.module.css";

/**
 * A pictogram per department, drawn for the job: a stroke icon with one
 * green part that springs when its tile is hovered. Keyed by department
 * slug; an unknown slug draws nothing.
 */
export function Pictogram({ slug }: { slug: string }) {
  const art = ART[slug];
  if (!art) return null;
  return (
    <svg className={s.pg} viewBox="0 0 40 40" aria-hidden="true">
      {art}
    </svg>
  );
}

const ART: Record<string, ReactNode> = {
  // a robot on a podium
  "getting-started": (
    <>
      <path d="M14 25V12h12v13" />
      <path d="M17.5 12V7.5h5V12" />
      <circle cx="20" cy="18.5" r="2.4" />
      <rect className={s.go} x="6" y="25" width="28" height="8.5" rx="3" />
    </>
  ),
  // a wrench and a hex nut
  "mechanical-build": (
    <>
      <path d="M24.6 7.6a6.6 6.6 0 0 0-6.1 9.1L8.4 26.8a2.7 2.7 0 0 0 3.8 3.8l10.1-10.1a6.6 6.6 0 0 0 9.1-6.1l-4.1 4.1-3.7-1.1-1.1-3.7z" />
      <path className={s.go} d="M30 24.2l3.6 2.1v4.2L30 32.6l-3.6-2.1v-4.2z" />
    </>
  ),
  // a part in isometric
  "cad-design": (
    <>
      <path d="M8 13.2v13.6L20 34l12-7.2V13.2" />
      <path d="M20 20.4V34" />
      <path className={s.go} d="M20 6l12 7.2-12 7.2-12-7.2z" />
    </>
  ),
  // a terminal prompt
  "programming-software": (
    <>
      <rect x="5" y="8" width="30" height="24" rx="4" />
      <path d="M5 14h30" />
      <path d="M11.5 19.5 15.5 23l-4 3.5" />
      <rect className={s.go} x="18.5" y="24.6" width="9" height="2.8" rx="1.4" />
    </>
  ),
  // an FRC battery
  "electrical-wiring": (
    <>
      <rect x="6" y="12" width="28" height="20" rx="3" />
      <path d="M11 12V8.5h5V12M24 12V8.5h5V12" />
      <path d="M26.2 24.5h4.6M28.5 22.2v4.6" />
      <rect className={s.go} x="10" y="21" width="11" height="7" rx="1.6" />
    </>
  ),
  // a stack of coins
  "business-operations": (
    <>
      <path d="M9 12v6c0 2.2 4.9 4 11 4s11-1.8 11-4v-6" />
      <path d="M9 18v6c0 2.2 4.9 4 11 4s11-1.8 11-4v-6" />
      <path d="M9 24v4c0 2.2 4.9 4 11 4s11-1.8 11-4v-4" />
      <ellipse className={s.go} cx="20" cy="12" rx="11" ry="4" />
    </>
  ),
  // a camera
  "media-outreach": (
    <>
      <path d="M9 14h4l2.4-4h9.2L27 14h4a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V17a3 3 0 0 1 3-3z" />
      <circle cx="20" cy="23" r="6.2" />
      <circle className={s.go} cx="20" cy="23" r="2.8" />
    </>
  ),
  // a medal on a ribbon
  "impact-award": (
    <>
      <path d="M14 5.5l5 11M26 5.5l-5 11" />
      <circle cx="20" cy="25" r="9" />
      <circle className={s.go} cx="20" cy="25" r="4.6" />
    </>
  ),
  // a scouting clipboard
  "scouting-strategy": (
    <>
      <rect x="9" y="8" width="22" height="27" rx="3" />
      <rect className={s.paper} x="15" y="5" width="10" height="6" rx="2" />
      <path className={s.goLine} d="M13.8 19.5l2.6 2.6 4.8-5.2" />
      <path d="M24 20h3.2M13.8 28h13.4" />
    </>
  ),
  // a gamepad
  "drive-team": (
    <>
      <path d="M13 13h14c4.2 0 6.6 3.2 7.3 7.6l1 6.4c.5 3.1-2.9 5-5.1 2.8L27 26H13l-3.2 3.8c-2.2 2.2-5.6.3-5.1-2.8l1-6.4C6.4 16.2 8.8 13 13 13z" />
      <path d="M13 17.2v6.2M9.9 20.3h6.2" />
      <circle cx="30.5" cy="22.2" r="1.9" />
      <circle className={s.go} cx="27" cy="18.6" r="2.1" />
    </>
  ),
  // safety glasses
  safety: (
    <>
      <path d="M4 16h32" />
      <path d="M4.5 16 3 12M35.5 16 37 12" />
      <path d="M17 18.6c1.8-1.3 4.2-1.3 6 0" />
      <path className={s.go} d="M6 16h11v4.6a5.5 5.5 0 0 1-11 0zM23 16h11v4.6a5.5 5.5 0 0 1-11 0z" />
    </>
  ),
};
