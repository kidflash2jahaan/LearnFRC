import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

/**
 * Pit Lane for link previews. Satori (what renders an ImageResponse) can't
 * read CSS variables, so the palette is restated here from globals.css, and
 * every OG image on the site imports it from this one file.
 */
export const OG = {
  ground: "#F3F6F4",
  surface: "#FFFFFF",
  sunk: "#E8EDEA",
  line: "#D6DED9",
  ink: "#14201A",
  muted: "#56635C",
  go: "#34C470",
  goInk: "#137A40",
  goSoft: "#DDF3E5",
  night: "#14201A",
  nightMuted: "#A9B8B0",
} as const;

/*
 * The trailer still that leads the default card: the lit 5835 robot on a
 * dark field. Resolved through the bundler with a literal specifier (so the
 * file ships with the server bundle), then read off disk, the same way
 * _og/font.ts loads its fonts and for the same reason.
 */
const ROBOT = new URL("../../../public/images/trailer/robot-on-field.jpg", import.meta.url);

let robotCache: string | null | undefined;

async function readAsset(url: URL): Promise<Buffer> {
  if (url.protocol === "file:") return readFile(fileURLToPath(url));
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url.href} responded ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

/** The robot still as a data URI, or null if it can't be read (the card then drops the photo). */
export async function ogRobotStill(): Promise<string | null> {
  if (robotCache !== undefined) return robotCache;
  try {
    const buf = await readAsset(ROBOT);
    robotCache = `data:image/jpeg;base64,${buf.toString("base64")}`;
  } catch (err) {
    console.error("[og] could not read the trailer still for the link preview:", err);
    robotCache = null;
  }
  return robotCache;
}
