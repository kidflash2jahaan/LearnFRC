import type { Metadata } from "next";
import { getSession } from "@/lib/auth";
import { getToolScenarios } from "@/lib/queries";
import { JsonLd } from "@/components/json-ld";
import { ToolCTA } from "@/components/tools/tool-cta";
import Calculator from "./_calculator";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://learnfrc.com";

export const metadata: Metadata = {
  title: "FRC Structural Deflection Calculator: Tube & Arm Sag / Bending",
  description:
    "Free FRC deflection calculator. Enter beam type, material (6061-T6 aluminum or steel), cross-section, length, and load to get tip/center sag, bending stress, and a safety factor. Works for arms, elevators, and drivetrain rails. Beam-mechanics formulas, sourced material properties.",
  alternates: { canonical: `${SITE}/tools/frc-deflection-calculator` },
  openGraph: {
    images: [{ url: `${SITE}/opengraph-image`, width: 1200, height: 630 }],
    title: "FRC Structural Deflection Calculator (Free) · LearnFRC",
    description:
      "Will your arm or rail sag? Enter geometry + load for deflection, bending stress, and a safety factor.",
    url: `${SITE}/tools/frc-deflection-calculator`,
    type: "website",
  },
};

/**
 * Shell only. The root layout already owns the page's <main> landmark, so this
 * renders a fragment: a second one would break the skip link and every screen
 * reader's "jump to main" affordance.
 *
 * The calculator draws its own full-width bands (some of them ruled edge to
 * edge), so it is deliberately NOT wrapped in a gutter container here. Each
 * band puts its own wrap inside itself.
 */
export default async function Page() {
  const { user } = await getSession();
  const scenarios = user ? await getToolScenarios(user, "frc-deflection-calculator") : [];
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: "FRC Structural Deflection Calculator",
          applicationCategory: "UtilityApplication",
          operatingSystem: "Web",
          url: `${SITE}/tools/frc-deflection-calculator`,
          description:
            "Free FRC beam-deflection and bending-stress calculator for arms, elevators, and rails.",
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
          publisher: { "@type": "Organization", name: "LearnFRC", url: SITE },
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: SITE },
            { "@type": "ListItem", position: 2, name: "Tools", item: `${SITE}/tools` },
            {
              "@type": "ListItem",
              position: 3,
              name: "Structural Deflection",
              item: `${SITE}/tools/frc-deflection-calculator`,
            },
          ],
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: [
            {
              "@type": "Question",
              name: "How much will my FRC arm or elevator deflect?",
              acceptedAnswer: {
                "@type": "Answer",
                text: "Deflection depends on the load, the unsupported length, how the beam is supported, and the material and cross-section's stiffness (its area moment of inertia). Long cantilevered arms made from small tubes deflect the most. Enter your geometry, material, and load above to get the tip or center sag in inches, plus the bending stress and a safety factor.",
              },
            },
            {
              "@type": "Question",
              name: "Is aluminum or steel better for FRC structure?",
              acceptedAnswer: {
                "@type": "Answer",
                text: "It depends on your priority. Steel is about three times stiffer than aluminum for the same shape, so it deflects less, but it is also roughly three times denser. Aluminum (usually 6061-T6) gives far better stiffness-per-weight, which is why most FRC structure is aluminum: you add stiffness with a larger cross-section rather than by switching to steel.",
              },
            },
            {
              "@type": "Question",
              name: "What is a good safety factor for FRC parts?",
              acceptedAnswer: {
                "@type": "Answer",
                text: "A safety factor of at least 2 against yield is a common rule of thumb for FRC structural parts, and more for anything subject to impact or near a person's hands. A factor below 1 means the part is predicted to yield under the given load. This calculator reports the factor so you can add material wherever it is marginal.",
              },
            },
          ],
        }}
      />
      <Calculator authed={!!user} scenarios={scenarios} />
      <ToolCTA
        authed={!!user}
        related={[
          { href: "/tools/frc-tipping-calculator", label: "Tip-over & stability" },
          { href: "/blog/frc-elevator-arm-design-guide", label: "Elevator & arm design guide" },
          { href: "/guides", label: "All FRC guides" },
        ]}
      />
    </>
  );
}
