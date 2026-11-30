import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

/**
 * Shared font loader for every Open Graph image, so a link preview is set in
 * the site's own faces rather than next/og's default sans.
 *
 * The same two families and jobs as the site: Funnel Display for headlines
 * (500) and the wordmark (700), Funnel Sans for running text (400) and labels
 * (500). These are static instances of the variable Google Fonts files at
 * those four weights, latin subset, saved as WOFF (Satori can't read a
 * variable font's other weights or decompress WOFF2). Both are OFL.
 *
 * WHY THIS ISN'T `fetch(new URL(...))`
 * ------------------------------------
 * Turbopack rewrites `new URL("./x.woff", import.meta.url)` to the asset it
 * emitted into the *server* build output, a `file:` URL, e.g.
 *   file:///…/.next/dev/server/assets/funnel-display-500.0qba4ek51r-in.woff
 * Node's fetch (undici) does not implement the `file:` protocol: it throws
 * `TypeError: fetch failed` with `cause: Error: not implemented... yet...`.
 * The old try/catch swallowed that, returned undefined, and every OG image
 * site-wide silently rendered in the fallback sans, including in production.
 *
 * So: resolve the asset through the bundler exactly as before (that part was
 * fine, and it's what guarantees the .woff ships with the server bundle), then
 * read it off disk with fs. The http(s)/data branch is kept so the loader still
 * works if the asset is ever emitted as a URL instead (edge runtime).
 *
 * The URLs are built at module scope with *literal* specifiers, because a
 * dynamic specifier is not statically analysable, so the bundler would not
 * emit the asset and production would 404.
 *
 * These are WOFF, not WOFF2. Satori, which is what renders an ImageResponse,
 * cannot decompress WOFF2, and it fails by drawing nothing rather than by
 * throwing.
 */

/** Headlines (500) and the wordmark (700). */
export const OG_DISPLAY = "Funnel Display";
/** Running text (400) and labels, counts and the domain line (500). */
export const OG_TEXT = "Funnel Sans";
/** Compat: the old name for the label face. Same family as OG_TEXT now. */
export const OG_MONO = OG_TEXT;

type OgFont = {
  name: string;
  data: ArrayBuffer | Buffer;
  weight: 400 | 500 | 700;
  style: "normal";
};

const SOURCES = [
  {
    name: OG_DISPLAY,
    weight: 500 as const,
    url: new URL("./funnel-display-500.woff", import.meta.url),
  },
  {
    name: OG_DISPLAY,
    weight: 700 as const,
    url: new URL("./funnel-display-700.woff", import.meta.url),
  },
  {
    name: OG_TEXT,
    weight: 400 as const,
    url: new URL("./funnel-sans-400.woff", import.meta.url),
  },
  {
    name: OG_TEXT,
    weight: 500 as const,
    url: new URL("./funnel-sans-500.woff", import.meta.url),
  },
];

let cache: OgFont[] | undefined;

async function readAsset(url: URL): Promise<ArrayBuffer | Buffer> {
  if (url.protocol === "file:") return readFile(fileURLToPath(url));
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url.href} responded ${res.status}`);
  return res.arrayBuffer();
}

export async function ogFonts(): Promise<OgFont[] | undefined> {
  if (cache) return cache;
  try {
    const loaded = await Promise.all(
      SOURCES.map(async ({ name, weight, url }) => ({
        name,
        data: await readAsset(url),
        weight,
        style: "normal" as const,
      })),
    );
    cache = loaded;
    return cache;
  } catch (err) {
    // Loud, always: a silent fallback here is what let the brand font go
    // missing from every link preview on the site for weeks.
    console.error("[og-font] failed to load the Funnel faces for OG images:", err);
    if (process.env.NODE_ENV === "development") {
      // In dev, fail the image outright so the regression is impossible to
      // miss. In production we still degrade to the default sans rather than
      // 500-ing and breaking every link preview.
      throw err;
    }
    return undefined;
  }
}
