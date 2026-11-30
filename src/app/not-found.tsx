import Link from "next/link";
import { MissingSheet } from "./_not-found/field-radar";
import { RouteRecovery } from "./_not-found/route-recovery";
import { Arrow } from "@/components/ui/icons";

/**
 * The 404. One job: get the reader to the page they meant. Words on the
 * left, the wide empty field on the right, then the four ways out as rows.
 *
 * Server Component. The only client code on the page is the recovery list,
 * which has to read the URL that was actually requested.
 */
const ROUTES = [
  {
    href: "/",
    title: "Start at the home page",
    body: "Everything the site has, on one page.",
  },
  {
    href: "/guides",
    title: "Browse the departments",
    body: "Every job on a team, start to finish.",
  },
  {
    href: "/blog",
    title: "Read the articles",
    body: "The failures that end a competition day.",
  },
  {
    href: "/glossary",
    title: "Look up a term",
    body: "Every FRC acronym, explained once.",
  },
];

export default function NotFound() {
  return (
    <div className="wrap page">
      <div className="split items-center">
        <div className="split__text">
          <h1 className="h1">We can&rsquo;t find that page</h1>
          <p className="lead mt-5">
            That&rsquo;s a 404: the link points at something this site has never had, or at
            something that moved. Every other page is where it was.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/" className="btn btn--go">
              Go to the home page
              <Arrow />
            </Link>
            <Link href="/guides" className="btn btn--line">
              Browse the lessons
            </Link>
          </div>

          <RouteRecovery />
        </div>

        <div className="split__ui">
          <MissingSheet />
        </div>
      </div>

      <section className="mt-[clamp(56px,7vw,96px)]" aria-labelledby="ways-out">
        <h2 id="ways-out" className="h3">Where to go instead</h2>
        <ul className="rows mt-5">
          {ROUTES.map((r) => (
            <li key={r.href}>
              <Link href={r.href}>
                <span>{r.title}</span>
                <span className="flex items-center gap-4">
                  <span className="row-meta hidden sm:inline">{r.body}</span>
                  <Arrow />
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="small mt-6">
          If a link on another site sent you here, tell me and I&rsquo;ll fix it.
        </p>
      </section>
    </div>
  );
}
