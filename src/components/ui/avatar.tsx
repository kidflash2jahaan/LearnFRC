"use client";

import * as AvatarPrimitive from "@radix-ui/react-avatar";
import { cn } from "@/lib/utils";

/**
 * A person: their initials in a sunk circle. Identity comes from the
 * initials, not from a colour, so it never competes with the one green.
 *
 * Initials only, never a photo (src/lib/app/avatar.ts): there is no `src`, so
 * no caller can hand it one, and no image URL reaches the browser through it.
 * `seed` is accepted for callers that pass it and has no visual effect.
 */
export function Avatar({
  name,
  className,
}: {
  name?: string | null;
  className?: string;
  seed?: string;
}) {
  const initials = (name || "?")
    .split(" ")
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  // `h-10 w-10` rather than `size-10`: tailwind-merge does not treat `size-*`
  // as conflicting with a caller's `h-* w-*`, and nine call sites resize this.
  return (
    <AvatarPrimitive.Root className={cn("avatar h-10 w-10 shrink-0 text-[13px]", className)}>
      <AvatarPrimitive.Fallback className="grid size-full place-items-center leading-none">
        {initials}
      </AvatarPrimitive.Fallback>
    </AvatarPrimitive.Root>
  );
}
