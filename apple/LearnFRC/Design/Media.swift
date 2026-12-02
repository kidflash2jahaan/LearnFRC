import SwiftUI

// MARK: - Stills

/// The two trailer stills bundled with the app (`src/components/ui/stills.ts`), 3D renders from
/// LearnFRC's own trailer. The site's rule, and it is strict: a still stays only where it clearly
/// shows what the screen is about AND helps. No decorative bands, no generic robot on a screen
/// about something else, nothing that needs a crop to hide burned-in words; when in doubt, none.
/// Never twice on one screen, never with a caption under it.
///
/// Where they go: the home start plan's path card (the robot on the field, or the mechanism for
/// the build path) and the Mechanical department's hero. Every other screen is type-led.
enum Still: String, CaseIterable, Sendable, Hashable {
    case robotOnField, robotMechanism

    /// The image set in `Assets.xcassets/Stills`.
    var assetName: String {
        switch self {
        case .robotOnField: "StillRobotOnField"
        case .robotMechanism: "StillRobotMechanism"
        }
    }

    /// What it shows, for VoiceOver (the site's alt text).
    var alt: String {
        switch self {
        case .robotOnField: "Team 5835's robot lit up on a dark practice field"
        case .robotMechanism: "Close-up of a robot's aluminium frame, motors and blue pneumatic tubing"
        }
    }

    /// The point kept in frame when the still is cropped (CSS `object-position`).
    var focus: UnitPoint {
        switch self {
        case .robotOnField: UnitPoint(x: 0.32, y: 0.5)
        case .robotMechanism: UnitPoint(x: 0.45, y: 0.5)
        }
    }

    /// Width over height of the bundled image (all 16:9).
    var aspectRatio: CGFloat { 16 / 9 }

    /// The still that leads a department's page, or nil when none shows the job (the site's
    /// `deptStill`: only Mechanical has one).
    static func department(_ slug: String) -> Still? {
        slug == "mechanical-build" ? .robotMechanism : nil
    }

    /// The still on the home start plan's path card (the site's hero path cards): the
    /// mechanism for the build path, the robot on the field for every other route.
    static func startPlan(path slug: String) -> Still {
        slug == "build-and-design-track" ? .robotMechanism : .robotOnField
    }
}

/// A still filling whatever frame it's given, cropped around its focus point.
struct StillFill: View {
    let still: Still

    var body: some View {
        GeometryReader { proxy in
            let frame = proxy.size
            let ratio = still.aspectRatio
            let scale = max(frame.width / ratio, frame.height)
            let size = CGSize(width: scale * ratio, height: scale)
            Image(still.assetName)
                .resizable()
                .frame(width: size.width, height: size.height)
                .offset(x: (frame.width - size.width) * still.focus.x,
                        y: (frame.height - size.height) * still.focus.y)
        }
        .background(LF.Palette.photoWell)
        .clipped()
    }
}

/// A still in a frame of the given aspect ratio: radius 22, no border, `photoWell` behind, no
/// caption ever. `interactive` scales the photo 1.03 inside the frame under a pointer (for a
/// still that is a link).
struct StillView: View {
    let still: Still
    var ratio: CGFloat
    var decorative: Bool
    var interactive: Bool
    var radius: CGFloat

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var isHovering = false

    init(_ still: Still, ratio: CGFloat, decorative: Bool = false, interactive: Bool = false, radius: CGFloat = LF.Radius.l) {
        self.still = still
        self.ratio = ratio
        self.decorative = decorative
        self.interactive = interactive
        self.radius = radius
    }

    var body: some View {
        Color.clear
            .aspectRatio(ratio, contentMode: .fit)
            .overlay {
                StillFill(still: still)
                    .scaleEffect(interactive && isHovering && !reduceMotion ? 1.03 : 1)
                    .animation(.timingCurve(0.22, 1, 0.36, 1, duration: isHovering ? 0.6 : 0.4), value: isHovering)
            }
            .clipShape(RoundedRectangle(cornerRadius: radius, style: .continuous))
            .onHover { if interactive { isHovering = $0 } }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(decorative ? "" : still.alt)
            .accessibilityAddTraits(decorative ? [] : .isImage)
            .accessibilityHidden(decorative)
    }
}

/// A remote thumbnail (YouTube) in the still's frame, on `photoWell` while it loads.
struct RemotePoster: View {
    let url: URL?
    var ratio: CGFloat
    /// 22 on a tile; a small poster in a row takes the 14 of a box its size.
    var radius: CGFloat

    init(url: URL?, ratio: CGFloat = 16 / 9, radius: CGFloat = LF.Radius.l) {
        self.url = url
        self.ratio = ratio
        self.radius = radius
    }

    var body: some View {
        LF.Palette.photoWell
            .aspectRatio(ratio, contentMode: .fit)
            .overlay {
                AsyncImage(url: url) { phase in
                    if let image = phase.image {
                        image.resizable().scaledToFill()
                    }
                }
            }
            .clipShape(RoundedRectangle(cornerRadius: radius, style: .continuous))
    }
}

/// The play badge: a `go` disc with a soft halo and `play.fill` in `onGo`. Only where a tap
/// really plays a video. Springs to 1.08 under a pointer.
struct PlayBadge: View {
    var size: CGFloat

    @Environment(\.pitHovered) private var parentHovered
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var isHovering = false

    init(size: CGFloat = 60) {
        self.size = size
    }

    var body: some View {
        let hovered = (isHovering || parentHovered) && !reduceMotion
        ZStack {
            Circle()
                .fill(LF.Palette.go.opacity(0.22))
                .frame(width: size + 12, height: size + 12)
            Circle()
                .fill(LF.Palette.go)
                .frame(width: size, height: size)
            Image(systemName: "play.fill")
                .font(.system(size: 22 * size / 60, weight: .medium))
                .foregroundStyle(LF.Palette.onGo)
                .offset(x: 2 * size / 60)
        }
        .scaleEffect(hovered ? 1.08 : 1)
        .animation(LF.Motion.led, value: hovered)
        .onHover { isHovering = $0 }
        .accessibilityHidden(true)
    }
}
