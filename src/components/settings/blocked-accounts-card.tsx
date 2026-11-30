import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { UnblockButton } from "@/components/safety/block-button";
import type { BlockedAccount } from "@/lib/app/blocks";

/**
 * Everyone this member has blocked, with a way to undo each one. Its own card,
 * like the motion and email cards above it. The list comes from
 * listBlocks (src/lib/app/blocks.ts), the same function the app's Settings
 * reads through GET /api/app/blocks, so both list the same people.
 */
export function BlockedAccountsCard({ blocks }: { blocks: BlockedAccount[] }) {
  const shown = blocks.filter((b): b is BlockedAccount & { username: string } => !!b.username);
  return (
    <section className="card" aria-labelledby="blocked-h">
      <h2 id="blocked-h" className="h3">
        Blocked accounts
      </h2>
      <p className="mt-2 max-w-[56ch] text-muted">
        People you block are hidden from you: their profile, their rows on the
        leaderboards, their row on your team sheet and their suggestions on the{" "}
        <Link href="/contributions" className="link">
          change log
        </Link>
        . They aren&rsquo;t told, and you can unblock them here any time.
      </p>

      {shown.length === 0 ? (
        <p className="hint mt-5 border-t border-line pt-4">
          You haven&rsquo;t blocked anyone. To block someone, open their profile
          and use the button at the bottom.
        </p>
      ) : (
        <ul className="mt-5 border-t border-line">
          {shown.map((b) => (
            <li
              key={b.username}
              className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3 last:border-b-0 last:pb-0"
            >
              <span className="flex min-w-0 items-center gap-3">
                <Avatar
                  name={b.username}
                  seed={b.username}
                  className="h-9 w-9 text-[12px]"
                />
                <span className="min-w-0">
                  <span className="block truncate font-medium">@{b.username}</span>
                  {b.blockedAt ? (
                    <span className="label block">
                      Blocked{" "}
                      {new Date(b.blockedAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </span>
                  ) : null}
                </span>
              </span>
              <UnblockButton username={b.username} className="btn btn--line btn--sm" />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
