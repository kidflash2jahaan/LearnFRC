import type { CSSProperties } from "react";
import { Toaster } from "sonner";
import { ThemeProvider } from "@/components/theme-provider";
import { CommandPalette } from "@/components/search/command-palette";

/**
 * A toast: a white surface, 1px line, 14px radius and the overlay shadow,
 * the same as the menus and the palette.
 *
 * The styles go on `toastOptions.style` rather than a class, deliberately.
 * Sonner injects its own stylesheet unlayered, and everything this project
 * writes lives in a Tailwind cascade layer, so a class would always lose to
 * sonner's defaults. An inline style wins outright.
 *
 * `richColors` stays off: green is the one accent and means "on", so a toast
 * never paints itself a status colour. Sonner's own type icon tells a success
 * from an error.
 */
const SLIP: CSSProperties = {
  background: "var(--surface)",
  color: "var(--ink)",
  border: "1px solid var(--line)",
  borderRadius: "var(--r-m)",
  boxShadow: "var(--shadow-float)",
  fontFamily: "var(--f-text)",
  fontSize: "15px",
  lineHeight: "1.45",
};

// The close button and the swipe affordance read these off the container.
const TOASTER_VARS = {
  "--normal-bg": "var(--surface)",
  "--normal-text": "var(--ink)",
  "--normal-border": "var(--line)",
  "--border-radius": "var(--r-m)",
} as CSSProperties;

/**
 * Everything the whole site mounts once, below the root layout.
 *
 * This is a Server Component: the three things inside it are their own client
 * boundaries, so wrapping them in a fourth one would have pulled the entire
 * page tree across with it for no reason.
 */
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      {children}
      <CommandPalette />
      <Toaster
        position="top-center"
        closeButton
        style={TOASTER_VARS}
        toastOptions={{ style: SLIP }}
      />
    </ThemeProvider>
  );
}
