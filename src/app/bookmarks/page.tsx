import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { needsUsernameStep, usernameStepHref } from "@/lib/usernames";
import {
  BookmarkCard,
  type BookmarkCardData,
} from "@/components/bookmarks/bookmark-card";
import { ShelfIndex, type ShelfRow } from "./_shelf-panel";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { pluralize } from "@/lib/utils";
import { EnterTitle } from "@/components/motion/primitives";
import { EmptyState } from "@/components/ui/empty-state";
import { Still } from "@/components/ui/still";
import { Arrow } from "@/components/ui/icons";

/**
 * Bookmarks. One job: pick one of the lessons you set aside and open it now.
 * So it is a short hero (how many, from where, the phone on the robot beside
 * it), then the list as rows with the summary frame beside it. An empty list
 * says it is empty and how to fill it.
 *
 * Behaviour is unchanged: same auth gate, same handle gate, same single
 * bookmarks query, same newest-first order, same optimistic removal.
 */

export const metadata: Metadata = {
  title: "Bookmarks",
  description: "Your saved lessons, ready to pick up any time.",
  robots: { index: false, follow: false },
};

type LessonJoin = {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  estimated_minutes: number | null;
  modules: {
    slug: string;
    departments: { slug: string; name: string } | null;
  } | null;
};

type BookmarkRow = {
  created_at: string;
  lessons: LessonJoin | null;
};

export default async function BookmarksPage() {
  const { user, profile } = await getSession();
  if (!user) redirect("/login?next=/bookmarks");
  // A generated username: choose or keep it first (src/lib/usernames.ts).
  if (needsUsernameStep(profile)) redirect(usernameStepHref("/bookmarks"));

  const supabase = await createClient();
  const { data } = await supabase
    .from("bookmarks")
    .select(
      "created_at, lessons(id, slug, title, summary, estimated_minutes, modules(slug, departments(slug, name)))"
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  const rows = (data ?? []) as unknown as BookmarkRow[];

  const bookmarks: BookmarkCardData[] = rows
    .filter((r) => r.lessons && r.lessons.modules?.departments)
    .map((r) => {
      const l = r.lessons!;
      const mod = l.modules!;
      const dept = mod.departments!;
      return {
        lessonId: l.id,
        lessonSlug: l.slug,
        title: l.title,
        summary: l.summary,
        estimatedMinutes: l.estimated_minutes,
        moduleSlug: mod.slug,
        deptSlug: dept.slug,
        deptName: dept.name,
        savedAt: r.created_at,
      };
    });

  const total = bookmarks.length;

  // What is in the folder, by department, most-saved first.
  const shelves: ShelfRow[] = (() => {
    const map = new Map<string, ShelfRow>();
    for (const b of bookmarks) {
      const cur = map.get(b.deptSlug);
      if (cur) cur.count += 1;
      else map.set(b.deptSlug, { slug: b.deptSlug, name: b.deptName, count: 1 });
    }
    return [...map.values()].sort((a, b) => b.count - a.count);
  })();

  const deptCount = shelves.length;
  const readMinutes = bookmarks.reduce(
    (sum, b) => sum + (b.estimatedMinutes ?? 0),
    0
  );

  return (
    <>
      {/* ===================== HERO ===================== */}
      <section className="wrap page enter pb-0" aria-labelledby="bookmarks-h">
        <div className="split items-center">
          <div className="split__text">
            <EnterTitle id="bookmarks-h" className="h1">
              {total > 0
                ? `${pluralize(total, "lesson")} saved for later`
                : "Save lessons to read later"}
            </EnterTitle>

            <p className="lead mt-5" data-enter-item="1">
              {total > 0
                ? `From ${pluralize(
                    deptCount,
                    "department"
                  )}, newest first. Pick one up when build season leaves you ten minutes.`
                : "Tap the bookmark on any lesson while you read and it lands here, so the thing you needed in week one is still easy to find in week five."}
            </p>

            <div className="mt-9 flex flex-wrap gap-3" data-enter-item="2">
              <Link href="/guides" className="btn btn--go">
                {total > 0 ? "Find more lessons" : "Browse the guides"}
                <Arrow />
              </Link>
              <Link href="/guides/getting-started" className="btn btn--line">
                Start with the basics
              </Link>
            </div>
          </div>

          <div className="split__ui" data-enter-media>
            {/* A 16:9 still in a 4:3 frame renders 1.33 times the frame's
                width, so `sizes` asks for that or the photo goes soft. */}
            <Still
              name="robotWithPhone"
              ratio="4 / 3"
              preload
              sizes="(min-width: 1280px) 700px, (min-width: 1024px) 54vw, 120vw"
            />
          </div>
        </div>
      </section>

      {/* ===================== THE LIST ===================== */}
      <section className="wrap mt-[clamp(64px,8vw,112px)] pb-[clamp(64px,8vw,120px)]" aria-labelledby="list-h">
        {total === 0 ? (
          <>
            <h2 id="list-h" className="vh">
              Your bookmarks
            </h2>
            {/* No action of its own: the hero's green button right above is
                the way to fill it, and one action twice on a screen is noise. */}
            <EmptyState title="No bookmarks yet" className="[&>div]:max-w-[62ch]">
              Every lesson page has a bookmark button. Saving one isn&rsquo;t a
              commitment, it&rsquo;s a note to come back, and this is where the
              notes pile up. There are 11 departments to save from.
            </EmptyState>
          </>
        ) : (
          <div className="g12 items-start">
            <div className="col-span-12 lg:col-span-8">
              <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
                <h2 id="list-h" className="h3">
                  Your bookmarks
                </h2>
                <p className="label">Newest first</p>
              </div>

              <ul className="mt-5 border-t border-line">
                {bookmarks.map((b) => (
                  <BookmarkCard key={b.lessonId} data={b} />
                ))}
              </ul>

              {/* Not a second call to action. By this point the reader has
                  scrolled the whole list, so the only thing left worth saying
                  is where the next one comes from. */}
              <p className="small mt-8">
                Run out of things to read?{" "}
                <Link href="/guides" className="link">
                  The catalogue
                </Link>{" "}
                has {deptCount === 11 ? "all eleven" : "eleven"} departments, and
                the bookmark is on every lesson in it.
              </p>
            </div>

            <div className="col-span-12 mt-10 lg:sticky lg:top-[calc(var(--nav)+24px)] lg:col-span-4 lg:col-start-9 lg:mt-0">
              <ShelfIndex shelves={shelves} readMinutes={readMinutes} total={total} />
            </div>
          </div>
        )}
      </section>
    </>
  );
}
