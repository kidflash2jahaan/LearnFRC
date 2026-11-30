"use client";

import * as React from "react";

/**
 * The last-resort error page.
 *
 * `global-error` replaces the root layout, so globals.css never loads and
 * `next/font` never runs: nothing here can use a class or a CSS variable. The
 * Pit Lane look is restated in inline styles from the same values (the
 * ground, a white card with a 1px line, ink text, the green button with ink
 * text), on the system font stack. It is the one file allowed to restate the
 * system instead of using it, and only because it cannot use it.
 *
 * Metadata exports are not supported in a client error boundary, so the title
 * is the React `<title>` element, per this fork's error.js reference.
 */

const GROUND = "#F3F6F4";
const SURFACE = "#FFFFFF";
const SUNK = "#E8EDEA";
const LINE = "#D6DED9";
const INK = "#14201A";
const MUTED = "#56635C";
const GO = "#34C470";
const GO_INK = "#137A40";

const SANS =
  "'Funnel Sans', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const DISPLAY =
  "'Funnel Display', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

export default function GlobalError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  React.useEffect(() => {
    // Error emails are disabled; log locally only.
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
          boxSizing: "border-box",
          background: GROUND,
          color: INK,
          fontFamily: SANS,
          fontSize: 16,
          lineHeight: 1.6,
          WebkitFontSmoothing: "antialiased",
        }}
      >
        <title>Something went wrong · LearnFRC</title>

        <div
          style={{
            maxWidth: 520,
            width: "100%",
            boxSizing: "border-box",
            padding: "32px 28px",
            background: SURFACE,
            border: `1px solid ${LINE}`,
            borderRadius: 22,
          }}
        >
          <p style={{ margin: 0, display: "flex", alignItems: "center", gap: 5, fontFamily: DISPLAY, fontWeight: 700, fontSize: 20, letterSpacing: "-0.04em" }}>
            <span>learn</span>
            <span style={{ fontSize: 13, letterSpacing: "0.01em", background: GO, color: INK, borderRadius: 6, padding: "4px 5px 3px" }}>FRC</span>
          </p>

          <h1
            style={{
              margin: "24px 0 0",
              fontFamily: DISPLAY,
              fontSize: 32,
              fontWeight: 500,
              letterSpacing: "-0.025em",
              lineHeight: 1.08,
            }}
          >
            The site couldn&rsquo;t load this page
          </h1>

          <p style={{ margin: "14px 0 0", color: MUTED, fontSize: 17, lineHeight: 1.55 }}>
            This goes deeper than a single page, so there is nothing on screen to fall back to.
            Try it again. If it keeps happening, give it a minute and come back.
          </p>

          {error.digest && (
            <p
              style={{
                margin: "20px 0 0",
                paddingTop: 16,
                borderTop: `1px solid ${LINE}`,
                fontSize: 14,
                color: MUTED,
              }}
            >
              Error code{" "}
              <code style={{ background: SUNK, color: INK, borderRadius: 6, padding: "2px 6px", fontSize: 13 }}>
                {error.digest}
              </code>
            </p>
          )}

          <button
            type="button"
            onClick={() => unstable_retry()}
            style={{
              marginTop: 26,
              minHeight: 52,
              padding: "0 22px",
              cursor: "pointer",
              fontFamily: SANS,
              fontWeight: 500,
              fontSize: 16,
              color: INK,
              background: GO,
              border: "1px solid transparent",
              borderRadius: 14,
              outlineColor: GO_INK,
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
