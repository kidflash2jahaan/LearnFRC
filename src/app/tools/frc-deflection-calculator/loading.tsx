import { ToolPageSkeleton } from "@/components/tools/tool-skeleton";

/**
 * Fallback for /tools/frc-deflection-calculator.
 *
 * The page awaits getSession(), so it's never prerendered and navigation
 * blocks until that resolves. The shared skeleton is the real page's shape
 * in order (header and still, inputs beside the result, the section under
 * them), so nothing jumps when the calculator arrives.
 */
export default function DeflectionCalculatorLoading() {
  return <ToolPageSkeleton fields={8} />;
}
