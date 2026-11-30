"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export type SegmentedOption = {
  value: string;
  label: React.ReactNode;
  /** tabs mode: the id of the panel this tab shows (aria-controls). */
  controls?: string;
};

/**
 * A segmented control on a sunk track. The selected segment is a white pill
 * that springs across (the one place a tab indicator moves).
 *
 * `mode="tabs"` (default) is a WAI-ARIA tablist: give each option the id of
 * its panel in `controls`, and render the panels yourself with
 * role="tabpanel" and aria-labelledby={`${id}-${value}`}. `mode="radio"` is a
 * radiogroup for a filter or a unit switch. Both move with the arrow keys,
 * Home and End.
 *
 *   <Segmented
 *     id="lb"
 *     label="Leaderboard"
 *     options={[{ value: "week", label: "This week", controls: "lb-week" }, ...]}
 *     value={tab}
 *     onChange={setTab}
 *   />
 */
export function Segmented({
  id,
  label,
  options,
  value,
  onChange,
  mode = "tabs",
  className,
}: {
  id: string;
  /** Names the group for screen readers. */
  label: string;
  options: SegmentedOption[];
  value: string;
  onChange: (value: string) => void;
  mode?: "tabs" | "radio";
  className?: string;
}) {
  const refs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const index = Math.max(0, options.findIndex((o) => o.value === value));

  const move = (to: number) => {
    const n = options.length;
    const next = ((to % n) + n) % n;
    onChange(options[next].value);
    refs.current[next]?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); move(index + 1); }
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); move(index - 1); }
    else if (e.key === "Home") { e.preventDefault(); move(0); }
    else if (e.key === "End") { e.preventDefault(); move(options.length - 1); }
  };

  const tabs = mode === "tabs";
  return (
    <div
      role={tabs ? "tablist" : "radiogroup"}
      aria-label={label}
      className={cn("seg", className)}
      style={{ "--n": options.length, "--i": index } as React.CSSProperties}
    >
      {options.map((o, i) => {
        const on = i === index;
        return (
          <button
            key={o.value}
            ref={(el) => { refs.current[i] = el; }}
            type="button"
            id={`${id}-${o.value}`}
            role={tabs ? "tab" : "radio"}
            {...(tabs
              ? { "aria-selected": on, "aria-controls": o.controls }
              : { "aria-checked": on })}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={onKeyDown}
          >
            {o.label}
          </button>
        );
      })}
      <span className="seg__ind" aria-hidden="true" />
    </div>
  );
}
