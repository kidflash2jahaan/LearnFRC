import type { ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { classesVisible } from "@/lib/classes/config";
import { COORDINATOR } from "@/lib/classes/coordinator";
import { verifyHoursLetter } from "@/lib/classes/letters";
import { hoursAndMinutes, longDate, shortDate } from "@/lib/classes/letter-rules";
import { Led } from "@/components/ui/led";

export const metadata: Metadata = {
  title: "Verify a letter",
  robots: { index: false, follow: false },
};

/**
 * /verify/[code]: the public check for an hours letter (classes-design.md
 * section 9.2 step 5). "Valid letter" with the letter's facts, "Withdrawn on
 * <date>", or "We can't find that letter". Rate-limited to 30 checks an hour
 * per address (verifyHoursLetter), and codes come from a 30-symbol alphabet,
 * 10 places long, so guessing one isn't practical.
 *
 * A signed letter keeps verifying even if classes are switched off later,
 * since a school may check it months after it was handed in. Anything else
 * answers 404 while classes are hidden, so nothing about classes shows on
 * the site before launch (section 1). Calling headers() for the rate limit
 * makes the route dynamic.
 */

// the page's one column, on the wrap's left edge
function Frame({ children }: { children: ReactNode }) {
  return (
    <section className="wrap page">
      <div className="max-w-[46rem]">{children}</div>
    </section>
  );
}

// one fact the letter should say
function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="label">{label}</p>
      <p className="mt-1 break-words font-medium leading-snug">{children}</p>
    </div>
  );
}

// the letter's state, as an LED and a word
function Status({ tone, children }: { tone: "go" | "stop"; children: ReactNode }) {
  return (
    <span className={tone === "go" ? "chip chip--go" : "chip chip--stop"}>
      <Led on tone={tone} size="sm" />
      {children}
    </span>
  );
}

export default async function VerifyLetterPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const result = await verifyHoursLetter(code);

  if ((result.state === "not_found" || result.state === "rate_limited") && !(await classesVisible())) notFound();

  if (result.state === "rate_limited") {
    return (
      <Frame>
        <h1 className="h1">Too many checks from here</h1>
        <p className="lead mt-5">Try again in an hour. Each address can check 30 letters an hour.</p>
      </Frame>
    );
  }

  if (result.state === "not_found") {
    return (
      <Frame>
        <h1 className="h1">We can&rsquo;t find that letter</h1>
        <p className="lead mt-5 max-w-[56ch]">
          Check the code against the one printed at the bottom of the letter. It looks like LF-XXXXX-XXXXX.
        </p>
      </Frame>
    );
  }

  if (result.state === "withdrawn") {
    return (
      <Frame>
        <div className="card">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="label">Letter {result.code}</p>
            <Status tone="stop">Withdrawn</Status>
          </div>
          <h1 className="h2 mt-4">Withdrawn on {longDate(result.revokedOn)}</h1>
          <p className="mt-3 text-muted">
            LearnFRC withdrew this letter, so it isn&rsquo;t valid any more. Don&rsquo;t count the hours it lists.
          </p>
        </div>
      </Frame>
    );
  }

  const l = result.letter;
  return (
    <Frame>
      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="label">Letter {l.code}</p>
          <Status tone="go">Valid</Status>
        </div>
        <h1 className="h2 mt-4">Valid letter</h1>
        <p className="mt-3 max-w-[56ch] text-muted">
          LearnFRC issued this letter, and it hasn&rsquo;t been withdrawn. The facts below are what it should say.
        </p>

        <div className="mt-6 grid gap-x-8 gap-y-5 border-t border-line pt-6 sm:grid-cols-2">
          <Fact label="Name">{l.letterName}</Fact>
          <Fact label="Issued">{longDate(l.issuedOn)}</Fact>
          <Fact label="Period">
            {longDate(l.start)} to {longDate(l.end)}
          </Fact>
          <Fact label="Teaching time">
            {hoursAndMinutes(l.totalMinutes)}, {l.classCount} {l.classCount === 1 ? "class" : "classes"}
          </Fact>
          <Fact label="Signed by">
            {l.coordinatorName}, {COORDINATOR.letterTitle}
          </Fact>
          <Fact label="Contact">
            <a href={`mailto:${l.coordinatorEmail}`} className="link">
              {l.coordinatorEmail}
            </a>
          </Fact>
        </div>

        <div className="scroll-x mt-8">
          <table className="table min-w-[30rem]">
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Class</th>
                <th scope="col">Topic</th>
                <th scope="col" className="num-col">
                  Minutes
                </th>
              </tr>
            </thead>
            <tbody>
              {l.classes.map((c) => (
                <tr key={c.classId}>
                  <td className="whitespace-nowrap">{shortDate(c.date)}</td>
                  <td>{c.title}</td>
                  <td className="text-muted">{c.topic ?? "General"}</td>
                  <td className="num-col">{c.minutes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <p className="small mt-6 max-w-[60ch]">
        Minutes count only while the teacher was teaching and at least one student was in the room, for classes
        LearnFRC recorded, reviewed and approved.{" "}
        <Link href="/classes" className="link">
          About LearnFRC classes
        </Link>
        .
      </p>
    </Frame>
  );
}
