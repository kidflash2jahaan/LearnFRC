import { Led } from "@/components/ui/led";
import { RECORDING_BADGE } from "@/lib/classes/notice";

/**
 * The badge that stays on screen for the whole class (section 6.5): a lit red
 * light, "Recorded", and who records and reviews it. It sits in the room's own
 * bar, outside the video, so nothing in the meeting can hide it. The UI Kit's
 * own recording indicator also shows while the recorder runs.
 *
 * The light is the stop tone: a recording light is a state people already
 * know, and red in this system is only ever a state. It holds still.
 */
export function RecordingBadge() {
  return (
    <p className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[14px] leading-snug">
      <Led on tone="stop" size="sm" />
      <b className="font-medium">{RECORDING_BADGE.label}</b>
      <span className="text-muted">{RECORDING_BADGE.detail}</span>
    </p>
  );
}
