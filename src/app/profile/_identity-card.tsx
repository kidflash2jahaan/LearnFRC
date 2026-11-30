import type { ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { EnterTitle } from "@/components/motion/primitives";

/**
 * The profile header: who this is, in the page's hero. The page's `h1` lives
 * here, because on this page the person IS the heading, and it rises once on
 * load (the page wraps this in `.enter`).
 *
 * The figures sit beside it in a frame at 1024+, three across, each a `.num`
 * over a `.label`: level, XP and lessons. Nothing counts up; they are facts.
 *
 * Server Component.
 */
export function IdentityCard({
  displayName,
  handle,
  avatarSeed,
  roleLabel,
  teamNumber,
  joinedLabel,
  bio,
  level,
  xp,
  lessonsCompleted,
  actions,
}: {
  displayName: string;
  handle: string;
  avatarSeed?: string;
  roleLabel: string;
  teamNumber: number | null;
  joinedLabel: string;
  bio: string | null;
  level: number;
  xp: number;
  lessonsCompleted: number;
  /** The page's buttons, under the bio. */
  actions?: ReactNode;
}) {
  const figures = [
    { value: level.toLocaleString(), unit: "Level" },
    { value: xp.toLocaleString(), unit: "XP" },
    {
      value: lessonsCompleted.toLocaleString(),
      unit: lessonsCompleted === 1 ? "Lesson cleared" : "Lessons cleared",
    },
  ];

  return (
    <div className="g12 items-start">
      <div className="col-span-12 lg:col-span-7">
        {/* The avatar sits over the name on a phone, so a long username
            gets the whole line instead of breaking mid-word. */}
        <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
          <Avatar
            name={displayName}
            seed={avatarSeed}
            className="h-20 w-20 shrink-0 text-[24px] max-sm:h-16 max-sm:w-16 max-sm:text-[20px]"
          />
          <div className="w-full min-w-0 sm:w-auto sm:flex-1">
            <EnterTitle className="h2 [overflow-wrap:anywhere]">{displayName}</EnterTitle>
            <p className="small mt-1.5">@{handle}</p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-2" data-enter-item="1">
          <span className="chip">{roleLabel}</span>
          {teamNumber != null && <span className="chip">Team {teamNumber}</span>}
          <span className="chip">Joined {joinedLabel}</span>
        </div>

        {bio && (
          <p className="mt-5 max-w-[54ch] text-muted" data-enter-item="2">
            {bio}
          </p>
        )}

        {actions ? (
          <div className="mt-8" data-enter-item="3">
            {actions}
          </div>
        ) : null}
      </div>

      <div className="col-span-12 mt-10 lg:col-span-5 lg:col-start-8 lg:mt-0" data-enter-media>
        <dl className="frame grid grid-cols-3">
          {figures.map((f, i) => (
            <div
              key={f.unit}
              // justify-end is the top in a reversed column, so the three
              // figures line up even when "Lessons cleared" wraps.
              className={`flex min-w-0 flex-col-reverse justify-end px-4 py-6 sm:px-6 ${i > 0 ? "border-l border-line" : ""}`}
            >
              <dt className="label mt-2.5">{f.unit}</dt>
              <dd className="num text-[clamp(26px,3.2vw,42px)]">{f.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
