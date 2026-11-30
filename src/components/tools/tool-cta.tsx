import Link from "next/link";

import { getOverviewStats } from "@/lib/queries";
import { PhotoBand } from "@/components/ui/photo-band";
import { Arrow } from "@/components/ui/icons";
import type { StillName } from "@/components/ui/stills";

export type RelatedLink = { href: string; label: string };

/**
 * The foot of every /tools page: one dark photo band that joins the footer.
 *
 * Two jobs: the account pitch (the tools are the top of the funnel for search
 * traffic), and the keyword-bearing links to related reading, which is what
 * feeds link equity to the lessons. A signed-in reader already has the
 * account, so the pitch turns into the way back to their dashboard. Every
 * tool page reads the session anyway (it hands `authed` to its calculator),
 * so this costs nothing extra.
 *
 * The still is the wide field by default: the robot sits small at the left
 * and the words go on the dark wall to its right. A page whose header
 * already uses that still passes another one.
 */
export async function ToolCTA({
  related,
  authed = false,
  still = "fieldWide",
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

  return (
    <PhotoBand name={still} labelledBy="tool-cta-h" tint={0.3} flushFoot className="print:hidden">
      <h2 className="h2" id="tool-cta-h">
        Every tool here is free, and so are the lessons
      </h2>
      <p className="lead mt-5">
        {catalogue}, plus every calculator on this site.{" "}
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

      {related.length > 0 && (
        <div className="mt-14">
          <h3 className="h4">Keep reading</h3>
          <ul className="rows mt-4">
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
      )}
    </PhotoBand>
  );
}
