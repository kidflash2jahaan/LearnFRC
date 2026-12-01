import SwiftUI

/// A path in source units, scaled to fill the frame it's drawn in.
struct BrandShape: Shape {
    let path: Path
    let box: CGSize

    func path(in rect: CGRect) -> Path {
        let sx = rect.width / box.width
        let sy = rect.height / box.height
        return path.applying(CGAffineTransform(a: sx, b: 0, c: 0, d: sy, tx: rect.minX, ty: rect.minY))
    }
}

// MARK: - Wordmark

/// The LearnFRC wordmark (`src/components/wordmark.tsx`), drawn from the site's own paths
/// (`BrandPaths`), never live text: "learn" in ink, the FRC box in `go` with "FRC" in `onGo`.
/// Sized by height (toolbar 20, certificate 28 to 32). Decorative unless given a `label`.
struct Wordmark: View {
    var height: CGFloat
    var onNight: Bool
    var label: String?
    var linked: Bool

    @Environment(\.pitOnNight) private var environmentOnNight
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var isHovering = false

    init(height: CGFloat = 20, onNight: Bool = false, label: String? = nil, linked: Bool = false) {
        self.height = height
        self.onNight = onNight
        self.label = label
        self.linked = linked
    }

    var body: some View {
        let box = BrandPaths.wordmarkSize
        let scale = height / box.height
        let frcCenter = BrandPaths.box.boundingRect
        let anchor = UnitPoint(x: frcCenter.midX / box.width, y: frcCenter.midY / box.height)
        ZStack {
            BrandShape(path: BrandPaths.learn, box: box)
                .fill(onNight || environmentOnNight ? LF.Palette.nightText : LF.Palette.ink)
            ZStack {
                BrandShape(path: BrandPaths.box, box: box)
                    .fill(LF.Palette.go)
                BrandShape(path: BrandPaths.frc, box: box)
                    .fill(LF.Palette.onGo)
                BrandShape(path: BrandPaths.frc, box: box)
                    .stroke(LF.Palette.onGo, lineWidth: BrandPaths.frcStroke * scale)
            }
            .scaleEffect(linked && isHovering && !reduceMotion ? 1.06 : 1, anchor: anchor)
            .animation(LF.Motion.indicator, value: isHovering)
        }
        .frame(width: height * box.width / box.height, height: height)
        .onHover { if linked { isHovering = $0 } }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(label ?? "")
        .accessibilityHidden(label == nil)
    }
}

// MARK: - Department pictograms

/// A department's pictogram (`src/components/guides/dept-visuals.tsx`), drawn from the site's
/// paths on a 40 x 40 grid: ink strokes with round caps and joins, one part filled `go`.
/// Under the parent tile's pointer hover (`\.pitHovered`) the go part springs to 1.14 and turns
/// -4 degrees. Unknown slugs fall back to getting started. Always hidden from VoiceOver.
struct DeptPictogram: View {
    let slug: String
    var size: CGFloat

    @Environment(\.pitHovered) private var hovered
    @Environment(\.pitOnNight) private var onNight
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    init(slug: String, size: CGFloat = 52) {
        self.slug = slug
        self.size = size
    }

    private var pictogram: BrandPaths.Pictogram {
        BrandPaths.Pictogram(rawValue: slug) ?? .gettingStarted
    }

    var body: some View {
        let grid = CGSize(width: 40, height: 40)
        let width = 1.7 * size / 40
        let ink = onNight ? LF.Palette.nightText : LF.Palette.ink
        let picto = pictogram
        let goBounds = (picto.goInkStroke ?? picto.fill).boundingRect
        let anchor = UnitPoint(x: goBounds.midX / 40, y: goBounds.midY / 40)
        let springs = hovered && !reduceMotion
        let round = StrokeStyle(lineWidth: width, lineCap: .round, lineJoin: .round)
        ZStack {
            BrandShape(path: picto.stroke, box: grid)
                .stroke(ink, style: round)
            if let surface = picto.surface {
                BrandShape(path: surface, box: grid)
                    .fill(onNight ? LF.Palette.night2 : LF.Palette.surface)
                BrandShape(path: surface, box: grid)
                    .stroke(ink, style: round)
            }
            ZStack {
                if let tick = picto.goInkStroke {
                    BrandShape(path: tick, box: grid)
                        .stroke(onNight ? LF.Palette.go : LF.Palette.goInk,
                                style: StrokeStyle(lineWidth: 2.4 * size / 40, lineCap: .round, lineJoin: .round))
                }
                BrandShape(path: picto.fill, box: grid)
                    .fill(LF.Palette.go)
                BrandShape(path: picto.fill, box: grid)
                    .stroke(ink, style: round)
            }
            .scaleEffect(springs ? 1.14 : 1, anchor: anchor)
            .rotationEffect(.degrees(springs ? -4 : 0), anchor: anchor)
            .animation(.timingCurve(0.34, 1.56, 0.64, 1, duration: 0.36), value: springs)
        }
        .frame(width: size, height: size)
        .accessibilityHidden(true)
    }
}

// MARK: - Avatar

/// A person (`.avatar`): a `sunk` circle with a 1pt line ring and their initials in Funnel
/// Sans 600, ink, at 36% of the size (13pt at least). No tilt. A photo, when there is one,
/// covers the initials.
struct InitialsAvatar: View {
    let name: String
    var seed: String?
    var imageURL: URL?
    var size: CGFloat

    init(name: String, seed: String? = nil, imageURL: URL? = nil, size: CGFloat = 40) {
        self.name = name
        self.seed = seed
        self.imageURL = imageURL
        self.size = size
    }

    var initials: String {
        let letters = name.split(separator: " ").compactMap(\.first).prefix(2)
        let joined = String(letters).uppercased()
        return joined.isEmpty ? "?" : joined
    }

    var body: some View {
        ZStack {
            Circle().fill(LF.Palette.sunk)
            Text(initials)
                .font(LF.Fonts.body(max(13, size * 0.36), weight: .semibold, relativeTo: .caption))
                .foregroundStyle(LF.Palette.ink)
                .minimumScaleFactor(0.6)
                // The initials scale with the text size but the circle is `size`; the avatar is
                // a picture of a name printed beside it, so they stop growing here.
                .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
            if let imageURL {
                AsyncImage(url: imageURL) { phase in
                    if let image = phase.image {
                        image.resizable().scaledToFill()
                    }
                }
            }
        }
        .frame(width: size, height: size)
        .clipShape(Circle())
        .overlay { Circle().strokeBorder(LF.Palette.line, lineWidth: 1) }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(name)
        .accessibilityAddTraits(.isImage)
    }
}
