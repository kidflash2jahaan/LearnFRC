import Link from "next/link";
import { Led } from "@/components/ui/led";
import { Arrow } from "@/components/ui/icons";

/**
 * The first thing a zero-progress learner meets on the dashboard, when they
 * haven't answered the one question on /start yet.
 *
 * 45% of accounts never finish a single lesson, and the loss is entirely
 * upstream of the content: a new learner lands on a page built for someone with
 * a history and is handed 394 lessons across 11 departments with no default.
 * This replaces the choice with one action, and sets the come-back-tomorrow
 * expectation, which are the two things that move day-one retention.
 *
 * It genuinely is a sequence (read, quiz, return), so the steps are a lane:
 * one LED per step, the first one lit because it is where you start.
 *
 * Server Component. Nothing here has state.
 */

const STEPS = [
  {
    title: "Finish one lesson",
    body: "One topic, about five minutes. Nothing is gated, so you can read it on the shop floor.",
  },
  {
    title: "Pass the quiz",
    body: "It checks the thing that actually breaks robots, not the word you skimmed. Retakes are unlimited.",
  },
  {
    title: "Come back tomorrow",
    body: "One a day builds a streak, and a streak multiplies the XP every lesson pays out.",
  },
];

export function FirstRunGuide({
  href,
  lessonTitle,
  deptName,
}: {
  href: string;
  lessonTitle: string;
  deptName: string;
}) {
  return (
    <section aria-labelledby="first-run-heading" className="frame">
      <div className="frame__bar">
        <b>Your first five minutes</b>
        <span>3 steps</span>
      </div>

      <div className="frame__body grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          <h2 id="first-run-heading" className="h3 max-w-[22ch]">
            Read one lesson, pass its quiz, and the account starts keeping score
          </h2>
          <p className="mt-3 max-w-[48ch] text-muted">
            You don&rsquo;t have to pick a department to start. This one is a
            good first read.
          </p>

          <div className="mt-6">
            <Link href={href} className="btn btn--ink">
              Start with this one
              <Arrow />
            </Link>
            <p className="small mt-3">
              {lessonTitle}, {deptName}
            </p>
          </div>
        </div>

        <ol className="lane" aria-label="How it works">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <Led on={i === 0} />
              <span>
                <b>{s.title}</b>
                <small className="mt-0.5 max-w-[44ch]">{s.body}</small>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
