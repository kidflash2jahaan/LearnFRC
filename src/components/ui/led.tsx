import { cn } from "@/lib/utils";

/**
 * The robot-enabled light. It marks "on", "start here", "selected", "done"
 * and "saved", and nothing else: the green always means a state.
 *
 * Off by default. `on` lights it. It also lights by itself when its parent
 * is `.is-on`, `[aria-current]`, `[aria-pressed="true"]`, `[aria-selected="true"]`
 * or `[aria-checked="true"]`, so a pressed chip or the current lesson in a
 * list lights its LED with no extra prop. `pulse` breathes while on: only for
 * live states (someone online, a match running). `tone="stop"` for a failed
 * state. Decorative, so it is hidden from assistive tech; the words beside it
 * carry the meaning.
 *
 *   <Led on />
 *   <button className="chip" aria-pressed={picked}><Led />Safety</button>
 */
export function Led({
  on = false,
  pulse = false,
  size = "md",
  tone = "go",
  className,
}: {
  on?: boolean;
  pulse?: boolean;
  size?: "sm" | "md";
  tone?: "go" | "stop";
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "led",
        on && "is-on",
        pulse && "led--pulse",
        size === "sm" && "led--sm",
        tone === "stop" && "led--stop",
        className,
      )}
    />
  );
}
