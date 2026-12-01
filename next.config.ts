import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // hide the floating dev-tools indicator so local review matches production
  devIndicators: false,
  // YouTube thumbnails for lesson videos that have no poster of our own
  images: { remotePatterns: [{ protocol: "https", hostname: "i.ytimg.com", pathname: "/vi/**" }] },
  async redirects() {
    // Old department slugs that still exist in early external links
    // (pre-rename staging URLs shared on Chief Delphi etc.).
    return [
      {
        source: "/guides/electrical",
        destination: "/guides/electrical-wiring",
        permanent: true,
      },
      {
        source: "/guides/electrical/:path*",
        destination: "/guides/electrical-wiring/:path*",
        permanent: true,
      },
      {
        source: "/guides/programming-controls-sensors",
        destination: "/guides/programming-software",
        permanent: true,
      },
      {
        source: "/guides/programming-controls-sensors/:path*",
        destination: "/guides/programming-software/:path*",
        permanent: true,
      },
      // FIRST renamed the Dean's List Award to the FIRST Leadership Award for
      // the 2026 season, and the glossary term (and so its slug) followed.
      {
        source: "/glossary/deans-list-award",
        destination: "/glossary/first-leadership-award",
        permanent: true,
      },
      // Truncated external link (the trailing "first" was lost when the URL
      // was shared). It is not generated anywhere in this repo or in the
      // content database, so a redirect is the only place it can be fixed.
      {
        source: "/guides/getting-started/what-first-and-frc-are/what-is-",
        destination: "/guides/getting-started/what-first-and-frc-are/what-is-first",
        permanent: true,
      },
      // /fact-check was the running total of lessons carrying the verified
      // mark. The mark is gone, so the page is too; the corrections log is the
      // public record of what has been checked and fixed.
      {
        source: "/fact-check",
        destination: "/corrections",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
