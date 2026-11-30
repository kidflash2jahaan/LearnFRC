import { ImageResponse } from "next/og";
import { getArticles } from "@/lib/queries";
import { ogFonts, OG_DISPLAY, OG_TEXT } from "@/app/_og/font";
import { OG } from "@/app/_og/pit-lane";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "LearnFRC article";

/**
 * An article's link preview in Pit Lane: the pit-floor ground, a white card
 * with a 1px line, the reading time as a small label, the title large in
 * Funnel Display, and the wordmark with its green FRC box at the foot beside
 * the domain and the lit LED.
 *
 * Deliberately not the site card with a different headline: the site card
 * leads with the robot still because it introduces the whole site. This one
 * is a single article, so the title gets the whole width.
 */

/**
 * Keep long headlines inside the card. Satori has no line-clamp, so we clamp
 * by character count and step the type down. Together these cap the title
 * block at about three lines for every article.
 */
const MAX_TITLE_CHARS = 108;

function clampTitle(title: string): string {
  if (title.length <= MAX_TITLE_CHARS) return title;
  return `${title.slice(0, MAX_TITLE_CHARS).trimEnd()}…`;
}

function titleFontSize(len: number): number {
  if (len <= 34) return 80;
  if (len <= 58) return 68;
  if (len <= 82) return 58;
  return 50;
}

export default async function Image({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = (await getArticles()).find((x) => x.slug === slug);
  const title = clampTitle(article?.title ?? "FRC Article");
  const readMins = article?.readMins;
  const fonts = await ogFonts();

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
            padding: "52px 60px 46px",
            background: OG.surface,
            border: `1px solid ${OG.line}`,
            borderRadius: 22,
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: 26,
              fontWeight: 500,
              color: OG.muted,
            }}
          >
            {readMins ? `Article, ${readMins} min read` : "Article, free to read"}
          </div>

          <div
            style={{
              fontFamily: OG_DISPLAY,
              fontSize: titleFontSize(title.length),
              fontWeight: 500,
              lineHeight: 1.05,
              letterSpacing: "-0.03em",
              maxWidth: 1000,
              display: "flex",
              overflow: "hidden",
            }}
          >
            {title}
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              paddingTop: 26,
              borderTop: `1px solid ${OG.line}`,
            }}
          >
            {/* wordmark */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                fontFamily: OG_DISPLAY,
                fontWeight: 700,
                fontSize: 36,
                letterSpacing: "-0.04em",
              }}
            >
              <span>learn</span>
              <span
                style={{
                  marginLeft: 6,
                  padding: "5px 8px 4px",
                  fontSize: 24,
                  letterSpacing: "0.01em",
                  background: OG.go,
                  color: OG.ink,
                  borderRadius: 8,
                  display: "flex",
                }}
              >
                FRC
              </span>
            </div>

            <div style={{ display: "flex", alignItems: "center", fontSize: 24, fontWeight: 500 }}>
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
        </div>
      </div>
    ),
    { ...size, fonts }
  );
}
