import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { EARLIER, postedAnswers, postedOn } from "@/lib/answers";
import { EnterTitle } from "@/components/motion/primitives";
import { Arrow } from "@/components/ui/icons";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://learnfrc.com";
const TITLE = "Answers to the Questions in Our Videos";
const DESCRIPTION =
  "Every LearnFRC Short and Reel ends with a question. Find yours here and jump to the part of the free lesson that answers it.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: `${SITE}/answers` },
  openGraph: {
    title: `${TITLE} · LearnFRC`,
    description: DESCRIPTION,
    url: `${SITE}/answers`,
    type: "website",
  },
};

// A video appears when it posts (12, 4 and 7 PM Pacific), so the cached page
// is at most five minutes behind it.
export const revalidate = 300;

// the videos already out when the page is built or refreshed
function posted() {
  return postedAnswers(Date.now());
}

/**
 * /answers: where the videos' end cards and the Instagram bio link point. Most
 * people get here from a phone seconds after a video, so the newest one is at
 * the top with its cover beside the question, and one tap opens the lesson at
 * the section with the answer.
 */
export default function AnswersPage() {
  const answers = posted();

  return (
    <>
      <section className="enter wrap pt-[clamp(28px,4vw,56px)]" aria-labelledby="answers-h">
        <EnterTitle id="answers-h" className="h1 max-w-[16ch]">
          Answers from our videos
        </EnterTitle>
        <p className="lead mt-4" data-enter-item="1">
          Find the video you just watched. Each one opens the free lesson right
          where its question gets answered.
        </p>
      </section>

      <section className="wrap mt-8 md:mt-12" aria-label="Newest videos">
        <ol className="grid gap-4 md:grid-cols-2 md:gap-6">
          {answers.map((a, i) => (
            <li key={a.id} className="min-w-0">
              <Link href={a.href} className="card card--flush group flex h-full items-stretch">
                <span className="relative min-h-[199px] w-28 shrink-0 md:min-h-[267px] md:w-[150px]">
                  <Image
                    src={`/answers/${a.id}.webp`}
                    alt=""
                    fill
                    sizes="(min-width: 768px) 150px, 112px"
                    preload={i === 0}
                    className="object-cover object-top"
                  />
                </span>
                <span className="flex min-w-0 flex-col px-4 py-3.5 md:p-6">
                  <span className="label">
                    {i === 0 ? "Newest video" : postedOn(a.postsAt)}
                  </span>
                  <span className="h4 mt-1 text-pretty md:mt-1.5 md:text-[length:var(--t-h3)]">{a.question}</span>
                  <span className="small mt-1.5 md:mt-2">{a.lesson}</span>
                  <span className="tlink tlink--go mt-auto pt-2 text-[15px] md:pt-3">
                    <span>Read the answer</span>
                    <Arrow />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </section>

      <section className="wrap mt-[clamp(56px,7vw,96px)] pb-[var(--padb)]" aria-labelledby="earlier-h">
        <h2 id="earlier-h" className="h3 border-t border-line pt-6">
          Earlier videos
        </h2>
        <ul className="mt-4 grid gap-x-6 md:grid-cols-2">
          {EARLIER.map((v) => (
            <li key={v.id} className="border-b border-line">
              <Link href={v.href} className="group flex min-h-11 flex-col py-3">
                <span className="h4 group-hover:underline">{v.hook}</span>
                <span className="small">{v.lesson}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
