import type { Metadata } from "next";
import Link from "next/link";
import { getAllVideos } from "@/lib/queries";
import { YouTubeFacade } from "@/components/youtube-facade";
import { EnterTitle } from "@/components/motion/primitives";
import { Arrow } from "@/components/ui/icons";
import { EmptyState } from "@/components/ui/empty-state";
import { undash } from "@/components/guides/undash";

const SITE =
  process.env.NEXT_PUBLIC_SITE_URL || "https://learnfrc.com";

export const metadata: Metadata = {
  title: "FRC Lesson Videos, by Department",
  description:
    "Every LearnFRC lesson video in one place, grouped by department and in course order. Free narrated videos for teaching FRC.",
  alternates: { canonical: `${SITE}/videos` },
  openGraph: {
    title: "FRC Lesson Videos, by Department · LearnFRC",
    description:
      "Every LearnFRC lesson video in one place, grouped by department and in course order.",
    url: `${SITE}/videos`,
    type: "website",
  },
};

/**
 * /videos: just the videos, for someone teaching from them. No lesson text or
 * quizzes, only each department's videos in the same order as the course, so a
 * mentor can put one on a projector and play the next. Each video is a poster
 * until pressed, like on the lesson page, so the page stays light however many
 * there are.
 *
 * A short head with jump links, then one section per department: its name and
 * count on a rule, and its videos in a grid, each one with the module it
 * belongs to, its title and the lesson it comes from.
 */
export default async function VideosPage() {
  const departments = await getAllVideos();
  const total = departments.reduce((n, d) => n + d.videos.length, 0);

  return (
    <>
      <section className="enter wrap pt-[clamp(32px,4vw,56px)]" aria-labelledby="videos-h">
        {/* The title left, the lead right, then the jump chips across the
            whole width under both. */}
        <div className="herohead">
          <div className="herohead__title">
            <EnterTitle id="videos-h" className="h1">
              Every lesson video, in course order
            </EnterTitle>
          </div>
          <div className="herohead__body">
            <p className="lead mt-6" data-enter-item="1">
              {total} narrated videos so far, grouped by department, with more added
              every week. Each one is the video version of a lesson, so you can play
              them in order to teach a group.
            </p>
          </div>
        </div>
        {departments.length > 1 && (
          <nav
            aria-label="Jump to a department"
            className="mt-9 flex flex-wrap gap-2"
            data-enter-item="2"
          >
            {departments.map((d) => (
              <a key={d.slug} href={`#${d.slug}`} className="chip">
                {d.name}
                <span className="text-muted tabular-nums">{d.videos.length}</span>
              </a>
            ))}
          </nav>
        )}
      </section>

      {departments.length === 0 ? (
        <div className="wrap pb-[var(--padb)] pt-12">
          <EmptyState
            className="max-w-[560px]"
            title="No lesson videos yet"
            action={
              <Link href="/guides" className="btn btn--line btn--sm">
                Read the lessons instead
              </Link>
            }
          >
            Narrated videos show up here as each lesson gets one. Every lesson
            can be read right now.
          </EmptyState>
        </div>
      ) : (
        <div className="wrap pb-[var(--padb)]">
          {departments.map((d) => (
            <section
              key={d.slug}
              id={d.slug}
              aria-labelledby={`${d.slug}-title`}
              className="mt-[clamp(56px,7vw,96px)] scroll-mt-[calc(var(--nav)+24px)]"
            >
              <div className="mb-7 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-t border-line pt-6">
                <h2 id={`${d.slug}-title`} className="h3">
                  {d.name}
                </h2>
                <p className="small tabular-nums">
                  {d.videos.length} {d.videos.length === 1 ? "video" : "videos"}
                </p>
              </div>

              <ol className="grid gap-x-6 gap-y-10 md:grid-cols-2 lg:grid-cols-3">
                {d.videos.map((v, i) => (
                  <li key={v.lessonId} className="min-w-0">
                    <YouTubeFacade
                      videoId={v.youtubeId}
                      title={`${undash(v.title)}, the LearnFRC video`}
                      sizes="(min-width: 1024px) 30vw, (min-width: 768px) 50vw, 100vw"
                      label="Watch"
                      playLabel={`Play ${undash(v.title)}`}
                    />
                    <p className="label mt-4">
                      <span className="tabular-nums">{i + 1}.</span> {undash(v.moduleTitle)}
                    </p>
                    <h3 className="h4 mt-1">{undash(v.title)}</h3>
                    <Link href={v.href} className="tlink tlink--go -mb-2 mt-0.5 text-[15px]">
                      <span>Open the lesson</span>
                      <Arrow />
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
