import { Led } from "@/components/ui/led";

export type OnboardingStep = {
  title: string;
  body: string;
  /** What this step costs you, said in a few words under the body. */
  out: string;
};

/**
 * How a team ends up on here: one frame split three ways, because the point
 * is that there's no setup, so it isn't three separate objects. Step one's
 * LED is on: it's the only step you actually do.
 *
 * Server Component.
 */
export function OnboardingStrip({ steps }: { steps: OnboardingStep[] }) {
  return (
    <ol className="frame grid lg:grid-cols-3">
      {steps.map((step, i) => (
        <li
          key={step.title}
          className={`flex flex-col p-[var(--card-pad)] ${
            i > 0 ? "border-t border-line lg:border-l lg:border-t-0" : ""
          }`}
        >
          <Led on={i === 0} />
          <h3 className="h3 mt-5">{step.title}</h3>
          <p className="mt-2.5 mb-6 text-[15.5px] leading-[1.55] text-muted">{step.body}</p>
          <p className="label mt-auto border-t border-line pt-4">{step.out}</p>
        </li>
      ))}
    </ol>
  );
}
