import { ImageResponse } from "next/og";
import { DEPT_CATALOG } from "@/lib/dept-catalog";
import { ogFonts, OG_DISPLAY, OG_TEXT } from "@/app/_og/font";
import { OG, ogRobotStill } from "@/app/_og/pit-lane";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "LearnFRC department";

/**
 * A department's link preview, in the same construction as the site-wide
 * card so a preview is recognisably the same thing: the pit-floor ground,
 * the wordmark, the department's name and tagline on the left, and the lit
 * 5835 robot from the trailer in a rounded frame on the right. No caption,
 * no tilt, no tape. Satori can't read CSS variables, so the colours come
 * from _og/pit-lane.ts.
 */
export default async function Image({
  params,
}: {
  params: Promise<{ department: string }>;
}) {
  const { department } = await params;
  const entry = DEPT_CATALOG.find((d) => d.slug === department);
  const name = entry?.name ?? "FRC Department";
  const tagline = entry?.tagline ?? "Every job on an FRC team, written down.";
  const [fonts, robot] = await Promise.all([ogFonts(), ogRobotStill()]);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: OG.ground,
          fontFamily: OG_TEXT,
          color: OG.ink,
          padding: 40,
        }}
      >
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "28px 40px 28px 28px",
          }}
        >
          {/* wordmark */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              fontFamily: OG_DISPLAY,
              fontWeight: 700,
              fontSize: 40,
              letterSpacing: "-0.04em",
            }}
          >
            <span>learn</span>
            <span
              style={{
                marginLeft: 7,
                padding: "6px 9px 5px",
                fontSize: 27,
                letterSpacing: "0.01em",
                background: OG.go,
                color: OG.ink,
                borderRadius: 9,
                display: "flex",
              }}
            >
              FRC
            </span>
          </div>

          <div style={{ display: "flex", flexDirection: "column" }}>
            <div
              style={{
                fontFamily: OG_DISPLAY,
                fontSize: name.length > 26 ? 56 : 68,
                fontWeight: 500,
                lineHeight: 1.04,
                letterSpacing: "-0.03em",
                maxWidth: 600,
                display: "flex",
              }}
            >
              {name}
            </div>
            <div
              style={{
                marginTop: 22,
                fontSize: 26,
                lineHeight: 1.4,
                color: OG.muted,
                maxWidth: 580,
                display: "flex",
              }}
            >
              {tagline}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              fontSize: 24,
              fontWeight: 500,
              color: OG.ink,
            }}
          >
            <div
              style={{
                width: 14,
                height: 14,
                borderRadius: 7,
                background: OG.go,
                boxShadow: `0 0 0 5px ${OG.goSoft}`,
                marginRight: 16,
                display: "flex",
              }}
            />
            Free to read, no account needed
            <span style={{ color: OG.muted, marginLeft: 14 }}>learnfrc.com</span>
          </div>
        </div>

        {robot ? (
          <div
            style={{
              width: 470,
              height: 550,
              display: "flex",
              borderRadius: 22,
              overflow: "hidden",
              background: OG.night,
            }}
          >
            {/* The still at its own 16:9 at the frame's height, shifted so the
                robot sits in the middle: Satori ignores object-position. */}
            <img
              src={robot}
              width={978}
              height={550}
              alt=""
              style={{ width: 978, height: 550, marginLeft: -122, flexShrink: 0 }}
            />
          </div>
        ) : null}
      </div>
    ),
    { ...size, fonts }
  );
}
