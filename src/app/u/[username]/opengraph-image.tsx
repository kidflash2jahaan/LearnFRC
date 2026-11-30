import { ImageResponse } from "next/og";
import { ogFonts, OG_DISPLAY, OG_TEXT } from "@/app/_og/font";
import { OG } from "@/app/_og/pit-lane";

export const alt = "LearnFRC profile";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * Somebody's profile, as a link preview, in Pit Lane: the pit-floor ground,
 * the wordmark with its green FRC box, the handle large, the team as a chip,
 * and the level in a white card on the right. The green appears twice and
 * means what it always means: the FRC box and the "on" LED by the domain.
 *
 * Every element with children carries `display: flex`, because Satori has no
 * block layout and silently drops what it cannot lay out.
 *
 * Data fetching is untouched: same service-role read, same three-column
 * allow-list, same 3s abort, same fall back to the bare handle.
 */
export default async function Image({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;

  let name = username;
  let team: number | null = null;
  let xp = 0;
  try {
    // Service-role, not the anon key: `profiles` is no longer SELECTable by the
    // anon API role, and this card has to render for logged-out visitors and
    // link-unfurling crawlers. Only the three fields the card actually paints
    // are requested. The key bypasses RLS and column grants, so this list IS
    // the access control. Never `select("*")`, never `full_name`.
    //
    // The 3s abort stays: a slow database must degrade to the generic card, not
    // stall OG generation.
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3000);
    const res = await fetch(
      `${url}/rest/v1/profiles?username=eq.${encodeURIComponent(
        username
      )}&select=username,team_number,xp`,
      {
        headers: { apikey: key, Authorization: `Bearer ${key}` },
        cache: "no-store",
        signal: ctrl.signal,
      }
    ).finally(() => clearTimeout(timer));
    const rows = await res.json();
    const p = Array.isArray(rows) ? rows[0] : null;
    if (p) {
      name = p.username || username;
      team = p.team_number ?? null;
      xp = p.xp ?? 0;
    }
  } catch {
    /* fall back to defaults */
  }

  const level = Math.floor(xp / 100) + 1;
  const fonts = await ogFonts();

  // A long handle would otherwise run off the card. Satori has no ellipsis, so
  // the type steps down instead of overflowing.
  const handle = `@${name}`;
  const handleSize =
    handle.length > 24 ? 42 : handle.length > 18 ? 52 : handle.length > 12 ? 64 : 84;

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
            padding: "28px 48px 28px 28px",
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

          {/* the handle, and the team under it */}
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div
              style={{
                display: "flex",
                fontFamily: OG_DISPLAY,
                fontWeight: 500,
                fontSize: handleSize,
                lineHeight: 1.04,
                letterSpacing: "-0.03em",
              }}
            >
              {handle}
            </div>
            <div
              style={{
                display: "flex",
                marginTop: 22,
                fontSize: 27,
                color: OG.muted,
              }}
            >
              FRC learning profile
            </div>
            {team !== null && (
              <div
                style={{
                  display: "flex",
                  marginTop: 26,
                  padding: "10px 20px",
                  alignSelf: "flex-start",
                  fontSize: 24,
                  fontWeight: 500,
                  color: OG.ink,
                  background: OG.sunk,
                  borderRadius: 999,
                }}
              >
                {`Team ${team}`}
              </div>
            )}
          </div>

          {/* the domain, with the robot-enabled LED */}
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
            {`learnfrc.com/u/${name}`}
          </div>
        </div>

        {/* the level, in a white card */}
        <div
          style={{
            width: 380,
            height: 550,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "40px 40px 36px",
            background: OG.surface,
            border: `1px solid ${OG.line}`,
            borderRadius: 22,
          }}
        >
          <div style={{ display: "flex", fontSize: 24, fontWeight: 500, color: OG.muted }}>
            Level
          </div>
          <div
            style={{
              display: "flex",
              fontFamily: OG_DISPLAY,
              fontWeight: 500,
              fontSize: 190,
              lineHeight: 1,
              letterSpacing: "-0.04em",
              color: OG.ink,
            }}
          >
            {level.toLocaleString("en-US")}
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              paddingTop: 22,
              borderTop: `1px solid ${OG.line}`,
            }}
          >
            <span
              style={{
                fontFamily: OG_DISPLAY,
                fontWeight: 500,
                fontSize: 44,
                letterSpacing: "-0.025em",
              }}
            >
              {xp.toLocaleString("en-US")}
            </span>
            <span style={{ marginLeft: 12, fontSize: 24, color: OG.muted }}>XP</span>
          </div>
        </div>
      </div>
    ),
    { ...size, fonts }
  );
}
