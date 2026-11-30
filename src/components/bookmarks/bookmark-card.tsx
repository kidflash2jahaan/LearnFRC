"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { toggleBookmark } from "@/app/actions/progress";

export type BookmarkCardData = {
  lessonId: string;
  lessonSlug: string;
  title: string;
  summary: string | null;
  estimatedMinutes: number | null;
  moduleSlug: string;
  deptSlug: string;
  deptName: string;
  savedAt: string;
};

function savedAgo(iso: string) {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "saved";
  const diff = Date.now() - then;
  const day = 86_400_000;
  if (diff < day) return "saved today";
  if (diff < 2 * day) return "saved yesterday";
  const days = Math.floor(diff / day);
  if (days < 7) return `saved ${days} days ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `saved ${weeks}w ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `saved ${months}mo ago`;
  return `saved ${Math.floor(days / 365)}y ago`;
}

/**
 * One saved lesson, as a row in the bookmark list.
 *
 * A row, not a card: on a page whose whole job is "which of these do I open
 * now", frames around every entry are what you end up reading instead of the
 * titles. Rows share the list's 1px rules; the title's underline draws on
 * hover and the row's ground warms a touch.
 *
 * The removal is optimistic and undoable, and it happens at once, the way a
 * line gets struck off a list. `router.refresh()` then makes the server the
 * source of truth again.
 *
 * The whole row is the target: a stretched link covers it, and the remove
 * button sits above that link rather than inside it, so the two controls never
 * nest.
 */
export function BookmarkCard({ data }: { data: BookmarkCardData }) {
  const router = useRouter();
  const [removed, setRemoved] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const href = `/guides/${data.deptSlug}/${data.moduleSlug}/${data.lessonSlug}`;

  async function handleRemove() {
    if (pending) return;
    setPending(true);
    setRemoved(true); // optimistic
    const res = await toggleBookmark(data.lessonId, false);
    if (res?.error) {
      setRemoved(false);
      setPending(false);
      toast.error("Couldn't remove that bookmark", { description: res.error });
      return;
    }
    toast.success("Bookmark removed", {
      description: data.title,
      action: {
        label: "Undo",
        onClick: async () => {
          const undo = await toggleBookmark(data.lessonId, true);
          if (undo?.error) {
            toast.error("Couldn't put it back");
            return;
          }
          router.refresh();
        },
      },
    });
    router.refresh();
  }

  // Struck off. The row and its rule leave together, so the list never shows
  // a rule with nothing under it.
  if (removed) return null;

  const minutes =
    typeof data.estimatedMinutes === "number" && data.estimatedMinutes > 0
      ? `${data.estimatedMinutes} min`
      : null;

  return (
    <li className="relative border-b border-line transition-colors duration-[var(--m-out)] ease-pit hover:bg-surface">
      <div className="grid items-center gap-x-6 gap-y-3 px-1 py-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:px-4">
        <div className="min-w-0">
          <h3 className="h4">
            {/* The stretched link. It carries the accessible name for the whole
                row, and the focus ring lands on this element rather than on
                an invisible overlay. */}
            <Link
              href={href}
              className="after:absolute after:inset-0 after:rounded-[var(--r-m)] after:content-['']"
            >
              <span className="uline">{data.title}</span>
            </Link>
          </h3>
          {data.summary && (
            <p className="small mt-1.5 max-w-[68ch]">{data.summary}</p>
          )}
          <p className="label mt-2">
            {data.deptName}
            {minutes ? `, ${minutes}` : ""},{" "}
            <time dateTime={data.savedAt}>{savedAgo(data.savedAt)}</time>
          </p>
        </div>

        <button
          type="button"
          onClick={handleRemove}
          disabled={pending}
          className="btn btn--ghost btn--sm relative z-10 justify-self-start sm:justify-self-end"
        >
          {pending ? "Removing" : "Remove"}
          <span className="sr-only"> {data.title} from your bookmarks</span>
        </button>
      </div>
    </li>
  );
}
