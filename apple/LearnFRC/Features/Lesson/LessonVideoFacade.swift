import SwiftUI
import YouTubePlayerKit

/// A lesson's narrated video as a poster until someone asks for it.
///
/// Nothing from YouTube loads until play is pressed (no thumbnail, no player, no cookies),
/// like the site's `YouTubeFacade`: the poster is the department's still (or an ink frame
/// for a department with none). Pressing play swaps in the YouTube player and starts that
/// one video, so one press is all it takes; it never starts on its own, never plays in the
/// background, and nothing is drawn over a playing video. Any link inside the player, and
/// "Watch it on YouTube", opens outside the app. The player keeps YouTube's cookies in
/// memory only, so none outlast the player.
struct LessonVideoFacade: View {
    let videoID: String
    let lessonTitle: String
    /// The department's slug, which picks the poster (`Still.lessonPoster(department:)`).
    let departmentSlug: String
    /// The live player once play was pressed, owned by the lesson so read-aloud can pause it.
    @Binding var player: YouTubePlayer?
    /// The playing video is shown somewhere else on the screen (pinned to the top half of
    /// iPhone Duo in laptop posture, `LessonPinnedVideo`), so this frame holds a note instead
    /// of a second player.
    var isPlayingElsewhere = false
    /// Called when play is pressed (the lesson stops reading aloud).
    var onPlay: () -> Void = {}

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            // Said above the video, never as a caption under it.
            Text(caption)
                .lfText(.small)
                .tint(LF.Palette.goInk)
                .fixedSize(horizontal: false, vertical: true)
            LessonVideoScreen(
                videoID: videoID,
                lessonTitle: lessonTitle,
                departmentSlug: departmentSlug,
                player: $player,
                showsPlayer: !isPlayingElsewhere,
                onPlay: onPlay
            )
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Video version of this lesson")
    }

    private var caption: AttributedString {
        var text = AttributedString("The same lesson as a narrated video. ")
        var link = AttributedString("Watch it on YouTube")
        link.link = LessonLinks.youTube(videoID)
        link.foregroundColor = LF.Palette.goInk
        link.underlineStyle = Text.LineStyle(pattern: .solid, color: LF.Palette.goInk.opacity(0.32))
        text.append(link)
        return text
    }
}

/// A 16:9 frame that the poster and the player both fill exactly, so pressing play swaps
/// one for the other without the page moving. The frame's size comes from the backing
/// alone; whatever sits on it is laid over it and clipped to it (radius 22). Offered less
/// height than 16:9 needs, it fits the height instead (the pinned video in laptop posture).
struct LessonVideoScreen: View {
    let videoID: String
    let lessonTitle: String
    /// The department's slug for the poster; nil gives the ink frame.
    var departmentSlug: String?
    @Binding var player: YouTubePlayer?
    /// False while the playing video is shown somewhere else: this frame says so instead.
    var showsPlayer = true
    var onPlay: () -> Void = {}

    @Environment(\.openURL) private var openURL

    private var shape: RoundedRectangle {
        RoundedRectangle(cornerRadius: LF.Radius.l, style: .continuous)
    }

    var body: some View {
        Color.black
            .aspectRatio(16 / 9, contentMode: .fit)
            .overlay {
                if player != nil, !showsPlayer {
                    playingElsewhere
                } else if let player {
                    YouTubePlayerView(player) { state in
                        switch state {
                        case .idle:
                            poster(loading: true)
                        case .ready:
                            EmptyView()
                        case .error:
                            unavailable
                        }
                    }
                    .accessibilityLabel("\(lessonTitle), the LearnFRC video")
                } else {
                    Button(action: play) {
                        poster(loading: false)
                    }
                    .buttonStyle(PosterButtonStyle())
                    .accessibilityLabel("Play the video version of \(lessonTitle)")
                    .accessibilityHint("Loads the video from YouTube and starts it")
                }
            }
            .clipShape(shape)
    }

    private var playingElsewhere: some View {
        VStack(spacing: 8) {
            Image(systemName: "rectangle.portrait.tophalf.inset.filled")
                .font(.title2)
                .accessibilityHidden(true)
            Text("Playing in the top half.")
                .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                .multilineTextAlignment(.center)
        }
        .foregroundStyle(.white)
        .padding()
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(.black)
        .accessibilityElement(children: .combine)
    }

    private func play() {
        onPlay()
        player = YouTubePlayer(
            source: .video(id: videoID),
            parameters: .init(
                // The person just pressed play: start this one video, nothing else.
                autoPlay: true,
                loopEnabled: false,
                showControls: true,
                showFullscreenButton: true,
                restrictRelatedVideosToSameChannel: true
            ),
            configuration: .init(
                fullscreenMode: .preferred,
                allowsInlineMediaPlayback: true,
                allowsPictureInPictureMediaPlayback: false,
                // YouTube's cookies live in memory and go with the player, never to disk.
                useNonPersistentWebsiteDataStore: true
            )
        )
    }

    private func poster(loading: Bool) -> some View {
        ZStack {
            LessonVideoPoster(departmentSlug: departmentSlug)

            if loading {
                ProgressView()
                    .controlSize(.regular)
                    .tint(.white)
                    .padding(12)
                    .background(LF.Palette.night.opacity(0.8), in: Circle())
                    .accessibilityLabel("Loading the video")
            } else {
                PlayBadge()
            }
        }
        .overlay(alignment: .bottomLeading) {
            if !loading {
                PitChip("Watch", tone: .ink, systemImage: "play.fill")
                    .padding(.leading, 14)
                    .padding(.bottom, 14)
                    .accessibilityHidden(true)
            }
        }
    }

    private var unavailable: some View {
        PitNotice(kind: .info, title: "This video won't play here") {
            Button("Open on YouTube") { openURL(LessonLinks.youTube(videoID)) }
        }
        .frame(maxWidth: 360)
        .padding()
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(.black)
    }
}

/// The poster under the play badge: the department's still (the wiring and phone departments
/// use the robot on the field), or an ink frame for a department with no still (ink in light,
/// night with a 1pt night line in dark). Decorative: the button says what it does.
private struct LessonVideoPoster: View {
    let departmentSlug: String?
    @Environment(\.colorScheme) private var colorScheme

    var body: some View {
        if let slug = departmentSlug, let still = Still.lessonPoster(department: slug) {
            StillFill(still: still)
                .accessibilityHidden(true)
        } else {
            Rectangle()
                .fill(colorScheme == .dark ? LF.Palette.night : LF.Palette.ink)
                .overlay {
                    if colorScheme == .dark {
                        RoundedRectangle(cornerRadius: LF.Radius.l, style: .continuous)
                            .strokeBorder(LF.Palette.nightLine, lineWidth: 1)
                    }
                }
                .accessibilityHidden(true)
        }
    }
}

/// The lesson's video pinned to the top half of iPhone Duo in laptop posture, while the lesson
/// scrolls in the bottom half. The close button sits beside the video, never over it.
struct LessonPinnedVideo: View {
    let videoID: String
    let lessonTitle: String
    var departmentSlug: String?
    @Binding var player: YouTubePlayer?

    var body: some View {
        HStack(alignment: .center, spacing: 10) {
            LessonVideoScreen(videoID: videoID, lessonTitle: lessonTitle, departmentSlug: departmentSlug, player: $player)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
            Button {
                player = nil
            } label: {
                Image(systemName: "xmark")
            }
            .buttonStyle(.iconLine)
            .accessibilityLabel("Close the video")
            .accessibilityHint("Stops the video and puts the lesson back in the top half")
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Video version of this lesson")
    }
}

/// The poster's press: under a pointer the play badge springs up (`\.pitHovered`), held down
/// the poster dims a touch; a keyboard focus ring sits outside the frame.
private struct PosterButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        PosterButton(configuration: configuration)
    }
}

private struct PosterButton: View {
    let configuration: ButtonStyleConfiguration
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.isFocused) private var isFocused
    @State private var hovering = false

    var body: some View {
        configuration.label
            .environment(\.pitHovered, hovering)
            .opacity(configuration.isPressed ? 0.88 : 1)
            .overlay {
                if isFocused {
                    RoundedRectangle(cornerRadius: LF.Radius.l, style: .continuous)
                        .strokeBorder(LF.Palette.goInk, lineWidth: 3)
                }
            }
            .contentShape(Rectangle())
            .onHover { hovering = $0 }
            .animation(reduceMotion ? nil : LF.Motion.press, value: configuration.isPressed)
            .focusEffectDisabled()
            #if os(macOS)
            .pointerStyle(.link)
            #else
            .hoverEffectDisabled()
            #endif
    }
}

#Preview("Video facade, iPhone", traits: .fixedLayout(width: 393, height: 420)) {
    @Previewable @State var player: YouTubePlayer?
    LessonVideoFacade(videoID: "jdGy4OUM2EY", lessonTitle: "What FRC Actually Costs", departmentSlug: "getting-started", player: $player)
        .padding(LF.Metrics.gutter)
        .frame(maxHeight: .infinity, alignment: .top)
        .groundBackground()
}

#Preview("Video facade, iPad dark, no still", traits: .fixedLayout(width: 760, height: 560)) {
    @Previewable @State var player: YouTubePlayer?
    LessonVideoFacade(videoID: "jdGy4OUM2EY", lessonTitle: "What FRC Actually Costs", departmentSlug: "business-operations", player: $player)
        .padding(32)
        .frame(maxHeight: .infinity, alignment: .top)
        .groundBackground()
        .environment(\.colorScheme, .dark)
}
