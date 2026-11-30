import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Arrow } from "@/components/ui/icons";
import { PUBLIC_CONTACT_EMAIL } from "@/lib/email";
import { UNDER_13_COOKIE, UNDER_13_COOKIE_VALUE, classesVisible } from "@/lib/classes/config";

export const metadata: Metadata = {
  title: "Account deleted",
  robots: { index: false, follow: false },
};

// Reads cookies, and is a 404 while classes are hidden: never prerendered, so
// the hidden 404 can't outlive the switch being turned on.
export const dynamic = "force-dynamic";

/**
 * Where an under-13 answer on /classes/ready lands (classes-design.md
 * section 5). By now the account is deleted and the browser signed out, so
 * this page knows nothing about the person: it shows the message only on a
 * device carrying the lf_cls_age cookie and nobody signed in. The URL holds
 * nothing either.
 */
export default async function AccountDeletedPage() {
  if (!(await classesVisible())) notFound();
  const jar = await cookies();
  if (jar.get(UNDER_13_COOKIE)?.value !== UNDER_13_COOKIE_VALUE) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) redirect("/classes/ready");

  return (
    <div className="wrap page flex min-h-[60dvh] flex-col justify-center">
      <div className="max-w-[620px]">
        <h1 className="h1">We&rsquo;ve deleted this account.</h1>
        <p className="mt-6 text-[17px] leading-[1.6] text-muted">
          LearnFRC accounts are for people 13 and up, so we&rsquo;ve deleted this one. Every lesson is still
          free to read without an account. If you&rsquo;re a parent or guardian and want to talk to us, write
          to{" "}
          <a href={`mailto:${PUBLIC_CONTACT_EMAIL}`} className="link">
            {PUBLIC_CONTACT_EMAIL}
          </a>
          .
        </p>
        <div className="mt-10 flex flex-wrap gap-3">
          <Link href="/guides" className="btn btn--go">
            Read the lessons
            <Arrow />
          </Link>
        </div>
      </div>
    </div>
  );
}
