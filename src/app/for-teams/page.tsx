import type { Metadata } from "next";
import Link from "next/link";
import { getDepartments, getOverviewStats } from "@/lib/queries";
import { EnterTitle } from "@/components/motion/primitives";
import { Still } from "@/components/ui/still";
import { Arrow } from "@/components/ui/icons";
import { OnboardingStrip, type OnboardingStep } from "./_onboarding-rail";
import { RosterSheet } from "./_team-panel";

export const metadata: Metadata = {
  title: "LearnFRC for Teams: free onboarding curriculum for FRC teams",
  description:
    "Onboard your whole FRC team with a ready-made curriculum across every department. Everyone who signs up with your team number is grouped automatically, and you can all see each other's progress. Free.",
  alternates: { canonical: "/for-teams" },
};

const STEPS: OnboardingStep[] = [
  {
    title: "Everyone types the same team number",
    body: "When your members sign up, they enter your FRC team number. That's the whole step. There's no code to hand out and nothing to set up first.",
    out: "Setup: none",
  },
  {
    title: "The roster builds itself",
    body: "Anyone on that number is grouped with the rest of you straight away, and a member who joins in week four shows up the moment they finish signing up.",
    out: "Invites to send: none",
  },
  {
    title: "You can all see who has done what",
    body: "Lessons completed, XP and recent activity, for every member. Mentors use it to find who is trained on the mechanism, and who hasn't started.",
    out: "Visible to: your team",
  },
];

/**
 * What a team gets out of this, in the order a mentor cares about it.
 * Takes the counts rather than baking them in, so the pitch cannot quote a
 * catalogue size the site no longer has.
 */
const offerFor = (
  lessons: number,
  depts: number
): { title: string; body: string }[] => [
  {
    title: "A curriculum that already exists",
    body: `${lessons > 0 ? `${lessons.toLocaleString()} lessons` : "Lessons"}${depts > 0 ? ` across all ${depts} departments` : ""}, AI-assisted drafts checked by hand. Nobody on your team has to rebuild rookie training from scratch in January again.`,
  },
  {
    title: "A quiz at the end of every lesson",
    body: "Clear every quiz in a department and it issues a certificate for that department. That's the part mentors actually use: real proof of who is trained on what.",
  },
  {
    title: "Free, with no seat count",
    body: "No ads, no paywall, no per-member pricing, and no upgrade waiting at the fifteenth member. Built by a high-school student, for the teams around him.",
  },
];

/**
 * /for-teams is the handout you give a mentor.
 *
 * The reader is deciding whether to put thirty rookies on this in January,
 * so the page argues in the order they decide in: what it costs to set up
 * (nothing), what it looks like once it's running (the roster), what their
 * team gets, and where to point new members on day one. Then the one step.
 *
 * Server Component. Same catalogue fetches as before.
 */
export default async function ForTeamsPage() {
  const { lessonCount, deptCount } = await getOverviewStats().catch(() => ({
    lessonCount: 0,
    deptCount: 0,
  }));
  const OFFER = offerFor(lessonCount, deptCount);
  const departments = await getDepartments().catch(() => []);
  const track = departments.slice(0, 6);

  return (
    <>
      {/* ===================== HERO ===================== */}
      <section className="enter wrap g12 items-center gap-y-10 pb-[clamp(64px,8vw,112px)] pt-[clamp(32px,4vw,56px)]">
        <div className="col-span-7 max-lg:col-span-12">
          <EnterTitle className="h1 max-w-[18ch]">
            {"Your team already has a curriculum. It just hasn\u2019t been written down."}
          </EnterTitle>
          <p className="lead mt-6" data-enter-item="1">
            Every job on an FRC team is in here, in order, with a quiz at the end of each lesson.
            Members who sign up with your team number are grouped together, so you can see who
            has actually done it.
          </p>
          <div className="mt-10 flex flex-wrap gap-3" data-enter-item="2">
            <Link href="/teams" className="btn btn--go max-sm:w-full">
              Go to your team
              <Arrow />
            </Link>
            <Link href="/guides" className="btn btn--line max-sm:w-full">
              Browse the curriculum
            </Link>
          </div>
        </div>
        <div className="col-span-5 col-start-8 max-lg:col-span-12 max-lg:col-start-1" data-enter-media>
          <div data-enter-photo>
            <Still
              name="robotOnField"
              ratio="4 / 3"
              sizes="(min-width: 1280px) 694px, (min-width: 1024px) 54vw, 134vw"
              preload
            />
          </div>
        </div>
      </section>

      {/* ===================== NO SETUP ===================== */}
      <section className="section pt-0" aria-labelledby="setup-h">
        <div className="wrap">
          <div className="sechead">
            <h2 className="h2" id="setup-h">
              There&rsquo;s no admin dashboard, because there&rsquo;s nothing to administer
            </h2>
            <p className="lead text-[18px]">
              No seats to buy, no invite codes to chase down, no roster to keep in a
              spreadsheet. Three things happen, and you only do the first one.
            </p>
          </div>
          <OnboardingStrip steps={STEPS} />
        </div>
      </section>

      {/* ===================== WHAT IT LOOKS LIKE =====================
          The offer as plain rows on the left, the day-one roster on the right. */}
      <section className="section pt-0" aria-labelledby="offer-h">
        <div className="wrap split">
          <div className="split__text">
            <h2 className="h2" id="offer-h">
              What your team gets out of it
            </h2>
            <dl className="mt-8 border-t border-line">
              {OFFER.map((item) => (
                <div key={item.title} className="border-b border-line py-5">
                  <dt className="h4">{item.title}</dt>
                  <dd className="mt-2 max-w-[56ch] text-[15.5px] leading-[1.55] text-muted">
                    {item.body}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="split__ui">
            <RosterSheet />
          </div>
        </div>
      </section>

      {/* ===================== WHERE TO POINT ROOKIES ===================== */}
      {track.length > 0 && (
        <section className="section pt-0" aria-labelledby="track-h">
          <div className="wrap split">
            <div className="split__text">
              <h2 className="h2" id="track-h">
                Hand a new member this list on day one
              </h2>
              <p className="lead mt-5">
                The first {track.length}{" "}
                departments, in catalogue order. It&rsquo;s the order that assumes nothing, so a
                rookie who works down it can be useful in the shop before they&rsquo;ve picked a
                job.
              </p>
            </div>
            <div className="split__ui">
              <ol className="rows">
                {track.map((dept) => (
                  <li key={dept.slug}>
                    <Link href={`/guides/${dept.slug}`}>
                      <span>{dept.name}</span>
                      {dept.lessonCount > 0 ? (
                        <span className="row-meta ml-auto">{dept.lessonCount} lessons</span>
                      ) : null}
                      <Arrow />
                    </Link>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>
      )}

      {/* ===================== THE ASK =====================
          The one dark band, spent on the single step a mentor has to take.
          The wide field is framed beside the words rather than full bleed:
          full bleed, its railing runs straight through the buttons. No
          bottom padding: the ink footer carries on under it. */}
      <section className="section band-night pb-0" aria-labelledby="ask-h" data-flush-foot>
        <div className="wrap split">
          <div className="split__text">
            <h2 className="h2" id="ask-h">
              Add your team number, then tell everyone else to
            </h2>
            <p className="lead mt-5">
              That&rsquo;s the entire setup, and it&rsquo;s free: no seats, no upgrade, no ads.
              Reading needs no account at all, so a rookie can start on the shop floor tonight
              and sign up later for the quizzes and the certificate.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/teams" className="btn btn--go max-sm:w-full">
                Go to your team
                <Arrow />
              </Link>
              <Link href="/paths" className="btn btn--night max-sm:w-full">
                Pick a path for them
              </Link>
            </div>
          </div>
          <div className="split__ui max-lg:mt-10">
            <Still
              name="fieldWide"
              ratio="4 / 3"
              focus="18% 80%"
              sizes="(min-width: 1280px) 694px, (min-width: 1024px) 54vw, 134vw"
            />
          </div>
        </div>
      </section>
    </>
  );
}
