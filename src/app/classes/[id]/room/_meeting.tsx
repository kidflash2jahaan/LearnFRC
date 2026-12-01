"use client";

import * as React from "react";
import { RealtimeKitProvider, useRealtimeKitClient } from "@cloudflare/realtimekit-react";
import { RtkMeeting, createDefaultConfig, type UIConfig } from "@cloudflare/realtimekit-react-ui";
import type { ClassRole, ClassRosterEntry } from "@/lib/classes/types";
import { MediaLog } from "./_media-log";
import { RoomControls } from "./_controls";
import { Led } from "@/components/ui/led";

/**
 * The meeting itself (section 6.5), loaded only in the browser by _room.tsx
 * (next/dynamic with ssr: false), since RealtimeKit's UI Kit is web
 * components that need a DOM.
 *
 * Cameras and mics start off (initMeeting's defaults, and switched off again
 * before the join in case the defaults are ignored). We join the meeting
 * ourselves before RtkMeeting mounts, so it opens straight into the call. Left
 * to join by itself it could show its own setup screen: the React wrapper sets
 * props one at a time in JSX order after the element is in the page, and on a
 * second join in the same tab (the UI Kit already loaded) RtkMeeting's meeting
 * watcher ran before `showSetupScreen` was set and used the preset's setting. A student then got Cloudflare's setup screen with a
 * cut-off Join button and never got back into the call.
 * What students can do is set by their preset on Cloudflare's side
 * (src/lib/classes/presets.ts: no camera, no screen share, no RealtimeKit
 * chat, polls, plugins or breakout rooms); the buttons for things nobody in a
 * class uses are also taken out of the UI here, so none of them shows.
 */

/**
 * UI Kit elements nobody in a class gets: our chat panel replaces theirs.
 *
 * The meeting title too. On Cloudflare's side it's "LearnFRC class <id>"
 * (meetingConfigFor in src/lib/classes/realtimekit.ts), because Cloudflare
 * keeps meeting records and the class's own title stays off them, so the UI
 * Kit's header would show everyone a raw id. Our bar above the meeting
 * already names the class.
 */
const HIDDEN_ELEMENTS = new Set([
  "rtk-meeting-title",
  "rtk-chat-toggle",
  "rtk-polls-toggle",
  "rtk-plugins-toggle",
  "rtk-ai-toggle",
  "rtk-breakout-rooms-toggle",
  "rtk-recording-toggle",
  "rtk-livestream-toggle",
  "rtk-caption-toggle",
  "rtk-transcripts",
]);

function withoutHidden(list: unknown[]): unknown[] {
  return list.filter((item) => {
    const name = Array.isArray(item) ? item[0] : item;
    return !(typeof name === "string" && HIDDEN_ELEMENTS.has(name));
  });
}

/** The UI Kit's default layout with the hidden elements taken out everywhere they appear. */
export function roomUiConfig(): UIConfig {
  const config = createDefaultConfig();
  const root = (config.root ?? {}) as Record<string, unknown>;
  for (const [key, value] of Object.entries(root)) {
    const name = key.split(/[.[]/)[0];
    if (HIDDEN_ELEMENTS.has(name)) {
      delete root[key];
      continue;
    }
    if (Array.isArray(value)) {
      root[key] = withoutHidden(value);
    } else if (value && typeof value === "object") {
      const v = value as { children?: unknown[]; add?: unknown[] };
      if (Array.isArray(v.children)) v.children = withoutHidden(v.children);
      if (Array.isArray(v.add)) v.add = withoutHidden(v.add);
    }
  }
  return config;
}

export type MeetingHandle = { leave: () => Promise<void> };

/**
 * How long a dropped connection gets to come back before the page calls it
 * gone. Long enough for a Wi-Fi blip to heal by itself (the SDK reconnects
 * and shows its own "Trying to reconnect" banner meanwhile), short enough
 * that nobody waits minutes on a dead call: left alone, the SDK keeps trying
 * for about four minutes before it gives up.
 */
const DROP_GRACE_MS = 60_000;

export default function Meeting({
  authToken,
  classId,
  role,
  roster,
  controlsOpen,
  onMeeting,
  onLeft,
}: {
  authToken: string;
  classId: string;
  role: ClassRole;
  roster: ClassRosterEntry[];
  controlsOpen: boolean;
  onMeeting: (handle: MeetingHandle | null) => void;
  onLeft: (state: string, authToken: string) => void;
}) {
  const [meeting, initMeeting] = useRealtimeKitClient();
  const [ready, setReady] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const config = React.useMemo(() => roomUiConfig(), []);
  const started = React.useRef<string | null>(null);
  const rtkEl = React.useRef<HTMLRtkMeetingElement>(null);
  // Whether RtkMeeting got to mount (and so leaves the call on unmount itself).
  const joinedUi = React.useRef(false);
  // Set when we close a failed join ourselves, so its "left" isn't reported.
  const quietLeave = React.useRef(false);
  // Whether this component is mounted right now. The join below runs once per
  // token, so in React's development double-run of effects the second run
  // returns early; a per-run "cancelled" flag would then drop the result of
  // the only join and leave the room on "connecting" forever.
  const mounted = React.useRef(false);

  React.useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  React.useEffect(() => {
    if (started.current === authToken) return;
    started.current = authToken;
    initMeeting({ authToken, defaults: { audio: false, video: false } })
      .then(async (m) => {
        if (!m) return;
        // Belt and braces: everyone starts muted with no camera, even if the
        // defaults above were ignored.
        try {
          if (m.self.audioEnabled) await m.self.disableAudio();
          if (m.self.videoEnabled) await m.self.disableVideo();
        } catch {
          // Nothing was on to turn off.
        }
        // Left the room while it was connecting: init already opened the
        // socket, and only leave() closes it.
        if (!mounted.current) {
          void m.leave().catch(() => {});
          return;
        }
        try {
          await m.join();
        } catch (e) {
          // Pressed Leave while it was connecting: that leave already closed
          // the call, and the room is moving to "You left the class."
          if (m.self.roomState === "left") return;
          // The socket stays open after a failed join, and the SDK can rejoin
          // by itself later, behind the error screen, as a participant with
          // no UI. Close it quietly: the error screen stays.
          quietLeave.current = true;
          void m.leave().catch(() => {});
          throw e;
        }
        if (mounted.current) setReady(true);
        // Left the room while it was connecting: RtkMeeting never mounted, so
        // its leave-on-unmount can't take this person out of the call.
        else void m.leave().catch(() => {});
      })
      .catch(() => {
        if (mounted.current) setFailed(true);
      });
  }, [authToken, initMeeting]);

  React.useEffect(() => {
    if (!meeting) return;
    onMeeting({ leave: () => meeting.leave() });
    const handler = (payload: { state: string }) => {
      const state = payload?.state ?? "left";
      // A drop: the SDK reconnects by itself, and the watchdog below decides
      // when it has been gone too long.
      if (state === "connected-meeting" || state === "disconnected" || state === "failed") return;
      if (quietLeave.current) return;
      onLeft(state, authToken);
    };
    meeting.self.on("roomLeft", handler);
    return () => {
      meeting.self.off("roomLeft", handler);
      onMeeting(null);
      // A failed join, or leaving before the call opened: RtkMeeting never
      // mounted, so close the client's socket here.
      if (!joinedUi.current) void meeting.leave().catch(() => {});
    };
  }, [meeting, onMeeting, onLeft, authToken]);

  // The drop watchdog. Reads the SDK's own state every few seconds rather than
  // waiting on a roomLeft event, which a live test showed can go missing. Out
  // of the call for DROP_GRACE_MS in a row: leave the room screen. roomState,
  // not roomJoined: a socket drop never clears roomJoined, so a call whose
  // rejoin failed would still look joined.
  React.useEffect(() => {
    if (!ready || !meeting) return;
    let downSince: number | null = null;
    let lastTick = Date.now();
    const every = window.setInterval(() => {
      const now = Date.now();
      // The page was asleep (a locked phone, a background tab): the SDK hasn't
      // had a chance to reconnect yet, so the drop clock starts over.
      if (now - lastTick > 15_000) downSince = null;
      lastTick = now;
      const state = meeting.self.roomState;
      if (state === "joined") {
        downSince = null;
        return;
      }
      downSince ??= now;
      if (Date.now() - downSince < DROP_GRACE_MS) return;
      window.clearInterval(every);
      onLeft(state === "disconnected" || state === "failed" ? "disconnected" : state, authToken);
    }, 5_000);
    return () => window.clearInterval(every);
  }, [ready, meeting, onLeft, authToken]);

  // RtkMeeting is in the page now, and leaves the call on unmount by itself.
  React.useLayoutEffect(() => {
    if (ready && rtkEl.current) joinedUi.current = true;
  }, [ready]);

  // RtkMeeting replaces its config with the preset's whenever it takes in a
  // meeting (meetingChanged), which on a first, cold load happens after every
  // prop is set, so the preset's header (the raw "LearnFRC class <id>" title,
  // AI and breakout toggles) showed until the next re-render. Put ours back
  // once the element is ready.
  React.useEffect(() => {
    if (!ready) return;
    const el = rtkEl.current;
    if (!el) return;
    let live = true;
    void el.componentOnReady().then(() => {
      if (live) el.config = config;
    });
    return () => {
      live = false;
    };
  }, [ready, config]);

  if (failed) {
    return (
      <div className="flex h-full min-h-[22rem] items-center justify-center rounded-[var(--r-l)] border border-line bg-surface p-6">
        <p className="flex max-w-[40ch] items-start gap-3 text-[15px] leading-[1.5]">
          <Led on tone="stop" size="sm" className="mt-1.5" />
          <span>Couldn&rsquo;t open the room. Check your connection, then leave and join again.</span>
        </p>
      </div>
    );
  }

  const connecting = (
    <div className="flex h-full min-h-[22rem] items-center justify-center rounded-[var(--r-l)] border border-line bg-surface p-6">
      <p className="flex items-center gap-3 text-[15px] font-medium text-muted">
        <Led on pulse size="sm" />
        Connecting to the room
      </p>
    </div>
  );

  return (
    <RealtimeKitProvider value={meeting} fallback={connecting}>
      {ready && meeting ? (
        <>
          <MediaLog classId={classId} />
          {controlsOpen && (role === "teacher" || role === "staff") ? (
            <RoomControls classId={classId} role={role} roster={roster} />
          ) : null}
          <div className="h-[min(72dvh,46rem)] min-h-[22rem] overflow-hidden rounded-[var(--r-l)] bg-night">
            {/* showSetupScreen before meeting, config after it: the wrapper sets
                props in this order, and on a warm load the meeting watcher runs
                as soon as meeting lands, then swaps in the preset's config. */}
            <RtkMeeting
              ref={rtkEl}
              showSetupScreen={false}
              leaveOnUnmount
              mode="fill"
              meeting={meeting}
              config={config}
            />
          </div>
        </>
      ) : (
        connecting
      )}
    </RealtimeKitProvider>
  );
}
