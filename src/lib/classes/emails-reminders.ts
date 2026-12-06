import "server-only";
import { classUrl, CLASS_LIMITS, SITE_URL } from "@/lib/classes/config";
import { classEmailHtml, emailListHtml, escapeHtml, type ClassMail } from "@/lib/classes/emails";
import { enrollEmailsOn } from "@/lib/classes/emails-enroll";
import { pacificTimeWritten, type ReminderKind } from "@/lib/classes/reminder-rules";
import { SWEEP_RULES } from "@/lib/classes/sweep-rules";
import { emailSubheadingHtml } from "@/lib/email";

/**
 * The class reminders: 24 hours and 1 hour before a class starts, one copy
 * for each enrolled student and one for the teacher (reminders.ts sends them
 * from the sweep; reminder-rules.ts decides when).
 *
 * The same rules as the enrollment emails (emails-enroll.ts): plain values,
 * all escaped, nothing a student wrote, no handles, each person their own
 * message, the sendEmail default reply-to and sender. Class logistics, so
 * like the confirmation they don't depend on the lifecycle email opt-in.
 *
 * The text depends only on the class and the kind, never on the moment it's
 * sent (no "in 40 minutes"), so a retry is the same message and Resend's
 * idempotency key can match it.
 *
 * The times the teacher is told are the real rules: the room opens for them
 * CLASS_LIMITS.teacherEarlyJoinMinutes before the start, students may come in
 * CLASS_LIMITS.studentEarlyJoinMinutes early but wait for the teacher, and the
 * sweep ends a class whose teacher isn't in SWEEP_RULES.teacherGoneMs after
 * the start (sweep-rules.ts, rule 4).
 */

/**
 * Whether reminders go out: CLASSES_ENROLL_EMAILS=1, the enrollment
 * confirmations' flag. Both are class logistics mail that waits for Resend
 * Pro (decision 6), so one flag turns them on and off together.
 */
export function reminderEmailsOn(): boolean {
  return enrollEmailsOn();
}

const TEACHER_EARLY = CLASS_LIMITS.teacherEarlyJoinMinutes;
const STUDENT_EARLY = CLASS_LIMITS.studentEarlyJoinMinutes;
const NO_TEACHER_MINUTES = SWEEP_RULES.teacherGoneMs / 60_000;

const teachingUrl = () => `${SITE_URL}/classes/teaching`;

function lengthText(minutes: number): string {
  if (minutes < 60) return `${minutes} minutes`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h} hour${h === 1 ? "" : "s"}${m ? ` ${m} minutes` : ""}`;
}

export type ReminderClass = {
  classId: string;
  title: string;
  startsAt: string;
  durationMinutes: number;
};

const list = (items: string[]) => emailListHtml(items.map(escapeHtml));

/** To one enrolled student. */
export function studentReminderEmail(input: ReminderClass, kind: ReminderKind, to: string): ClassMail {
  const rows = [
    { label: "Class", value: input.title },
    { label: "When", value: pacificTimeWritten(input.startsAt) },
    { label: "Length", value: lengthText(input.durationMinutes) },
  ];
  const leave = "Can't make it? Leave the class from its page so someone else can have the seat.";
  if (kind === "24h") {
    return {
      to,
      subject: `Class reminder: ${input.title}`,
      html: classEmailHtml({
        heading: "Your live class is coming up",
        intro: "You're signed up for a live class on LearnFRC. Here's when it is and how to get ready.",
        rows,
        bodyHtml:
          emailSubheadingHtml("Before the class", 20) +
          list([
            "Open the class page and check it says you're in. If it asks you to finish a step first, do it today so you're not stuck at the start.",
            "Use a computer or phone with sound. Your mic starts muted and your camera stays off.",
            `The room opens ${STUDENT_EARLY} minutes before the start. Join from the class page.`,
          ]),
        buttons: [{ text: "Open the class page", url: classUrl(input.classId) }],
        note: `${leave} You got this because you signed up for this class on LearnFRC.`,
      }),
    };
  }
  return {
    to,
    subject: `Starting soon: ${input.title}`,
    html: classEmailHtml({
      heading: "Your live class starts soon",
      intro: `The room opens ${STUDENT_EARLY} minutes before the start. Join from the class page on learnfrc.com. Your mic starts muted and your camera stays off.`,
      rows,
      buttons: [{ text: "Open the class page", url: classUrl(input.classId) }],
      note: `${leave} You got this because you signed up for this class on LearnFRC.`,
    }),
  };
}

/** To the class's teacher. */
export function teacherReminderEmail(input: ReminderClass, kind: ReminderKind, to: string): ClassMail {
  const rows = [
    { label: "Class", value: input.title },
    { label: "When", value: pacificTimeWritten(input.startsAt) },
    { label: "Length", value: lengthText(input.durationMinutes) },
  ];
  const early = [
    `The room opens for you ${TEACHER_EARLY} minutes before the start. Get in early so you're settled before anyone arrives.`,
    `Students can come in ${STUDENT_EARLY} minutes early, but they wait until you're in the room.`,
    `If you're not in the room ${NO_TEACHER_MINUTES} minutes after the start, the class ends for everyone.`,
  ];
  if (kind === "24h") {
    return {
      to,
      subject: `You're teaching soon: ${input.title}`,
      html: classEmailHtml({
        heading: "Your live class is coming up",
        intro: "A reminder about the class you scheduled on LearnFRC.",
        rows,
        bodyHtml:
          emailSubheadingHtml("On the day", 20) +
          list([...early, "Say the recording notice out loud when the class starts."]) +
          `<p style="margin:0 0 16px">${escapeHtml(
            "Your teaching page shows how many signed up. Can't make it? Cancel the class there so nobody waits for you."
          )}</p>`,
        buttons: [
          { text: "Open the class page", url: classUrl(input.classId) },
          { text: "Your teaching page", url: teachingUrl(), tone: "plain" },
        ],
        note: "You got this because you're teaching this class on LearnFRC.",
      }),
    };
  }
  return {
    to,
    subject: `Be in the room early: ${input.title}`,
    html: classEmailHtml({
      heading: "Your class starts soon. Be in the room early.",
      rows,
      bodyHtml: list([...early, "Say the recording notice out loud when the class starts."]),
      buttons: [
        { text: "Open the class page", url: classUrl(input.classId) },
        { text: "Your teaching page", url: teachingUrl(), tone: "plain" },
      ],
      note: "Can't make it after all? Cancel the class from your teaching page so nobody waits for you.",
    }),
  };
}
