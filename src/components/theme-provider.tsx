/**
 * The theme boundary. There is exactly one theme: Pit Lane, light.
 *
 * No theme runtime and no dark mode: `color-scheme: light` on :root in
 * globals.css paints the browser's own chrome to match, and the `dark:`
 * variant compiles to a selector that never matches. Dark surfaces on the
 * site are bands (`.band-night`), not a mode.
 *
 * The component stays because it is the honest place for the site to say it
 * has one theme. It holds no state, so it is a Server Component and costs the
 * client nothing.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
