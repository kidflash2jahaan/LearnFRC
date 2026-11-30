import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * A static card: surface, 1px line, 22px radius. Padding lives on the parts,
 * so a card can also hold a table or a strip that runs to its edge.
 *
 * `interactive` adds the hover lift (2px, firmer border, a soft shadow). Use
 * it only when the whole card is a link or a button; for a whole-card link
 * prefer `.tile` on the <Link> itself.
 */
export function Card({
  className,
  interactive = false,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { interactive?: boolean }) {
  return <div className={cn("card card--flush", interactive && "lift", className)} {...props} />;
}

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex flex-col gap-2 p-[var(--card-pad)] pb-0", className)} {...props} />;
}

/** An h3 by default, so the base type scale does the sizing. */
export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn("h3", className)} {...props} />;
}

export function CardDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("text-[15px] leading-[1.5] text-[var(--muted)]", className)} {...props} />;
}

export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("p-[var(--card-pad)]", className)} {...props} />;
}

/** Sits under a 1px rule, the way a frame's footer does. */
export function CardFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex min-h-14 items-center gap-3 border-t border-[var(--line)] px-[var(--card-pad)] py-3",
        className,
      )}
      {...props}
    />
  );
}
