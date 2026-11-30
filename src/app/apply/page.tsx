import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PUBLIC_CONTACT_EMAIL } from "@/lib/email";
import { classesVisible } from "@/lib/classes/config";
import { EnterTitle } from "@/components/motion/primitives";
import { Arrow } from "@/components/ui/icons";
import { Still } from "@/components/ui/still";

export const metadata: Metadata = {
  title: "Apply",
  robots: { index: false, follow: true },
  alternates: { canonical: "/apply" },
};

// The classes switch is read at request time, like /apply/teach: never
// prerendered, so the closed page can't outlive the switch being turned on.
export const dynamic = "force-dynamic";

/**
 * /apply. Teaching live classes is the only role LearnFRC takes applications
 * for (decided Nov 9: the marketing role this page used to take is removed
 * for now, and may come back; git history has it).
 *
 * While classes are visible it's a temporary (307) redirect to /apply/teach,
 * not a permanent one, since the page may take another role again. There's
 * no loading.tsx in this segment, so it's a real HTTP redirect. While classes
 * are hidden it says there's nothing to apply for, and never mentions
 * classes or teaching (classes-design.md section 1).
 *
 * The app's learnfrc://apply and learnfrc.com/apply links land here too.
 */
export default async function ApplyPage() {
  if (await classesVisible()) redirect("/apply/teach");

  return (
    <div className="wrap page">
      <section className="enter split items-center">
        <div className="split__text">
          <EnterTitle className="h1">Nothing to apply for right now</EnterTitle>
          <p className="lead mt-6" data-enter-item="1">
            LearnFRC isn&rsquo;t taking applications at the moment. The lessons are all still yours, free.
          </p>
          <div className="mt-9" data-enter-item="2">
            <Link href="/guides" className="btn btn--go">
              Back to the guides
              <Arrow />
            </Link>
          </div>
          <p className="small mt-8" data-enter-item="3">
            Questions go to{" "}
            <a href={`mailto:${PUBLIC_CONTACT_EMAIL}`} className="link">
              {PUBLIC_CONTACT_EMAIL}
            </a>
            .
          </p>
        </div>
        <div className="split__ui" data-enter-media>
          <div data-enter-photo>
            <Still name="fieldWide" ratio="4 / 3" preload sizes="(min-width: 1024px) 40vw, 100vw" />
          </div>
        </div>
      </section>
    </div>
  );
}
