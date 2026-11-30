import Link from "next/link";
import { cn } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";
import { Arrow } from "@/components/ui/icons";
import { BoardTabs } from "./_board-tabs";

/**
 * The dashboard's main frame, the day-one dashboard from the homepage made
 * real: your figures on the left, the leaderboard switch in the middle, and
 * the next certificate on the right. One frame, three cells, divided by 1px
 * lines; two cells and then one under 1024 and 768.
 *
 * Every figure is a real number from real data and is printed as a figure
 * (`.num` over `.label`). Zero is printed as zero: a new account sees 0 XP,
 * 0 badges, 0 of 11 certificates, and the boards say they're empty.
 *
 * Server Component, apart from the board switch, which holds the tab state.
 */

type Reading = {
  value: number;
  label: string;
  /** Printed small after the figure: "of 11". */
  of?: string;
  /** A second line under the label, e.g. the streak's XP multiplier. */
  note?: string;
};

export type NextCertificate = {
  slug: string;
  name: string;
  done: number;
  total: number;
};

export function ProgressLedger({
  level,
  levelPct,
  xpIntoLevel,
  xpToNext,
  nextLevel,
  xp,
  streak,
  xpMultiplier,
  lessonsCompleted,
  departmentsInProgress,
  departmentsCompleted,
  departmentsTotal,
  achievementsEarned,
  achievementsTotal,
  weekLessons,
  teamNumber,
  teamMembers,
  nextCertificate,
  className,
}: {
  level: number;
  /** 0-100 through the current level. */
  levelPct: number;
  xpIntoLevel: number;
  xpToNext: number;
  nextLevel: number;
  xp: number;
  streak: number;
  /** e.g. "1.4", printed as the streak's XP multiplier. */
  xpMultiplier: string;
  lessonsCompleted: number;
  departmentsInProgress: number;
  departmentsCompleted: number;
  departmentsTotal: number;
  achievementsEarned: number;
  achievementsTotal: number;
  weekLessons: number;
  teamNumber: number | null;
  teamMembers: number;
  /** The department closest to a certificate, or null when the catalogue is empty. */
  nextCertificate: NextCertificate | null;
  className?: string;
}) {
  const readings: Reading[] = [
    { value: xp, label: "XP" },
    { value: achievementsEarned, label: "Badges", of: `of ${achievementsTotal}` },
    { value: departmentsCompleted, label: "Certificates", of: `of ${departmentsTotal}` },
    { value: lessonsCompleted, label: lessonsCompleted === 1 ? "Lesson cleared" : "Lessons cleared" },
    {
      value: streak,
      label: streak === 1 ? "Day running" : "Days running",
      // The multiplier is the only reason the streak is worth printing, so it
      // is printed with it.
      note: streak > 1 ? `${xpMultiplier}x XP` : undefined,
    },
    { value: departmentsInProgress, label: "Departments open" },
  ];

  const cert = nextCertificate;
  const certPct = cert && cert.total > 0 ? Math.round((cert.done / cert.total) * 100) : 0;

  return (
    <section aria-labelledby="ledger-heading" className={cn("frame", className)}>
      <div className="frame__bar">
        <h2 id="ledger-heading" className="font-sans text-[13px] font-medium leading-[1.3] tracking-normal text-[var(--text)]">
          Your progress
        </h2>
        <span>Level {level}</span>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-[minmax(0,4fr)_minmax(0,5fr)_minmax(0,4fr)]">
        {/* ---- the figures, and the level under them ---- */}
        <div className="border-b border-line md:col-span-2 lg:col-span-1 lg:border-b-0">
          <dl className="grid grid-cols-3">
            {readings.map((r, i) => (
              <div
                key={r.label}
                // justify-end is the top in a reversed column: the figures in
                // a row line up even when one label wraps to two lines.
                className={cn(
                  "flex min-w-0 flex-col-reverse justify-end px-5 py-5",
                  i % 3 !== 0 && "border-l border-line",
                  i >= 3 && "border-t border-line"
                )}
              >
                {/* The label and its note sit in the <dt>; a <dl>'s grouping
                    <div> may hold only <dt> and <dd>. */}
                <dt className="label mt-2">
                  {r.label}
                  {r.note && <span className="block text-go-ink">{r.note}</span>}
                </dt>
                <dd className="num text-[clamp(26px,2.6vw,38px)]">
                  {r.value.toLocaleString()}
                  {r.of ? (
                    <span className="text-[15px] tracking-normal text-muted"> {r.of}</span>
                  ) : null}
                </dd>
              </div>
            ))}
          </dl>

          <div className="border-t border-line px-5 py-5">
            <p className="flex items-baseline justify-between gap-3">
              <span className="font-medium">Level {level}</span>
              <span className="label">
                {xpIntoLevel} of 100 XP
              </span>
            </p>
            <Progress
              className="mt-2.5"
              value={levelPct}
              label={`${xpIntoLevel} of 100 XP toward level ${nextLevel}`}
            />
            {/* The figure is printed beside the bar, always. */}
            <p className="small mt-2.5">
              {xpToNext} XP to level {nextLevel}
            </p>
          </div>
        </div>

        {/* ---- the boards ---- */}
        <div className="border-b border-line px-5 py-5 md:border-b-0 lg:border-l">
          <BoardTabs
            xp={xp}
            weekLessons={weekLessons}
            teamNumber={teamNumber}
            teamMembers={teamMembers}
          />
        </div>

        {/* ---- the next certificate ---- */}
        <div className="px-5 py-5 md:border-l md:border-line">
          <p className="flex items-baseline justify-between gap-3">
            <span className="font-medium">Certificates</span>
            <span className="label">
              {departmentsCompleted} of {departmentsTotal}
            </span>
          </p>

          {cert ? (
            <>
              <p className="mt-5 text-[15px]">
                Closest:{" "}
                <span className="font-medium">{cert.name}</span>
              </p>
              <Progress
                className="mt-2.5"
                value={certPct}
                label={`${cert.done} of ${cert.total} ${cert.name} lessons finished`}
              />
              <p className="label mt-2.5">
                {cert.done} of {cert.total} lessons
              </p>
              <p className="small mt-4">
                Finish every lesson in a department to earn its certificate.
                Every department has one.
              </p>
              <Link href={`/guides/${cert.slug}`} className="tlink mt-1 text-[15px]">
                <span>Open {cert.name}</span>
                <Arrow />
              </Link>
            </>
          ) : (
            <p className="small mt-4">
              Finish every lesson in a department to earn its certificate.
              Every department has one.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
