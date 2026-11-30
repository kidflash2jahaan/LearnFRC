"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { MinusIcon, PlusIcon } from "@/components/ui/icons";

/**
 * A number with a minus and a plus (teeth on a gear, a team size). The
 * buttons squash on press; the field still takes typing. The value is
 * clamped to [min, max] on every step and when the field loses focus.
 *
 *   <Stepper id="t1" label="Pinion teeth" value={t1} onChange={setT1} min={8} max={40} />
 */
export function Stepper({
  id,
  label,
  value,
  onChange,
  min = 0,
  max = 999,
  step = 1,
  name,
  decLabel,
  incLabel,
  className,
}: {
  id: string;
  label: React.ReactNode;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  name?: string;
  /** Spoken name of the minus button, e.g. "One tooth fewer". */
  decLabel?: string;
  /** Spoken name of the plus button, e.g. "One tooth more". */
  incLabel?: string;
  className?: string;
}) {
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  const [draft, setDraft] = React.useState<string | null>(null);

  return (
    <div className={cn("field", className)}>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <div className="stepper__box">
        <button
          type="button"
          aria-label={decLabel ?? "Decrease"}
          aria-controls={id}
          disabled={value <= min}
          onClick={() => onChange(clamp(value - step))}
        >
          <MinusIcon />
        </button>
        <input
          id={id}
          name={name}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          step={step}
          value={draft ?? String(value)}
          onChange={(e) => {
            setDraft(e.target.value);
            const n = Number(e.target.value);
            if (e.target.value !== "" && Number.isFinite(n) && n >= min && n <= max) onChange(n);
          }}
          onBlur={() => {
            if (draft !== null) {
              const n = Number(draft);
              onChange(clamp(Number.isFinite(n) && draft !== "" ? n : value));
              setDraft(null);
            }
          }}
        />
        <button
          type="button"
          aria-label={incLabel ?? "Increase"}
          aria-controls={id}
          disabled={value >= max}
          onClick={() => onChange(clamp(value + step))}
        >
          <PlusIcon />
        </button>
      </div>
    </div>
  );
}
