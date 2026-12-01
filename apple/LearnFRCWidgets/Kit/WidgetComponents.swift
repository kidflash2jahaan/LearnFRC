import SwiftUI
import WidgetKit

// The Pit Lane pieces the widgets are built from. Each one reads `pitStyle` so it draws
// correctly in full colour, accented (tinted and clear Home Screens) and vibrant (Lock Screen,
// inactive Mac desktop) modes.

// MARK: - Links

extension EnvironmentValues {
    /// False in the preview mock frames, which aren't real widgets (a `Link` only draws as a
    /// placeholder outside WidgetKit).
    @Entry var widgetUsesLinks = true
}

/// A separately tappable region of a medium or larger widget.
struct WidgetLink<Label: View>: View {
    let destination: URL
    @ViewBuilder var label: Label

    @Environment(\.widgetUsesLinks) private var usesLinks

    var body: some View {
        if usesLinks {
            Link(destination: destination) { label }
        } else {
            label
        }
    }
}

// MARK: - Text

/// The site's `label`: Funnel Sans 500 at 13, muted unless told otherwise. Sentence case.
struct WidgetLabel: View {
    let text: String
    var color: Color?
    var size: CGFloat

    @Environment(\.pitStyle) private var style

    init(_ text: String, color: Color? = nil, size: CGFloat = 13) {
        self.text = text
        self.color = color
        self.size = size
    }

    var body: some View {
        Text(text)
            .font(WidgetFonts.label(size))
            .foregroundStyle(color ?? style.muted)
    }
}

/// A figure with its goal (the site's stat): "3" in Funnel Display 500, " of 5" muted beside
/// it. Hidden from VoiceOver; the widget says the whole sentence.
struct WidgetFigure: View {
    let value: Int
    var goal: Int?
    var size: CGFloat = 44
    var unitSize: CGFloat = 17

    @Environment(\.pitStyle) private var style

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 5) {
            Text("\(value)")
                .font(WidgetFonts.display(size, relativeTo: .largeTitle))
                .tracking(size * -0.025)
                .monospacedDigit()
                .foregroundStyle(style.ink)
                .widgetAccentable()
            if let goal {
                Text("of \(goal)")
                    .font(WidgetFonts.body(unitSize, relativeTo: .body))
                    .foregroundStyle(style.muted)
            }
        }
        .lineLimit(1)
        .minimumScaleFactor(0.6)
        .accessibilityHidden(true)
    }
}

// MARK: - LED

/// The site's LED: off is `Sunk` with a 1.5pt `LineStrong` ring; on is `Go` with a 1.5pt
/// `GoInk` ring and a `GoSoft` halo. Outside full colour: a filled accentable circle when on,
/// a stroked circle in secondary when off. Always beside words that say the same thing.
struct WidgetLED: View {
    var on: Bool
    var size: CGFloat = 10

    @Environment(\.pitStyle) private var style

    var body: some View {
        Group {
            if style.isFullColor {
                ZStack {
                    if on {
                        Circle()
                            .fill(WidgetPit.Palette.goSoft)
                            .frame(width: size + 6, height: size + 6)
                    }
                    Circle()
                        .fill(on ? WidgetPit.Palette.go : WidgetPit.Palette.sunk)
                        .overlay {
                            Circle().strokeBorder(on ? WidgetPit.Palette.goInk : WidgetPit.Palette.lineStrong, lineWidth: 1.5)
                        }
                        .frame(width: size, height: size)
                }
                .frame(width: size, height: size)
            } else if on {
                Circle()
                    .fill(Color.primary)
                    .frame(width: size, height: size)
                    .widgetAccentable()
            } else {
                Circle()
                    .strokeBorder(Color.secondary, lineWidth: 1.5)
                    .frame(width: size, height: size)
            }
        }
        .accessibilityHidden(true)
    }
}

// MARK: - Chip

/// A go chip (`.chip--go`): `GoSoft` with a lit LED and ink words ("Goal met"). Outside full
/// colour, a hairline capsule with the LED in the accent group.
struct WidgetChip: View {
    let text: String

    @Environment(\.pitStyle) private var style

    init(_ text: String) {
        self.text = text
    }

    var body: some View {
        HStack(spacing: 6) {
            WidgetLED(on: true, size: 7)
            Text(text)
                .font(WidgetFonts.label(12, relativeTo: .caption))
                .foregroundStyle(style.ink)
                .lineLimit(1)
        }
        .padding(.horizontal, 9)
        .frame(minHeight: 22)
        .background {
            if style.isFullColor {
                Capsule().fill(WidgetPit.Palette.goSoft)
            } else {
                Capsule().strokeBorder(Color.primary.opacity(0.3), lineWidth: 1)
            }
        }
        .fixedSize()
    }
}

// MARK: - The go face

/// The go button's face (`btn btn--go`): `Go` fill, `OnGo` words, radius 12. It isn't a
/// control (a widget opens the app wherever it's tapped); it says where the tap goes. Outside
/// full colour, an accentable outline.
struct GoButtonFace: View {
    let title: String?
    var systemImage: String = "arrow.right"
    var size: CGFloat = 15

    @Environment(\.pitStyle) private var style

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: WidgetPit.Radius.control, style: .continuous)
        HStack(spacing: size * 0.55) {
            if let title {
                Text(title)
                    .font(WidgetFonts.body(size, weight: .medium, relativeTo: .subheadline))
                    .lineLimit(1)
                    .fixedSize()
            }
            Image(systemName: systemImage)
                .font(.system(size: size, weight: .medium))
        }
        .foregroundStyle(style.isFullColor ? WidgetPit.Palette.onGo : Color.primary)
        .padding(.horizontal, title == nil ? size * 0.75 : size)
        .frame(minHeight: size * 2.4)
        .background {
            if style.isFullColor {
                shape.fill(WidgetPit.Palette.go)
            } else {
                shape.strokeBorder(Color.primary, lineWidth: 1.5)
            }
        }
        .widgetAccentable()
        .accessibilityHidden(true)
    }
}

// MARK: - Meter

/// The site's meter (`.meter`): a `Sunk` capsule with a 1pt `Line` and a `Go` fill (with a 1pt
/// `GoInk` edge under Increase Contrast). Outside full colour, a 30% primary track and an
/// accentable fill. The figure is always printed with it.
struct WidgetMeter: View {
    let fraction: Double
    var height: CGFloat = 6

    @Environment(\.pitStyle) private var style

    var body: some View {
        let value = fraction.isFinite ? min(max(fraction, 0), 1) : 0
        GeometryReader { proxy in
            Capsule()
                .fill(style.go)
                .overlay {
                    if style.isFullColor && style.highContrast {
                        Capsule().strokeBorder(WidgetPit.Palette.goInk, lineWidth: 1)
                    }
                }
                .frame(width: value > 0 ? max(height, proxy.size.width * value) : 0)
                .widgetAccentable()
        }
        .frame(height: height)
        .background(style.track, in: Capsule())
        .overlay {
            if style.isFullColor {
                Capsule().strokeBorder(WidgetPit.Palette.line, lineWidth: 1)
            }
        }
        .clipShape(Capsule())
        .accessibilityHidden(true)
    }
}

// MARK: - Rule

/// A 1pt rule: `Line` in full colour, primary at 30% otherwise.
struct WidgetRule: View {
    var axis: Axis = .horizontal

    @Environment(\.pitStyle) private var style

    var body: some View {
        Rectangle()
            .fill(style.line)
            .frame(width: axis == .vertical ? 1 : nil, height: axis == .horizontal ? 1 : nil)
            .accessibilityHidden(true)
    }
}

// MARK: - The week

/// Seven days in a row (the site's `DayStrip`), as pips: `Go` when studied (the count printed
/// on it when there's room and more than one landed), `Sunk` with a 1pt `Line` for a day gone
/// by with nothing in it, a dashed `LineStrong` outline for a day still to come. An empty day
/// is never scored as missed. Today is marked twice, never by colour alone: its letter goes
/// ink and a 2pt ink bar sits under its pip.
struct WeekPips: View {
    let days: [WidgetSnapshot.Day]
    /// 10 by default; taller cells (the large widgets) print their counts.
    var cellHeight: CGFloat = 10
    var spacing: CGFloat = 5
    /// The weekday initial above each day.
    var showsLetters = false
    /// Round dots of this size instead of pips (the Lock Screen).
    var dotSize: CGFloat?

    var body: some View {
        HStack(alignment: .bottom, spacing: spacing) {
            ForEach(Array(days.enumerated()), id: \.offset) { _, day in
                WeekPipColumn(day: day, cellHeight: dotSize ?? cellHeight, dot: dotSize != nil, showsLetter: showsLetters)
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Lessons each day")
        .accessibilityValue(days.map(\.spoken).joined(separator: "; "))
    }
}

private struct WeekPipColumn: View {
    let day: WidgetSnapshot.Day
    let cellHeight: CGFloat
    let dot: Bool
    let showsLetter: Bool

    @Environment(\.pitStyle) private var style

    var body: some View {
        VStack(spacing: 0) {
            if showsLetter {
                Text(String(day.label.prefix(1)))
                    .font(WidgetFonts.label(11, relativeTo: .caption2))
                    .foregroundStyle(day.isToday ? style.ink : style.muted)
                    .lineLimit(1)
                    .padding(.bottom, 4)
            }
            WeekPip(day: day, height: cellHeight, dot: dot)
                .frame(width: dot ? cellHeight : nil, height: cellHeight)
                .frame(maxWidth: .infinity)
            RoundedRectangle(cornerRadius: 1, style: .continuous)
                .fill(day.isToday ? style.ink : .clear)
                .frame(width: dot ? cellHeight : nil, height: 2)
                .frame(maxWidth: .infinity)
                .padding(.top, 3)
                .widgetAccentable()
        }
    }
}

private struct WeekPip: View {
    let day: WidgetSnapshot.Day
    let height: CGFloat
    let dot: Bool

    @Environment(\.pitStyle) private var style

    private var radius: CGFloat { dot ? height / 2 : (height <= 12 ? WidgetPit.Radius.pip : 8) }
    /// Counts only fit a cell tall enough to hold a figure.
    private var showsCount: Bool { day.count > 1 && height >= 20 }

    private var countText: some View {
        Text("\(day.count)")
            .font(WidgetFonts.label(min(13, height * 0.5), relativeTo: .caption2))
            .monospacedDigit()
            .minimumScaleFactor(0.6)
    }

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: radius, style: .continuous)
        if day.count > 0 {
            if style.isFullColor {
                shape.fill(WidgetPit.Palette.go)
                    .overlay {
                        if style.highContrast {
                            shape.strokeBorder(WidgetPit.Palette.goInk, lineWidth: 1)
                        }
                    }
                    .overlay {
                        if showsCount { countText.foregroundStyle(WidgetPit.Palette.onGo) }
                    }
            } else {
                // One flat tint here, so the figure is cut out of the fill rather than drawn on it.
                shape.fill(Color.primary)
                    .mask {
                        ZStack {
                            Rectangle()
                            if showsCount { countText.blendMode(.destinationOut) }
                        }
                        .compositingGroup()
                    }
                    .widgetAccentable()
            }
        } else if day.isFuture {
            shape.strokeBorder(style.lineStrong, style: StrokeStyle(lineWidth: 1, dash: [3, 3]))
        } else if style.isFullColor {
            shape.fill(WidgetPit.Palette.sunk)
                .overlay { shape.strokeBorder(WidgetPit.Palette.line, lineWidth: 1) }
        } else {
            shape.strokeBorder(style.line, lineWidth: 1)
        }
    }
}

// MARK: - Wordmark

/// A path in source units, scaled to fill the frame it's drawn in.
private struct WidgetBrandShape: Shape {
    let path: Path
    let box: CGSize

    func path(in rect: CGRect) -> Path {
        let sx = rect.width / box.width
        let sy = rect.height / box.height
        return path.applying(CGAffineTransform(a: sx, b: 0, c: 0, d: sy, tx: rect.minX, ty: rect.minY))
    }
}

/// The LearnFRC wordmark from the site's own paths (`BrandPaths`, `Shared/`), never live
/// text: "learn" in ink, the FRC box in `Go` with "FRC" in `OnGo`. Sized by height. Outside
/// full colour the box is the accent with "FRC" cut out of it.
struct WidgetWordmark: View {
    var height: CGFloat = 14

    @Environment(\.pitStyle) private var style

    var body: some View {
        let box = BrandPaths.wordmarkSize
        ZStack {
            WidgetBrandShape(path: BrandPaths.learn, box: box)
                .fill(style.ink)
            if style.isFullColor {
                WidgetBrandShape(path: BrandPaths.box, box: box)
                    .fill(WidgetPit.Palette.go)
                WidgetBrandShape(path: BrandPaths.frc, box: box)
                    .fill(WidgetPit.Palette.onGo)
                WidgetBrandShape(path: BrandPaths.frc, box: box)
                    .stroke(WidgetPit.Palette.onGo, lineWidth: BrandPaths.frcStroke * height / box.height)
            } else {
                WidgetBrandShape(path: BrandPaths.box, box: box)
                    .fill(Color.primary)
                    .mask {
                        ZStack {
                            Rectangle()
                            WidgetBrandShape(path: BrandPaths.frc, box: box)
                                .blendMode(.destinationOut)
                        }
                        .compositingGroup()
                    }
                    .widgetAccentable()
            }
        }
        .frame(width: height * box.width / box.height, height: height)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("LearnFRC")
    }
}
