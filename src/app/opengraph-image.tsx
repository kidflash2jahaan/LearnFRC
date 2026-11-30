import { ImageResponse } from "next/og";
import { ogFonts, OG_DISPLAY, OG_TEXT } from "@/app/_og/font";
import { OG, ogRobotStill } from "@/app/_og/pit-lane";
import { getOverviewStats } from "@/lib/queries";

export const alt =
  "LearnFRC: free lessons for every job on an FIRST Robotics Competition team";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * The link preview in Pit Lane: the pit-floor ground, the wordmark with its
 * green FRC box, the headline and the live counts on the left, and the lit
 * 5835 robot from the trailer in a rounded frame on the right. No caption on
 * the photo, no tilt, no tape.
 */
export default async function Image() {
  // This card is what every shared link renders, so a stale count here travels
  // further than one on a page. Read it, and fall back to the previous known
  // figures only if the query fails, since an OG image cannot show an error.
  const { lessonCount, deptCount } = await getOverviewStats().catch(() => ({
    lessonCount: 394,
    deptCount: 11,
  }));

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
          <div style={{ display: "flex", alignItems: "center", fontFamily: OG_DISPLAY, fontWeight: 700, fontSize: 40, letterSpacing: "-0.04em" }}>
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
            {/* Broken by hand into three even lines: Satori has no
                text-wrap: balance, and its own wrap leaves "team" alone. */}
            <div
              style={{
                fontFamily: OG_DISPLAY,
                fontSize: 64,
                fontWeight: 500,
                lineHeight: 1.04,
                letterSpacing: "-0.03em",
                display: "flex",
                flexDirection: "column",
              }}
            >
              <span>Free lessons for</span>
              <span>every job on</span>
              <span>an FRC team</span>
            </div>
            <div
              style={{
                marginTop: 24,
                fontSize: 27,
                lineHeight: 1.4,
                color: OG.muted,
                display: "flex",
              }}
            >
              {`${lessonCount.toLocaleString()} lessons in ${deptCount} departments, each with a short quiz. No account needed to read.`}
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", fontSize: 24, fontWeight: 500, color: OG.ink }}>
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
            learnfrc.com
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
