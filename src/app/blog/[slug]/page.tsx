import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getRelated } from "@/lib/blog-data";
import { getArticles, getOverviewStats } from "@/lib/queries";
import { Markdown, extractHeadings } from "@/components/markdown";
import { ArticleSuggestEdit } from "@/components/blog/article-suggest-edit";
import { Provenance, extractLinkedReferences } from "@/components/lesson/provenance";
import { JsonLd } from "@/components/json-ld";
import { parseFaqs } from "@/lib/faq";
import { ShareButton } from "@/components/share-button";
import { ArticleSignupHook } from "@/components/blog/article-signup-hook";
import { ArticleNextStep } from "@/components/blog/article-next-step";
import {
  SYSTEMCORE_PATH_HREF,
  SystemcorePathCta,
  SystemcoreStartHere,
  isSystemcorePathArticle,
  splitAfterFirstSection,
  systemcorePathLessons,
} from "@/components/blog/systemcore-path";
import { SystemcorePathBar } from "@/components/blog/systemcore-path-bar";
import { articleModified, getArticleUpdatedAt } from "@/lib/article-dates";
import { EnterTitle } from "@/components/motion/primitives";
import { Arrow, ArrowBack } from "@/components/ui/icons";
import { ReadingRail } from "./_reading-rail";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://learnfrc.com";

export async function generateStaticParams() {
  const articles = await getArticles();
  return articles.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const a = (await getArticles()).find((x) => x.slug === slug);
  if (!a) return { title: "Article not found" };
  const url = `${SITE}/blog/${a.slug}`;
  const modified = articleModified(a.date, (await getArticleUpdatedAt())[a.slug]);
  // No `images` override here on purpose: the per-article
  // `blog/[slug]/opengraph-image.tsx` file convention supplies og:image, and
  // Next auto-fills twitter:image from it as long as neither sets `images`.
  return {
    title: a.title,
    description: a.description,
    keywords: a.keywords,
    alternates: { canonical: url },
    openGraph: {
      title: a.title,
      description: a.description,
      url,
      type: "article",
      publishedTime: a.date,
      modifiedTime: modified.toISOString(),
    },
    twitter: {
      card: "summary_large_image",
      title: a.title,
      description: a.description,
    },
  };
}

export default async function ArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const articles = await getArticles();
  const siteStats = await getOverviewStats();
  const a = articles.find((x) => x.slug === slug);
  if (!a) notFound();
  const url = `${SITE}/blog/${a.slug}`;
  const related = getRelated(articles, a.slug, 3);

  // The real last edit (articles.updated_at), never earlier than the publish
  // date. It used to be the publish date, so a corrected article still said
  // it hadn't changed since summer.
  const modified = articleModified(a.date, (await getArticleUpdatedAt())[a.slug]);
  const published = new Date(`${a.date}T12:00:00`);
  // Shown only when it's a different day from the publish date.
  const showUpdated = modified.getTime() - published.getTime() > 24 * 60 * 60 * 1000;

  // The two Systemcore articles hand readers to the Systemcore path: a card
  // after the first section, a phone bar, and the path where the signup hook
  // was. If the article can't be split cleanly, the card goes above the text.
  const systemcorePath = isSystemcorePathArticle(a.slug);
  const bodyParts = systemcorePath ? splitAfterFirstSection(a.content) : null;

  // The contents list comes from the SAME function that stamps the ids onto
  // the rendered headings, so every anchor in the rail is guaranteed to exist.
  // The page's old local `buildToc` had its own slug rules and its own
  // duplicate counter, and the rail papered over the mismatch by tagging
  // headings in DOM order.
  const toc = extractHeadings(a.content).filter((h) => h.level === 2);
  const hasRail = toc.length > 1;
  const wordCount = a.content.trim().split(/\s+/).length;

  const formattedDate = new Date(`${a.date}T12:00:00`).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: a.title,
    description: a.description,
    datePublished: a.date,
    dateModified: modified.toISOString(),
    author: { "@type": "Person", name: "Jahaan Pardhanani", url: SITE },
    publisher: { "@type": "Organization", name: "LearnFRC", url: SITE },
    mainEntityOfPage: url,
    image: `${SITE}/opengraph-image`,
    keywords: a.keywords.join(", "),
    wordCount,
  };

  // Emit FAQ rich-result schema only when the article actually has an FAQ
  // section with a real list of questions (Google requires 1 or more; we want 2).
  const faqs = parseFaqs(a.content);

  return (
    <article>
      <JsonLd data={jsonLd} />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: SITE },
            { "@type": "ListItem", position: 2, name: "Articles", item: `${SITE}/blog` },
            { "@type": "ListItem", position: 3, name: a.title, item: url },
          ],
        }}
      />
      {faqs.length >= 2 && (
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: faqs.map((f) => ({
              "@type": "Question",
              name: f.question,
              acceptedAnswer: { "@type": "Answer", text: f.answer },
            })),
          }}
        />
      )}

      {/* A shorter foot than a plain page: the dark bridge band (or the save
          prompt) that follows brings its own padding. */}
      <div className="wrap page pb-[clamp(48px,6vw,80px)]">
        <div className="g12 gap-y-12">
          <div className="col-span-12 min-w-0 max-w-[700px] xl:col-span-8">
            {/* ===================== HEAD ===================== */}
            <header className="enter">
              <Link href="/blog" className="tlink tlink--muted nudge -mt-2">
                <ArrowBack />
                <span>All articles</span>
              </Link>

              <EnterTitle className="h1 mt-4 max-w-[22ch] text-[clamp(34px,3.4vw,50px)] leading-[1.06]">
                {a.title}
              </EnterTitle>

              {a.description && (
                <p className="lead mt-5 max-w-[60ch]" data-enter-item="1">
                  {a.description}
                </p>
              )}

              {/* Reference data about the page, in one quiet line: its job is
                  to be read, not to advertise its own word count. */}
              <div
                className="mt-7 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-line pt-3"
                data-enter-item="2"
              >
                <p className="flex flex-wrap gap-x-5 gap-y-1 text-[15px] text-muted">
                  <time dateTime={a.date}>{formattedDate}</time>
                  {showUpdated && (
                    <span>
                      Updated{" "}
                      <time dateTime={modified.toISOString()}>
                        {modified.toLocaleDateString("en-US", {
                          year: "numeric",
                          month: "long",
                          day: "numeric",
                          timeZone: "America/Los_Angeles",
                        })}
                      </time>
                    </span>
                  )}
                  <span>{a.readMins} min read</span>
                  <span>{wordCount.toLocaleString()} words</span>
                  <span>
                    {toc.length} {toc.length === 1 ? "section" : "sections"}
                  </span>
                </p>
                <ShareButton
                  variant="outline"
                  label="Share"
                  text={`${a.title}, a free FRC article on LearnFRC`}
                  url={url}
                />
              </div>
            </header>

            {/* ===================== BODY =====================
                `min-w-0` is load-bearing. A grid item defaults to
                `min-width:auto`, its min-content width, and a wide markdown
                table has a min-content width of ~720px. Without it the column
                grows past a phone's width; with it the table scrolls inside its
                own scroller. */}
            <div data-article-body className="mt-12 min-w-0">
              {bodyParts ? (
                <>
                  <Markdown content={bodyParts[0]} />
                  <SystemcoreStartHere slug={a.slug} />
                  {/* Glossary links are a first-mention-only set per
                      document. The first half already took them, so the
                      second half doesn't link the same terms again. */}
                  <Markdown content={bodyParts[1]} glossaryLinks={false} />
                </>
              ) : (
                <>
                  {systemcorePath && <SystemcoreStartHere slug={a.slug} />}
                  <Markdown content={a.content} />
                </>
              )}

              {/* Articles have no `resources` column the way lessons do, so the
                  reference list is the set of external links the prose itself
                  cites: real links, labelled as exactly that, and absent on
                  the articles that link out to nothing. */}
              <Provenance
                kind="article"
                path={`/blog/${a.slug}`}
                sources={extractLinkedReferences(a.content)}
              >
                {a.id && (
                  <ArticleSuggestEdit
                    articleId={a.id}
                    title={a.title}
                    path={`/blog/${a.slug}`}
                    content={a.content}
                    dense
                  />
                )}
              </Provenance>
            </div>
          </div>

          {/* "On this page", a quiet column at 1280 and up, and only when
              there is more than one section to list. */}
          {hasRail && (
            <aside className="hidden min-w-0 xl:col-span-3 xl:col-start-10 xl:block">
              <ReadingRail items={toc} />
            </aside>
          )}
        </div>
      </div>

      {/* The bridge into the lessons sits ABOVE the account ask on purpose: a
          reader who just got their answer owes us nothing, so the first thing
          after the article should be more of what they came for. */}
      <ArticleNextStep slug={a.slug} />

      {/* Signed-out ask, matched to what brought them here. On the two
          Systemcore articles it's the path instead: no account needed. */}
      {systemcorePath ? (
        <SystemcorePathCta />
      ) : (
        <ArticleSignupHook lessonCount={siteStats.lessonCount} slug={a.slug} />
      )}

      {/* ===================== READ NEXT ===================== */}
      {related.length > 0 && (
        <section className="wrap pt-[clamp(64px,8vw,104px)]" aria-labelledby="next-h">
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
            <h2 id="next-h" className="h2">
              Read next
            </h2>
            <p className="small">The closest articles to this one, not the newest.</p>
          </div>

          <ul className="mt-8 grid gap-6 max-sm:gap-4 md:grid-cols-3">
            {related.map((r) => (
              <li key={r.slug} className="flex">
                <Link href={`/blog/${r.slug}`} className="tile group w-full p-[var(--card-pad)]">
                  <span className="label">{r.readMins} min read</span>
                  <h3 className="h4 mt-2">{r.title}</h3>
                  <span className="mt-2.5 line-clamp-3 text-[15px] leading-[1.55] text-muted">
                    {r.description}
                  </span>
                  <span className="mt-auto inline-flex items-center gap-2 pt-6 font-medium">
                    <span className="uline group-hover:[background-position:left_100%] group-hover:[background-size:100%_1.5px]">
                      Read it
                    </span>
                    <Arrow />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ===================== THE WAY OUT =====================
          Not another call to action: the two doors out, as one line. */}
      <section className="wrap pb-[var(--padb)] pt-[clamp(56px,7vw,88px)]">
        <p className="small max-w-[70ch] border-t border-line pt-6 text-[16px]">
          Keep going with{" "}
          <Link href="/blog" className="link">
            the other {articles.length - 1} articles
          </Link>
          , or work through{" "}
          <Link href="/guides" className="link">
            all {siteStats.lessonCount.toLocaleString()} lessons
          </Link>{" "}
          across {siteStats.deptCount} departments.
        </p>
      </section>

      {systemcorePath && (
        <SystemcorePathBar
          href={SYSTEMCORE_PATH_HREF}
          lessonCount={systemcorePathLessons().length}
        />
      )}
    </article>
  );
}
