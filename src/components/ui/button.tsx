import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils";

/**
 * The Pit Lane buttons as a component. The class names do the work
 * (`.btn` + a variant), so a plain <Link className="btn btn--go"> is the
 * same button.
 *
 *   go      the one main action on a screen: green, ink text
 *   ink     a strong second action, or the main action inside a card
 *   line    the secondary action
 *   ghost   a quiet action in a toolbar or a card footer
 *   night   the secondary action on a dark band
 *   danger  delete, leave, remove
 *
 * The old variant names still resolve, so existing callers keep working:
 * brand/primary/accent/success are go, outline/secondary/warning are line,
 * destructive is danger.
 */
const VARIANTS: Record<string, string> = {
  go: "btn btn--go",
  ink: "btn btn--ink",
  line: "btn btn--line",
  ghost: "btn btn--ghost",
  night: "btn btn--night",
  danger: "btn btn--danger",
  // old names
  brand: "btn btn--go",
  primary: "btn btn--go",
  accent: "btn btn--go",
  success: "btn btn--go",
  outline: "btn btn--line",
  secondary: "btn btn--line",
  warning: "btn btn--line",
  destructive: "btn btn--danger",
};

/** sm is 44px (the touch floor), md 52px, lg 56px. */
const SIZES: Record<string, string> = {
  sm: "btn--sm",
  md: "",
  lg: "btn--lg",
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof VARIANTS | (string & {});
  size?: keyof typeof SIZES | (string & {});
  /** Stretch to the container's width. */
  full?: boolean;
  asChild?: boolean;
  ref?: React.Ref<HTMLButtonElement>;
}

export function Button({
  className,
  variant = "go",
  size = "md",
  full = false,
  asChild = false,
  ref,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      ref={ref}
      className={cn(
        VARIANTS[variant] ?? VARIANTS.go,
        SIZES[size] ?? SIZES.md,
        full && "btn--full",
        className,
      )}
      {...props}
    />
  );
}
