import type { MetadataRoute } from "next";

/**
 * `background_color` is the Pit Lane ground and `theme_color` matches the
 * `themeColor` viewport export in the root layout, so the splash screen, the
 * Android status bar and the page edge are all the same colour. They used to
 * be `#060912`, a near-black left over from a design several rebuilds ago,
 * which meant launching the app flashed black before a light page faded in.
 *
 * The installed app's name now matches the root layout's `metadata.title`
 * default character for character, which it did not before: the two disagreed
 * on both the wording and the dash, so a home-screen icon and a browser tab
 * showed the site under two different names.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "LearnFRC, every job on an FRC team, written down",
    short_name: "LearnFRC",
    description:
      "The complete, structured guide to mastering every department of the FIRST Robotics Competition.",
    start_url: "/",
    display: "standalone",
    background_color: "#F3F6F4",
    theme_color: "#F3F6F4",
    categories: ["education", "productivity"],
  };
}
