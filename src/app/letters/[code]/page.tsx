import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { PrintButton } from "@/components/certificate/print-button";
import { ArrowBack } from "@/components/ui/icons";
import { InviteQr } from "@/components/team/invite-qr";
import { FIRST_DISCLAIMER } from "@/lib/applications";
import { SITE_URL, classesVisible } from "@/lib/classes/config";
import { COORDINATOR } from "@/lib/classes/coordinator";
import { getLetterForViewer } from "@/lib/classes/letters";
import {
  NOT_A_NONPROFIT,
  hoursAndMinutes,
  letterParagraphs,
  longDate,
  shortDate,
  verifyUrlFor,
  verifyUrlLabel,
} from "@/lib/classes/letter-rules";

export const metadata: Metadata = {
  // Never the code or the name: titles end up in browser history and tabs.
  title: "Hours letter",
  robots: { index: false, follow: false },
};

/**
 * /letters/[code]: a signed hours letter, ready to print on one page
 * (classes-design.md section 9.2 step 4), in the certificate page's
 * print style. Its teacher, the safety lead and super admins only
 * (getLetterForViewer); anyone else gets the same 404 as a code that
 * doesn't exist, so the page never says whether a letter is there.
 *
 * Signed out, it sends people to sign in and come back through their letters
 * page rather than this URL, so the code doesn't ride along in a login link.
 *
 * Issued letters stay readable even if classes are switched off later: a
 * teacher may need to print one again after handing it in.
 */

/** Only the letter prints, black on white, portrait, from the top of the sheet. */
const PRINT_CSS = `
@media print {
  body * { visibility: hidden !important; }
  #letter, #letter * { visibility: visible !important; }
  #letter {
    position: absolute;
    left: 0;
    top: 0;
    width: 100%;
    margin: 0 !important;
    padding: 0 !important;
    border: 0 !important;
    box-shadow: none !important;
    background: #ffffff !important;
    color: #000000 !important;
    font-size: 10pt;
    line-height: 1.38;
  }
  #letter .letter-table td, #letter .letter-table th { padding-top: 0.18rem; padding-bottom: 0.18rem; }
  #letter.letter-long { font-size: 9pt; }
  #letter.letter-long .letter-table { font-size: 8pt; }
  #letter, #letter * {
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
  @page { size: portrait; margin: 0.5in; }
}
`;

/** The wordmark, drawn in place (not a link) so the letter never waits on an image. */
function Mark() {
  return (
    <span className="wordmark min-h-0 text-[26px]" aria-hidden="true">
      <span className="wordmark__learn">learn</span>
      <span className="wordmark__frc">FRC</span>
    </span>
  );
}

export default async function LetterPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const { user } = await getSession();
  if (!user) {
    // While classes are hidden, a signed-out visitor gets a plain 404, so the
    // login link doesn't name a classes page before launch.
    if (!(await classesVisible())) notFound();
    redirect("/login?next=/classes/teaching/letter");
  }

  const found = await getLetterForViewer(user, code);
  if (!found) notFound();
  const { letter, viewer } = found;
  const withdrawn = letter.status === "revoked";

  const p = letterParagraphs({
    name: letter.letterName,
    start: letter.start,
    end: letter.end,
    classCount: letter.classCount,
    totalMinutes: letter.totalMinutes,
  });
  const verifyUrl = verifyUrlFor(SITE_URL, letter.code);
  const mailingAddress = process.env.MAILING_ADDRESS?.trim() || null;
  const long = letter.classes.length > 14;

  return (
    <section className="wrap page">
      <style>{PRINT_CSS}</style>

      <div className="max-w-[52rem]">
        {/* Chrome. Never printed. */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            href={viewer === "owner" ? "/classes/teaching/letter" : "/admin/classes/letters"}
            className="tlink nudge"
          >
            <ArrowBack />
            <span>{viewer === "owner" ? "Back to your letters" : "Back to the letters desk"}</span>
          </Link>
          {withdrawn ? null : <PrintButton />}
        </div>

        {withdrawn ? (
          <div className="well mb-6 print:hidden" role="status">
            <p className="font-medium text-stop">Withdrawn</p>
            <p className="mt-1">
              This letter was withdrawn on {longDate(letter.revokedOn ?? letter.issuedOn)}{" "}
              and isn&rsquo;t valid any more. Its verify page says so.
              {letter.revokedReason ? ` Why: ${letter.revokedReason}` : ""}
            </p>
          </div>
        ) : (
          <p className="small mb-5 print:hidden">
            It prints on one page. Choose &quot;save as PDF&quot; in the print window to keep a copy.
          </p>
        )}

        <article
          id="letter"
          className={`${long ? "letter-long " : ""}relative rounded-l border border-line bg-white px-[clamp(20px,4vw,48px)] py-[clamp(24px,4vw,44px)] text-[16px] leading-relaxed text-ink`}
        >
          {withdrawn ? (
            <p className="mb-5 rounded-m border border-stop px-3 py-2 text-center font-semibold text-stop">
              Withdrawn on {longDate(letter.revokedOn ?? letter.issuedOn)}: not valid
            </p>
          ) : null}

          <header className="flex flex-wrap items-start justify-between gap-4 border-b border-ink pb-4">
            <div>
              <Mark />
              <p className="mt-1 text-[13px] text-muted">learnfrc.com</p>
            </div>
            <p className="text-right">{longDate(letter.issuedOn)}</p>
          </header>

          <p className="mt-6">To whom it may concern,</p>
          <p className="mt-3">{p.confirms}</p>
          <p className="mt-3">{p.howChecked}</p>

          <table className="letter-table mt-5 w-full border-collapse text-[14.5px]" style={{ fontVariantNumeric: "tabular-nums" }}>
            <thead>
              <tr className="border-b border-ink text-left">
                <th scope="col" className="py-1.5 pr-3 font-semibold">
                  Date
                </th>
                <th scope="col" className="py-1.5 pr-3 font-semibold">
                  Class
                </th>
                <th scope="col" className="py-1.5 pr-3 font-semibold">
                  Topic
                </th>
                <th scope="col" className="py-1.5 text-right font-semibold">
                  Minutes
                </th>
              </tr>
            </thead>
            <tbody>
              {letter.classes.map((c) => (
                <tr key={c.classId} className="border-b border-line align-top">
                  <td className="whitespace-nowrap py-1.5 pr-3">{shortDate(c.date)}</td>
                  <td className="py-1.5 pr-3">{c.title}</td>
                  <td className="py-1.5 pr-3">{c.topic ?? ""}</td>
                  <td className="py-1.5 text-right">{c.minutes}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-ink">
                <td className="py-1.5 pr-3 font-semibold" colSpan={3}>
                  Total: {letter.classCount} {letter.classCount === 1 ? "class" : "classes"},{" "}
                  {hoursAndMinutes(letter.totalMinutes)}
                </td>
                <td className="py-1.5 text-right font-semibold">{letter.totalMinutes}</td>
              </tr>
            </tfoot>
          </table>

          <div className="mt-7 flex flex-wrap items-end justify-between gap-5">
            <div>
              <p className="font-semibold">/s/ {letter.coordinatorName}</p>
              <p>{COORDINATOR.letterTitle}, LearnFRC</p>
              <p>{letter.coordinatorEmail}</p>
              {mailingAddress ? <p className="whitespace-pre-line">{mailingAddress}</p> : null}
              <p className="mt-2 text-[14px]">Reviewed and approved by the signer on {longDate(letter.issuedOn)}.</p>
            </div>
            <div className="flex items-center gap-3">
              <InviteQr url={verifyUrl} title="QR code for this letter's verify page" className="size-[5.6rem] shrink-0" />
              <p className="max-w-[15rem] text-[13.5px] leading-snug">
                Verify this letter at{" "}
                <span className="break-all font-code font-semibold">{verifyUrlLabel(SITE_URL, letter.code)}</span>
              </p>
            </div>
          </div>

          <footer className="mt-7 border-t border-ink pt-2.5 text-[12px] leading-snug text-muted">
            <p>{NOT_A_NONPROFIT}</p>
            <p className="mt-1">{FIRST_DISCLAIMER}</p>
            <p className="mt-1 font-code">Letter {letter.code}</p>
          </footer>
        </article>
      </div>
    </section>
  );
}
