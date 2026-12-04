import type { Metadata } from "next";
import Link from "next/link";
import { GLOSSARY, GLOSSARY_CATEGORIES } from "@/lib/glossary-data";
import { GlossaryBrowser } from "@/components/glossary/glossary-browser";
import { JsonLd } from "@/components/json-ld";
import { EnterTitle } from "@/components/motion/primitives";
import { Arrow } from "@/components/ui/icons";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://learnfrc.com";

export const metadata: Metadata = {
  title: "FRC Glossary",
  description:
    "A searchable glossary of FRC terms, acronyms, and jargon, from roboRIO and swerve to OPR and the Impact Award.",
  alternates: { canonical: "/glossary" },
};

/**
 * The glossary. A tool page, so the head gets out of the way: a title, one
 * line saying how much is in here, and then the search box and the list,
 * which is where everything a reader does here happens. No still, no
 * featured shelf and no closing pitch, because all three would push the
 * search field down on a laptop.
 */
export default function GlossaryPage() {
  // How many of the 26 letters actually open a term: the glossary is broad,
  // not just deep in one place.
  const lettersCovered = new Set(
    GLOSSARY.map((t) => (t.term[0] ?? "").toUpperCase()).filter(Boolean)
  ).size;

  return (
    <>
      {/* DefinedTermSet, every glossary entry as a machine-readable term, so
          search engines can surface the glossary as a structured vocabulary. */}
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "DefinedTermSet",
          "@id": `${SITE}/glossary`,
          name: "FRC Glossary",
          url: `${SITE}/glossary`,
          hasDefinedTerm: GLOSSARY.map((t) => ({
            "@type": "DefinedTerm",
            name: t.term,
            description: t.definition,
            inDefinedTermSet: { "@id": `${SITE}/glossary` },
          })),
        }}
      />

      {/* ===================== HEAD ===================== */}
      <section className="enter wrap pt-[clamp(32px,4vw,56px)]" aria-labelledby="glossary-h">
        <div className="herohead">
          <div className="herohead__title">
            <EnterTitle id="glossary-h" className="h1">
              The FRC glossary: every acronym you’ll hear in the pit
            </EnterTitle>
          </div>
          <div className="herohead__body">
            <p className="lead mt-6" data-enter-item="1">
              {GLOSSARY.length.toLocaleString()} terms in{" "}
              {GLOSSARY_CATEGORIES.length} categories, covering {lettersCovered}{" "}
              of the 26 letters. Each one is explained the way somebody would
              explain it across a workbench, not the way the manual defines it.
            </p>
            <div className="mt-4" data-enter-item="2">
              <Link href="/guides" className="tlink">
                <span>Browse the lessons</span>
                <Arrow />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ===================== THE LIST =====================
          The browser owns its own search field, filters and rows. */}
      <section className="wrap pb-[var(--padb)] pt-[clamp(40px,5vw,64px)]">
        <GlossaryBrowser terms={GLOSSARY} categories={GLOSSARY_CATEGORIES} />
      </section>
    </>
  );
}
