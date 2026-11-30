import Link from "next/link";

import { getOverviewStats } from "@/lib/queries";
import { PhotoBand } from "@/components/ui/photo-band";
import { Arrow } from "@/components/ui/icons";
import type { StillName } from "@/components/ui/stills";

export type RelatedLink = { href: string; label: string };

/**
 * The foot of every /tools page: the related reading as plain rows, then one
 * dark photo band that joins the footer.
 *
 * Two jobs, so two sections: the keyword-bearing links to related reading
 * (what feeds link equity to the lessons), and the account pitch in the band
 * (the tools are the top of the funnel for search traffic). The rows sit on
 * the light ground so they never run across the photo. A signed-in reader
 * already has the account, so the pitch turns into the way back to their
 * dashboard. Every tool page reads the session anyway (it hands `authed` to
 * its calculator), so this costs nothing extra.
 *
 * The still is the lit robot by default: it sits left of centre and the
 * words go on the quiet floor to its right. A page whose header already uses
 * it passes "fieldWide", where the words have to stay on the dark wall above
 * the field fence, so that band sits its words at the top instead of the
 * middle and crops the photo to keep the fence low.
 */
export async function ToolCTA({
  related,
  authed = false,
  still = "robotOnField",
}: {
  related: RelatedLink[];
  authed?: boolean;
  still?: StillName;
}) {
  // Read, so this never advertises a catalogue size that has moved on.
  const { lessonCount, deptCount } = await getOverviewStats().catch(() => ({
    lessonCount: 0,
    deptCount: 0,
  }));
  const catalogue =
    lessonCount > 0 && deptCount > 0
      ? `${lessonCount.toLocaleString()} lessons across all ${deptCount} departments`
      : "Every lesson on the site";
  // fieldWide: words high on the wall, photo held low so the fence clears them.
  const wall = still === "fieldWide";

  return (
    <>
      {related.length > 0 && (
        <section className="pb-[var(--padb)] print:hidden" aria-labelledby="tool-related-h">
          <div className="wrap g12 items-start gap-y-5">
            <h2 className="h3 col-span-5 max-md:col-span-12" id="tool-related-h">
              Keep reading
            </h2>
            <ul className="rows col-span-7 max-md:col-span-12">
              {related.map((r) => (
                <li key={r.href}>
                  <Link href={r.href}>
                    <span>{r.label}</span>
                    <Arrow />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <PhotoBand
        name={still}
        labelledBy="tool-cta-h"
        tint={0.35}
        focus={wall ? "20% 62%" : undefined}
        flushFoot
        className={
          wall
            ? // From 1024 to 1279 the words get two more columns, so the buttons stay on one row above the fence.
              "print:hidden lg:items-start lg:pt-[clamp(64px,6vw,88px)] lg:max-xl:[&>.wrap>div]:[grid-column:6/span_7]"
            : "print:hidden"
        }
      >
        <h2 className="h2" id="tool-cta-h">
          Every tool here is free, and so are the lessons
        </h2>
        <p className="lead mt-5">
          {catalogue}.{" "}
          {authed
            ? "Your account keeps track of what you've finished."
            : "You only need an account to save your work and track what you've finished."}
        </p>
        <div className="mt-9 flex flex-wrap gap-3">
          {authed ? (
            <Link href="/dashboard" className="btn btn--go">
              Open your dashboard
              <Arrow />
            </Link>
          ) : (
            <Link href="/signup" className="btn btn--go">
              Create a free account
              <Arrow />
            </Link>
          )}
          <Link href="/guides" className="btn btn--night">
            Browse the guides
          </Link>
        </div>
      </PhotoBand>
    </>
  );
}
