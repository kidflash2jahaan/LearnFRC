"use client";

import { TOUR_VIDEO_ID } from "@/lib/tour-video";
import { stills } from "@/components/ui/stills";
import { YouTubeFacade } from "./youtube-facade";

/**
 * The 60-second tour: a trailer still as the poster, the ad behind it.
 * The homepage links to the tour rather than embedding it (the Pit Lane
 * mockup's call: plain links, no iframe), so this is here for any page that
 * wants the player.
 */
export function VideoTour() {
  return (
    <YouTubeFacade
      videoId={TOUR_VIDEO_ID}
      title="LearnFRC: from week 1 to kickoff, a 60-second tour"
      poster={stills.robotWithPhone.src}
      sizes="(min-width: 1024px) 56vw, 100vw"
      label="1:00"
      playLabel="Play the 60-second LearnFRC tour video"
    />
  );
}
