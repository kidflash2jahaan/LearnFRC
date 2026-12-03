import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  loadTeachingDesk,
  scheduleTopicOptions,
  type TeachingClass,
  type TeachingNext,
} from "@/lib/app/classes-teaching";
import { classesDevAllowSoon, classesVisible } from "@/lib/classes/config";
import { CLASS_LIMITS } from "@/lib/classes/constants";
import { TEACHER_CODE } from "@/lib/classes/notice";
import { PUBLIC_CONTACT_EMAIL } from "@/lib/email";
import { usernameStepHref } from "@/lib/usernames";
import { LocalTime } from "@/components/classes/local-time";
import { lengthLabel } from "@/components/classes/class-card";
import { BioContactLine } from "@/components/classes/bio-contact-line";
import { ScheduleForm } from "./_schedule-form";
import { CancelClassButton } from "./_cancel-class";
import { DropTeachDraft } from "@/app/apply/teach/_drop-draft";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Led } from "@/components/ui/led";
import { Arrow, Caret } from "@/components/ui/icons";

export const metadata: Metadata = {
  title: "Your classes",
  robots: { index: false, follow: false },
};

// Per teacher, and a 404 while classes are hidden: never prerendered, so the
// hidden 404 can't outlive the switch being turned on.
export const dynamic = "force-dynamic";

/**
 * The teacher's desk (classes-design.md section 11): schedule a class, see
 * who signed up for the upcoming ones and cancel them, the past ones with
 * their status and minutes, the total approved time, and the way to an
 * hours letter.
 *
 * Everything comes from loadTeachingDesk and scheduleClass in
 * src/lib/app/classes-teaching.ts. A first class is scheduled exactly like
 * any other: there's no host step and no smaller cap, and the copy never
 * promises a host.
 *
 * Signed out goes to sign-in and back. While classes are hidden it's a 404,
 * like every class route before launch.
 */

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

const STATUS_LABEL: Record<TeachingClass["status"], string> = {
  scheduled: "Scheduled",
  live: "Live now",
  ended: "Ended, waiting on review",
  in_review: "In review",
  approved: "Approved",
  rejected: "Not approved",
  canceled: "Canceled",
};

/** "3 hours 5 minutes" */
function hoursText(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} minute${m === 1 ? "" : "s"}`;
  return `${h} hour${h === 1 ? "" : "s"}${m ? ` ${m} minute${m === 1 ? "" : "s"}` : ""}`;
}

function minutesCell(c: TeachingClass): string {
  if (c.status === "approved") return `${c.creditedMinutes ?? 0} min`;
  if (c.status === "rejected" || c.status === "canceled") return "0";
  if (c.computedMinutes !== null) return `${c.computedMinutes} min, not final`;
  return "Not counted yet";
}

const NEXT_LINK: Record<Exclude<TeachingNext, null>, { href: string; label: string } | null> = {
  apply: { href: "/apply/teach", label: "Apply to teach" },
  ready: { href: "/classes/ready?next=%2Fclasses%2Fteaching", label: "Get set up" },
  username: { href: usernameStepHref("/classes/teaching"), label: "Choose your username" },
  contact: null,
};

export default async function TeachingPage() {
  if (!(await classesVisible())) notFound();
  const user = await viewerOf();
  if (!user) redirect("/login?next=/classes/teaching");

  const desk = await loadTeachingDesk(user);
  if (!desk.visible) notFound();
  const topics = desk.canSchedule.ok && desk.slotsLeft > 0 ? await scheduleTopicOptions() : [];
  const blocked = !desk.canSchedule.ok ? desk.canSchedule : null;
  const nextLink = blocked?.next ? NEXT_LINK[blocked.next] : null;

  return (
    <div className="wrap page">
      <div className="max-w-[920px]">
        <header>
          <h1 className="h1">Your classes</h1>
          <p className="lead mt-6">
            Schedule a general class or one on any LearnFRC lesson or module, for up to{" "}
            {CLASS_LIMITS.maxCapacity} students.
            Every class is recorded on video and reviewed afterwards, the first one included.
          </p>
        </header>

        {/* ---- can't schedule yet ---------------------------------------- */}
        {blocked && (
          <div className="card mt-10">
            <p className="flex items-center gap-3 text-[17px] font-medium">
              <Led />
              {desk.isTeacher ? "Not right now" : "Teachers only"}
            </p>
            <p className="mt-3 max-w-[58ch] text-[16px] leading-[1.6] text-muted">{blocked.reason}</p>
            {blocked.next === "contact" && (
              <p className="hint mt-3">Questions? Write to {PUBLIC_CONTACT_EMAIL}.</p>
            )}
            {nextLink && (
              <Link href={nextLink.href} className="btn btn--go mt-6">
                {nextLink.label}
                <Arrow />
              </Link>
            )}
          </div>
        )}

        {/* ---- the bio -----------------------------------------------------
            scheduleClass refuses a bio with contact details, and joinClass
            refuses the teacher too, so say so before the form. With classes
            coming up, say what it does to them: students wait for the teacher. */}
        {desk.isTeacher && desk.bioHasContact && (
          <div className="well mt-10 p-5" role="status">
            <p className="text-[15px] font-medium">Before you can schedule or teach a class</p>
            <p className="mt-2 max-w-[64ch] text-[15px] leading-[1.55]">
              <BioContactLine />
            </p>
            {desk.upcoming.length > 0 && (
              <p className="mt-2 max-w-[64ch] text-[15px] leading-[1.55]">
                Until you do, you can&rsquo;t open the room for your upcoming{" "}
                {desk.upcoming.length === 1 ? "class" : "classes"}, and your students can&rsquo;t get in without
                you.
              </p>
            )}
          </div>
        )}

        {/* ---- schedule -------------------------------------------------- */}
        {desk.canSchedule.ok && (
          <section aria-labelledby="schedule" className="frame mt-12">
            <div className="frame__bar">
              <h2 id="schedule" className="text-[15px] font-medium text-[var(--text)]">
                Schedule a class
              </h2>
              <span>
                {desk.slotsLeft} of {CLASS_LIMITS.maxUpcomingPerTeacher} upcoming slots open
              </span>
            </div>
            <div className="frame__body">
              {!desk.configured && (
                <p className="well mb-6" role="status">
                  Classes open soon. The video rooms aren&rsquo;t switched on yet, so scheduling will say so
                  when you send.
                </p>
              )}
              {desk.slotsLeft > 0 ? (
                <ScheduleForm topics={topics} allowSoon={classesDevAllowSoon()} />
              ) : (
                <p className="max-w-[60ch] text-[16px] leading-[1.6]">
                  You have {CLASS_LIMITS.maxUpcomingPerTeacher} upcoming classes, the most at once. Teach or
                  cancel one to schedule another.
                </p>
              )}
            </div>
          </section>
        )}

        {/* ---- upcoming -------------------------------------------------- */}
        {(desk.isTeacher || desk.upcoming.length > 0) && (
          <section aria-labelledby="upcoming" className="mt-16">
            <h2 id="upcoming" className="h2">
              Upcoming
            </h2>
            {desk.upcoming.length === 0 ? (
              <EmptyState title="Nothing scheduled yet" className="mt-6">
                Classes you schedule show up here with who signed up.
              </EmptyState>
            ) : (
              <ul className="mt-6 border-t border-line">
                {desk.upcoming.map((c) => (
                  <li
                    key={c.id}
                    className="grid gap-x-6 gap-y-3 border-b border-line py-5 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_auto]"
                  >
                    <div className="flex flex-col gap-1">
                      <LocalTime iso={c.startsAt} className="font-medium" />
                      <span className="label">{lengthLabel(c.durationMinutes)}</span>
                    </div>
                    <div className="flex min-w-0 flex-col gap-1.5">
                      <Link href={`/classes/${c.id}`} className="link link--ink self-start text-[17px]">
                        {c.title}
                      </Link>
                      <span className="small">{c.topicTitle ? `On ${c.topicTitle}` : "General class"}</span>
                      <span className="flex flex-wrap items-center gap-2 text-[14px] text-muted">
                        {c.enrolled} of {c.capacity} signed up
                        {c.status === "live" ? (
                          <Badge variant="go">
                            <Led on pulse size="sm" />
                            Live now
                          </Badge>
                        ) : null}
                      </span>
                    </div>
                    <div>{c.status === "scheduled" && <CancelClassButton classId={c.id} enrolled={c.enrolled} />}</div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {/* ---- past and totals ------------------------------------------- */}
        {(desk.isTeacher || desk.past.length > 0) && (
          <section aria-labelledby="past" className="mt-16">
            <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
              <h2 id="past" className="h2">
                Past classes
              </h2>
              <p className="label">
                {hoursText(desk.approvedMinutes)} approved over {desk.approvedCount}{" "}
                {desk.approvedCount === 1 ? "class" : "classes"}
              </p>
            </div>
            {desk.past.length === 0 ? (
              <EmptyState title="None yet" className="mt-6">
                Classes you&rsquo;ve taught show up here with their review status and minutes.
              </EmptyState>
            ) : (
              <div className="card card--flush mt-6">
                <div className="scroll-x">
                  <table className="table table--boxed">
                    <thead>
                      <tr>
                        <th scope="col">Date</th>
                        <th scope="col">Class</th>
                        <th scope="col">Status</th>
                        <th scope="col" className="num-col">
                          Minutes
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {desk.past.map((c) => (
                        <tr key={c.id}>
                          <td className="whitespace-nowrap">
                            <LocalTime iso={c.startsAt} />
                          </td>
                          <td>{c.title}</td>
                          <td>
                            <span className="inline-flex items-center gap-2 whitespace-nowrap">
                              <Led
                                on={c.status === "approved" || c.status === "rejected"}
                                tone={c.status === "rejected" ? "stop" : "go"}
                                size="sm"
                              />
                              {STATUS_LABEL[c.status]}
                            </span>
                          </td>
                          <td className="num-col whitespace-nowrap">{minutesCell(c)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="well mt-8 p-5">
              <p className="text-[15px] font-medium">Hours letters</p>
              <p className="mt-2 max-w-[64ch] text-[15px] leading-[1.55]">
                A letter lists your approved teaching time, signed by LearnFRC&rsquo;s volunteer coordinator.
                Check your school&rsquo;s rules first. Some schools don&rsquo;t count online service, some need a
                registered nonprofit, and some want an adult present at every session. Misreporting hours means
                removal from teaching and withdrawn letters.
              </p>
              {desk.isTeacher && (
                <Link href="/classes/teaching/letter" className="btn btn--ink btn--sm mt-4">
                  Get an hours letter
                  <Arrow />
                </Link>
              )}
            </div>
          </section>
        )}

        {/* ---- the code -------------------------------------------------- */}
        {desk.isTeacher && (
          <details className="group mt-16 border-t border-line pt-4">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-[var(--r-s)] text-[16px] font-medium [&::-webkit-details-marker]:hidden">
              The teacher code you agreed to
              <Caret className="transition-transform duration-200 ease-pit group-open:rotate-180" />
            </summary>
            <div className="prose mt-4">
              <ul>
                {TEACHER_CODE.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </div>
          </details>
        )}

        {/* A teacher's unsent application draft has no use any more. /apply/teach
            sends teachers here, so this is where it gets deleted. */}
        {desk.isTeacher ? <DropTeachDraft userId={user.id} /> : null}
      </div>
    </div>
  );
}
