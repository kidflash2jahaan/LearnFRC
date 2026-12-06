import type { Metadata } from "next";
import { getSession } from "@/lib/auth";
import { getToolScenarios } from "@/lib/queries";
import { JsonLd } from "@/components/json-ld";
import { ToolCTA } from "@/components/tools/tool-cta";
import Calculator from "./_calculator";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://learnfrc.com";

export const metadata: Metadata = {
  title: "FRC Current Draw & Brownout Calculator: Motor Current Budget",
  description:
    "Free FRC current-budget and brownout calculator. Add each mechanism's motor current against the 120 A main breaker and the Systemcore or roboRIO brownout line to see what can safely run at once, before you brown out at competition. Uses official FIRST figures and vendor motor specs.",
  alternates: { canonical: `${SITE}/tools/frc-current-budget` },
  openGraph: {
    images: [{ url: `${SITE}/opengraph-image`, width: 1200, height: 630 }],
    title: "FRC Current Budget & Brownout Checker (Free) · LearnFRC",
    description:
      "Total motor current vs the 120 A main breaker and the Systemcore or roboRIO brownout line. Avoid browning out.",
    url: `${SITE}/tools/frc-current-budget`,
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
  const scenarios = user ? await getToolScenarios(user, "frc-current-budget") : [];
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: "FRC Current Budget & Brownout Checker",
          applicationCategory: "UtilityApplication",
          operatingSystem: "Web",
          url: `${SITE}/tools/frc-current-budget`,
          description:
            "Free FRC current-draw and brownout calculator against the 120 A main breaker and the Systemcore or roboRIO brownout line.",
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
              name: "Current Budget & Brownout",
              item: `${SITE}/tools/frc-current-budget`,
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
              name: "What causes an FRC robot to brown out?",
              acceptedAnswer: {
                "@type": "Answer",
                text: "A brownout happens when battery voltage sags below the robot controller's brownout threshold (6.75 V by default on the roboRIO 2.0, and on Systemcore, required from 2027, in its alpha/beta firmware as of Dec 2026) because too much current is being drawn at once, often several motors stalling or accelerating at the same instant. To protect itself, the controller sheds load (PWM and other outputs cut out), so the robot briefly stops responding.",
              },
            },
            {
              "@type": "Question",
              name: "What is the FRC main breaker current limit?",
              acceptedAnswer: {
                "@type": "Answer",
                text: "Every FRC robot runs through a single 120 A main breaker between the battery and the power-distribution board. Sustained draw above 120 A trips it and kills robot power. This tool adds up each mechanism's current so you can see your total against that 120 A ceiling before you're on the field.",
              },
            },
            {
              "@type": "Question",
              name: "How can I prevent brownouts?",
              acceptedAnswer: {
                "@type": "Answer",
                text: "Limit peak current: set current limits on your motor controllers, avoid commanding several high-draw mechanisms to full power simultaneously, use a healthy, freshly-charged battery with clean connections, and keep wire gauge adequate. Budgeting your current draw ahead of time, as this calculator does, is the first step.",
              },
            },
          ],
        }}
      />
      <Calculator authed={!!user} scenarios={scenarios} />
      <ToolCTA
        authed={!!user}
        related={[
          { href: "/tools/frc-wire-gauge-calculator", label: "Wire gauge & voltage drop" },
          { href: "/blog/frc-no-robot-code-driver-station-troubleshooting", label: "“No robot code” fixes" },
          { href: "/guides", label: "All FRC guides" },
        ]}
      />
    </>
  );
}
