import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { classEligibility, eligibilitySentence, listUpcomingClasses } from "@/lib/app/classes";
import { getTeacher } from "@/lib/app/class-teachers";
import { classesConfigured, classesVisible } from "@/lib/classes/config";
import { PUBLIC_CONTACT_EMAIL } from "@/lib/email";
import { usernameStepHref } from "@/lib/usernames";
import { ClassCard } from "@/components/classes/class-card";
import { EnterTitle } from "@/components/motion/primitives";
import { EmptyState } from "@/components/ui/empty-state";
import { Led } from "@/components/ui/led";
import { Arrow } from "@/components/ui/icons";
import { ClassDayList } from "./_day-list";

export const metadata: Metadata = {
  title: "Live classes",
  description:
    "Free live online classes on LearnFRC lessons, taught by FRC students. 15 to 90 minutes, recorded on video and reviewed, with student cameras off and a filtered class chat.",
  alternates: { canonical: "/classes" },
};

/**
 * Live classes, the listing (classes-design.md section 11).
 *
 * Nothing here exists until both switches are on (classesVisible): the page
 * answers 404, like every other class route, so a trace of classes can't
 * reach the live site before launch.
 *
 * WHO TAUGHT IT. listUpcomingClasses (src/lib/app/classes.ts, the same
 * function the app's GET /api/app/classes calls) fills in the teacher's
 * @handle only for a signed-in viewer and drops classes taught by anyone
 * blocked either way. Signed out, every row says "Taught by an FRC student",
 * and the HTML carries no handle at all. Never a team number.
 *
 * TIMES. Rows and day headings are in Pacific time on the server and switch
 * to the reader's own zone after hydration (LocalTime, ClassDayList).
 *
 * Dynamic on purpose: while classes are hidden the page 404s before it reads
 * the session, so without this the build prerenders that 404 as a static
 * page, which would outlive the switch being turned on.
 */
export const dynamic = "force-dynamic";

async function viewerOf() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return user ?? null;
  } catch {
    return null;
  }
}

const FACTS: { label: string; text: string }[] = [
  {
    label: "Who teaches",
    text: "FRC students aged 13 to 17 who\u2019ve finished at least one full FRC season, on a LearnFRC lesson, a module or anything FRC.",
  },
  { label: "Cost", text: "Free. No ads, nothing to buy, the same as the lessons." },
  { label: "Length", text: "15 to 90 minutes, up to 15 students in each class." },
  {
    label: "Recorded",
    text: "Every class is recorded on video and transcribed, and LearnFRC reviews every one afterwards.",
  },
  { label: "Cameras", text: "Student cameras stay off and can't be turned on. Students can unmute to ask questions." },
  {
    label: "Chat",
    text: "One class chat, no private messages. It won't send links outside LearnFRC and the docs, @handles, emails, phone numbers or other apps' usernames.",
  },
  { label: "Names", text: "Everyone in a class sees each other's LearnFRC usernames. Visitors who aren't signed in never do." },
];

export default async function ClassesPage() {
  if (!(await classesVisible())) notFound();

  const viewer = await viewerOf();
  const [list, state, teacher] = await Promise.all([
    listUpcomingClasses({ viewer }),
    viewer ? classEligibility(viewer) : Promise.resolve(null),
    viewer ? getTeacher(viewer.id) : Promise.resolve(null),
  ]);
  const signedIn = !!viewer;
  const live = list.classes.filter((c) => c.status === "live");
  const upcoming = list.classes.filter((c) => c.status !== "live");
  const configured = classesConfigured();

  // A signed-in reader who can't sign up yet hears why once, here, with the
  // way forward, instead of finding out on a class page.
  const statusNote =
    state && state !== "ready" && state !== "hidden" && state !== "signed_out" ? eligibilitySentence(state) : null;
  const statusLink =
    state === "needs_handle"
      ? { href: usernameStepHref("/classes"), label: "Choose your username" }
      : state === "needs_age" || state === "needs_parent" || state === "waiting_parent"
        ? { href: "/classes/ready", label: "Get set up" }
        : null;

  return (
    <>
      {/* ===================== HERO =====================
          Type-led, no picture: the classes are the point. The h1 on columns
          1-7, the lead and buttons on 8-12, so the right half isn't empty. */}
      <section className="enter page">
        <div className="wrap herohead">
          <div className="herohead__title">
            <EnterTitle className="h1">Free live classes, taught by FRC students</EnterTitle>
          </div>
          <div className="herohead__body">
            <p className="lead mt-6" data-enter-item="1">
              Online classes on LearnFRC lessons, taught by students on FRC teams. Pick a class, sign up,
              and join from this site when it starts. There&rsquo;s no app to install.
            </p>

            {statusNote && (
              <div className="well mt-8 max-w-[56ch]" role="status" data-enter-item="2">
                <p className="text-[15px] leading-[1.5]">{statusNote}</p>
                {statusLink && (
                  <Link href={statusLink.href} className="btn btn--ink btn--sm mt-4">
                    {statusLink.label}
                    <Arrow />
                  </Link>
                )}
              </div>
            )}

            <div className="mt-10 flex flex-wrap gap-3" data-enter-item="3">
              <Link href="#upcoming" className="btn btn--go">
                See upcoming classes
                <Arrow />
              </Link>
              {teacher ? (
                <Link href="/classes/teaching" className="btn btn--line">
                  Your teaching page
                </Link>
              ) : (
                <Link href="/apply/teach" className="btn btn--line">
                  Apply to teach
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ===================== LIVE NOW ===================== */}
      {live.length > 0 && (
        <section aria-labelledby="live" className="section--tight">
          <div className="wrap">
            <div className="mb-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
              <h2 id="live" className="h2 flex items-center gap-4">
                <Led on pulse />
                Live now
              </h2>
              <p className="label">
                {live.length} {live.length === 1 ? "class" : "classes"} running
              </p>
            </div>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 max-sm:gap-3">
              {live.map((c) => (
                <ClassCard key={c.id} c={c} showTeacher={signedIn} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ===================== UPCOMING, BY DAY ===================== */}
      <section aria-labelledby="upcoming" className="section--tight">
        <div className="wrap">
          <div className="sechead">
            <h2 id="upcoming" className="h2">
              Upcoming classes
            </h2>
            <p className="lead">Grouped by day. Every time on this page is in your own time zone.</p>
          </div>

          {upcoming.length > 0 ? (
            // Full-width rows, like every other scanned list: the sechead
            // above spans the wrap, so the rows meet both of its edges.
            <ClassDayList classes={upcoming} showTeacher={signedIn} />
          ) : (
            // Full width too, so the box meets both edges of the sechead.
            <EmptyState
              title={configured ? "Nothing on the calendar yet" : "Classes open soon"}
              action={
                <Link href="/apply/teach" className="btn btn--line btn--sm">
                  Want to teach one?
                </Link>
              }
            >
              {configured
                ? "The first classes are being scheduled. Check back soon, or teach one yourself."
                : "The first ones are being set up now. Check back soon, or teach one yourself."}
            </EmptyState>
          )}
        </div>
      </section>

      {/* ===================== WHAT A CLASS IS ===================== */}
      <section aria-labelledby="what" className="section--tight">
        <div className="wrap split">
          <div className="split__text">
            <h2 id="what" className="h2">
              What a class is like
            </h2>
            <p className="lead mt-5">
              The same rules for every class, so you know what you&rsquo;re walking into before you sign up.
            </p>
          </div>
          <dl className="split__ui border-t border-line">
            {FACTS.map((f) => (
              <div
                key={f.label}
                className="grid gap-x-6 gap-y-1 border-b border-line py-4 sm:grid-cols-[minmax(0,8rem)_minmax(0,1fr)]"
              >
                <dt className="text-[15px] font-medium">{f.label}</dt>
                <dd className="text-[15px] leading-[1.55] text-muted">{f.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ===================== TEACH ===================== */}
      <section aria-labelledby="teach" className="section--tight">
        <div className="wrap">
          <div className="card grid gap-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-12">
            <div className="min-w-0">
              <h2 id="teach" className="h3">
                Teach a class
              </h2>
              <p className="mt-3 max-w-[64ch] text-[15px] leading-[1.6] text-muted">
                Teachers are FRC students aged 13 to 17 who&rsquo;ve finished at least one full FRC season. Once
                you&rsquo;re accepted, you schedule classes on any LearnFRC lesson or module, or general FRC
                classes, for up to 15 students each. Every class is recorded on video and reviewed, the first one included.
              </p>
            </div>
            <div className="shrink-0">
              {teacher ? (
                <Link href="/classes/teaching" className="btn btn--ink">
                  Your teaching page
                  <Arrow />
                </Link>
              ) : (
                <Link href="/apply/teach" className="btn btn--ink">
                  Apply to teach
                  <Arrow />
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ===================== QUESTIONS ===================== */}
      <section aria-labelledby="faq" className="section--tight">
        <div className="wrap split">
          <div className="split__text">
            <h2 id="faq" className="h2">
              Questions
            </h2>
          </div>
          <div className="split__ui grid gap-8">
            <div>
              <h3 className="h4">How do I join?</h3>
              {/* Neutral on purpose (design section 5): nothing before the
                  one-time question says what answer it's looking for. */}
              <p className="mt-2 text-[15px] leading-[1.6] text-muted">
                You need a free LearnFRC account with a username. The first time you sign up for a
                class, we ask one quick question, and you confirm a parent or guardian knows you&rsquo;re
                taking live classes. Teachers also need a parent or guardian&rsquo;s OK by email. Every
                lesson stays free to read either way.
              </p>
            </div>
            <div>
              <h3 className="h4">How do you keep classes safe?</h3>
              <p className="mt-2 text-[15px] leading-[1.6] text-muted">
                Every class is recorded on video and transcribed, and LearnFRC reviews every one
                afterwards, with help from an AI that writes notes on each class. Student cameras stay
                off, there&rsquo;s no private messaging, and the class chat blocks contact details. Anyone
                in a class can press Report, and LearnFRC&rsquo;s adult volunteer safety lead looks at
                anything flagged. Teachers can mute and remove people, and LearnFRC can end any class.
              </p>
            </div>
            <div>
              <h3 className="h4">I&rsquo;m a parent. What should I know?</h3>
              <p className="mt-2 text-[15px] leading-[1.6] text-muted">
                Before their first class, your teen confirms that you know they&rsquo;re taking live
                classes and that every class is recorded and reviewed. You only get an email from us if
                your teen wants to teach, and teachers can&rsquo;t schedule a class until you say OK. To
                close classes for your teen at any time, or to ask anything, write to{" "}
                {PUBLIC_CONTACT_EMAIL}. Recordings are deleted after 7 days unless there&rsquo;s a safety
                problem. The details are in the{" "}
                <Link href="/privacy#classes" className="link">
                  privacy policy
                </Link>
                .
              </p>
            </div>
            <div>
              <h3 className="h4">Can teachers get service hours?</h3>
              <p className="mt-2 text-[15px] leading-[1.6] text-muted">
                Teachers can ask for a letter listing their teaching time, signed by LearnFRC&rsquo;s
                volunteer coordinator. Only classes LearnFRC has reviewed and approved count. Check your
                school&rsquo;s rules first: some don&rsquo;t count online service, and some need a
                registered nonprofit or an adult at every session.
              </p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
