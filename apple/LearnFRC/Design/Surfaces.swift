import SwiftUI

// MARK: - Card

/// The site's card (`.card`, and `.tile` when linked): surface, a 1pt line border, radius 22,
/// no shadow at rest.
///
///     PitCard { Text("Programming").lfText(.h3) }
///     Button { open() } label: { PitCard(linked: true, arrow: true) { ... } }
///         .buttonStyle(.tile)
///
/// `linked: true` makes it a tile: under a pointer it rises 2pt with a `lineStrong` border and
/// the `lift` shadow (180ms); held down inside `.buttonStyle(.tile)` it scales to 0.985; with
/// keyboard focus it gets the 2pt `goInk` ring. Never nest a card in a card: an inner box is a
/// `PitWell` or plain content with `Rule`s.
struct PitCard<Content: View>: View {
    enum Tone: Sendable, Hashable {
        /// Surface and line, the default.
        case plain
        /// The ink tile: ink fill, no border, `onInk` text. One per grid at most.
        case ink
    }

    var linked: Bool
    var tone: Tone
    var padding: CGFloat?
    var alignment: HorizontalAlignment
    var arrow: Bool
    @ViewBuilder var content: Content

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.isFocused) private var isFocused
    @Environment(\.pitPressed) private var isPressed
    @Environment(\.pitMetrics) private var metrics
    @State private var isHovering = false

    init(linked: Bool = false,
         tone: Tone = .plain,
         padding: CGFloat? = nil,
         alignment: HorizontalAlignment = .leading,
         arrow: Bool = false,
         @ViewBuilder content: () -> Content) {
        self.linked = linked
        self.tone = tone
        self.padding = padding
        self.alignment = alignment
        self.arrow = arrow
        self.content = content()
    }

    private var hovered: Bool { linked && isHovering && !isPressed }

    private var fill: Color { tone == .ink ? LF.Palette.ink : LF.Palette.surface }

    private var border: Color {
        if tone == .ink { return .clear }
        return hovered ? LF.Palette.lineStrong : LF.Palette.line
    }

    private var shape: RoundedRectangle {
        RoundedRectangle(cornerRadius: LF.Radius.l, style: .continuous)
    }

    var body: some View {
        VStack(alignment: alignment, spacing: 0) {
            content
        }
        .padding(padding ?? metrics.cardPadding)
        .frame(maxWidth: .infinity, alignment: Alignment(horizontal: alignment, vertical: .top))
        .overlay(alignment: .topTrailing) {
            if arrow {
                PitArrow(.forward)
                    .foregroundStyle(tone == .ink ? (hovered ? LF.Palette.go : LF.Palette.onInk) : LF.Palette.muted)
                    .padding(.top, 22)
                    .padding(.trailing, 20)
            }
        }
        .foregroundStyle(tone == .ink ? LF.Palette.onInk : LF.Palette.ink)
        .environment(\.pitHovered, hovered)
        .background {
            shape
                .fill(fill)
                .shadow(color: hovered ? LF.Elevation.lift.color : .clear,
                        radius: LF.Elevation.lift.radius, y: LF.Elevation.lift.y)
        }
        .overlay {
            shape.strokeBorder(border, lineWidth: 1)
        }
        .overlay {
            if linked && isFocused {
                RoundedRectangle(cornerRadius: LF.Radius.l + 2, style: .continuous)
                    .strokeBorder(LF.Palette.goInk, lineWidth: 2)
                    .padding(-4)
            }
        }
        .contentShape(shape)
        .offset(y: hovered && !reduceMotion ? -2 : 0)
        .scaleEffect(linked && isPressed && !reduceMotion ? 0.985 : 1)
        .onHover { hovering in
            guard linked else { return }
            isHovering = hovering
        }
        .animation(reduceMotion ? nil : (isPressed ? LF.Motion.press : LF.Motion.lift), value: hovered)
        .animation(reduceMotion ? nil : LF.Motion.press, value: isPressed)
        .accessibilityElement(children: .contain)
    }
}

/// A whole tappable card as the button: `Button { } label: { PitCard(linked: true) { ... } }`
/// with `.buttonStyle(.tile)`. Passes the press down (`\.pitPressed`) and keeps the label's own
/// colours (no tint wash).
struct PitTileButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .environment(\.pitPressed, configuration.isPressed)
            .foregroundStyle(LF.Palette.ink)
            #if os(macOS)
            .pointerStyle(.link)
            #else
            .hoverEffectDisabled()   // the tile's own hover replaces the system pointer highlight
            #endif
    }
}

extension ButtonStyle where Self == PitTileButtonStyle {
    /// A whole `PitCard(linked: true)` as the button.
    static var tile: PitTileButtonStyle { PitTileButtonStyle() }
}

// MARK: - Frame

/// The site's frame (`.frame`): a surface box with a titled bar, a body and an optional foot.
/// For a figure strip, a table, a settings group. Its title is a header for VoiceOver.
///
///     PitFrame(title: "This week", note: "3 of 5") { FigureStrip(...) } footer: { Button(...) }
struct PitFrame<Content: View, Footer: View>: View {
    var title: String
    var note: String?
    @ViewBuilder var content: Content
    @ViewBuilder var footer: Footer

    @Environment(\.pitMetrics) private var metrics

    init(title: String, note: String? = nil, @ViewBuilder content: () -> Content, @ViewBuilder footer: () -> Footer) {
        self.title = title
        self.note = note
        self.content = content()
        self.footer = footer()
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            // Title and note on one line while both fit whole; at large text sizes the note
            // goes under the title instead of squeezing it.
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .firstTextBaseline, spacing: 12) {
                    barTitle.fixedSize()
                    Spacer(minLength: 0)
                    if let note {
                        Text(note).lfText(.label).fixedSize()
                    }
                }
                VStack(alignment: .leading, spacing: 2) {
                    barTitle.fixedSize(horizontal: false, vertical: true)
                    if let note {
                        Text(note).lfText(.label).fixedSize(horizontal: false, vertical: true)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .padding(.horizontal, LF.Metrics.frameBarPadding)
            .padding(.vertical, 12)
            .frame(minHeight: LF.Metrics.frameBarHeight)
            Rule()
            VStack(alignment: .leading, spacing: 0) { content }
                .padding(metrics.frameBody)
                .frame(maxWidth: .infinity, alignment: .leading)
            if Footer.self != EmptyView.self {
                Rule()
                HStack(spacing: 12) { footer }
                    .padding(.leading, metrics.frameFootLeading)
                    .padding(.trailing, metrics.frameFootTrailing)
                    .padding(.vertical, 6)
                    .frame(maxWidth: .infinity, minHeight: LF.Metrics.frameFootHeight, alignment: .leading)
            }
        }
        .background(LF.Palette.surface)
        .clipShape(RoundedRectangle(cornerRadius: LF.Radius.l, style: .continuous))
        .overlay {
            RoundedRectangle(cornerRadius: LF.Radius.l, style: .continuous)
                .strokeBorder(LF.Palette.line, lineWidth: 1)
        }
        .accessibilityElement(children: .contain)
    }
}

extension PitFrame {
    fileprivate var barTitle: some View {
        Text(title)
            .lfText(.label, color: LF.Palette.ink)
            .accessibilityAddTraits(.isHeader)
    }
}

extension PitFrame where Footer == EmptyView {
    init(title: String, note: String? = nil, @ViewBuilder content: () -> Content) {
        self.init(title: title, note: note, content: content, footer: { EmptyView() })
    }
}

// MARK: - Well

/// What an LED in a well (or anywhere a state sits beside words) shows.
enum LEDState: Sendable, Hashable {
    case off, on, stop
}

/// A sunk panel (`.well`) for an aside, a hint, a quiz explanation, a notice: `sunk` fill,
/// radius 14, no border and no side bar. Text inside defaults to 15pt body at line height 1.5.
/// Wells may sit in cards and frames.
struct PitWell<Content: View>: View {
    var led: LEDState?
    @ViewBuilder var content: Content

    @Environment(\.pitOnNight) private var onNight

    init(led: LEDState? = nil, @ViewBuilder content: () -> Content) {
        self.led = led
        self.content = content()
    }

    var body: some View {
        let roles = LF.Palette.roles(onNight: onNight)
        HStack(alignment: .top, spacing: 12) {
            if let led {
                LED(led != .off, tone: led == .stop ? .stop : .go)
                    .padding(.top, 6)
            }
            VStack(alignment: .leading, spacing: 6) { content }
                .frame(maxWidth: .infinity, alignment: .leading)
        }
        .font(LF.Fonts.body(15, relativeTo: .callout))
        .lineHeight(.multiple(factor: 1.5))
        .foregroundStyle(roles.ink)
        .padding(.vertical, LF.Metrics.wellPaddingVertical)
        .padding(.horizontal, LF.Metrics.wellPaddingHorizontal)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(roles.sunk, in: RoundedRectangle(cornerRadius: LF.Radius.m, style: .continuous))
        .accessibilityElement(children: .contain)
    }
}

// MARK: - Boxes

/// The drawing behind cards and boxes: a fill, a 1pt border inside the shape (or the dashed
/// `lineStrong` edge of an empty state). Public so a view can put it under anything.
struct PitBoxBackground: View {
    var radius: CGFloat = LF.Radius.l
    var fill: Color = LF.Palette.surface
    var border: Color = LF.Palette.line
    var dashed: Bool = false
    var lineWidth: CGFloat = 1

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: radius, style: .continuous)
        ZStack {
            shape.fill(fill)
            if dashed {
                shape.strokeBorder(border, style: StrokeStyle(lineWidth: lineWidth, dash: [4, 4]))
            } else {
                shape.strokeBorder(border, lineWidth: lineWidth)
            }
        }
        .accessibilityHidden(true)
    }
}

extension View {
    /// A surface box behind this view: surface fill, 1pt line border, no shadow. Padding is
    /// yours to add.
    func pitCard(radius: CGFloat = LF.Radius.l) -> some View {
        background { PitBoxBackground(radius: radius) }
            .contentShape(RoundedRectangle(cornerRadius: radius, style: .continuous))
    }

    /// Something that floats over content (the lesson bar, the tool readout, a tooltip, a
    /// custom menu): surface, 1pt line, the `float` shadow. Radius 22, or 14 for menus.
    func pitFloat(radius: CGFloat = LF.Radius.l) -> some View {
        background {
            RoundedRectangle(cornerRadius: radius, style: .continuous)
                .fill(LF.Palette.surface)
                .shadow(color: LF.Elevation.float.color, radius: LF.Elevation.float.radius, y: LF.Elevation.float.y)
                .overlay {
                    RoundedRectangle(cornerRadius: radius, style: .continuous)
                        .strokeBorder(LF.Palette.line, lineWidth: 1)
                }
        }
    }

    /// The page ground behind this view, edge to edge under the bars. On a `ScrollView` or
    /// `List` the list's own background is hidden; on the Mac the window takes it too.
    func groundBackground() -> some View {
        self
            .scrollContentBackground(.hidden)
            .background(LF.Palette.ground.ignoresSafeArea())
            #if os(macOS)
            .containerBackground(LF.Palette.ground, for: .window)
            #endif
    }
}

// MARK: - Night band

/// The site's dark band (`.band-night`): a full-width `night` strip for a moment that should
/// stand apart (a call to action, a closing line, a big figure). One per screen at most.
///
/// Inside it `\.pitOnNight` is on, so the primitives swap to the night colours (text to
/// `nightText`, muted to `nightMuted`, surfaces to `night2`, lines to `nightLine`, links to
/// `go`, the line button to the night button). It never forces `.colorScheme(.dark)`.
///
/// With a still: at regular width the photo fills the band under a flat ink overlay at `tint`
/// with the words in five of twelve columns on `side`; compact stacks the photo on top at
/// 16:10 and the words on night below. Never a gradient. Pass the page's margin as `bleed`
/// so the band reaches the screen edges from inside a padded column.
struct NightBand<Content: View>: View {
    typealias Side = NightBandSide

    var still: Still?
    var tint: Double
    var side: Side
    var bleed: CGFloat
    @ViewBuilder var content: Content

    @Environment(\.pitMetrics) private var metrics
    @Environment(\.colorScheme) private var colorScheme

    init(still: Still? = nil, tint: Double = 0.2, side: Side = .trailing, bleed: CGFloat = 0, @ViewBuilder content: () -> Content) {
        self.still = still
        self.tint = tint
        self.side = side
        self.bleed = bleed
        self.content = content()
    }

    private var words: some View {
        VStack(alignment: .leading, spacing: 16) { content }
            .environment(\.pitOnNight, true)
            .foregroundStyle(LF.Palette.nightText)
            .tint(LF.Palette.go)
    }

    var body: some View {
        Group {
            if let still, metrics.regular {
                NightBandColumns(side: side) { words }
                    .padding(.vertical, metrics.bandPadding)
                    .frame(maxWidth: .infinity)
                    .background {
                        StillFill(still: still)
                            .overlay(LF.Palette.night.opacity(tint))
                            .padding(.horizontal, -bleed)
                            .clipped()
                    }
            } else if let still {
                VStack(spacing: 0) {
                    StillFill(still: still)
                        .aspectRatio(16 / 10, contentMode: .fit)
                        .padding(.horizontal, -bleed)
                        .clipped()
                        .accessibilityLabel(still.alt)
                        .accessibilityAddTraits(.isImage)
                    words
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(.vertical, metrics.bandPadding)
                        .background { LF.Palette.night.padding(.horizontal, -bleed) }
                }
            } else {
                words
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.vertical, metrics.bandPadding)
                    .background { LF.Palette.night.padding(.horizontal, -bleed) }
            }
        }
        .overlay(alignment: .top) { darkRule }
        .overlay(alignment: .bottom) { darkRule }
    }

    /// In dark mode `night` sits below the ground, so the band is framed by `nightLine` rules.
    @ViewBuilder private var darkRule: some View {
        if colorScheme == .dark {
            LF.Palette.nightLine
                .frame(height: 1)
                .padding(.horizontal, -bleed)
                .accessibilityHidden(true)
        }
    }
}

/// Which side of a `NightBand` with a still holds the words at regular width.
enum NightBandSide: Sendable, Hashable { case leading, trailing }

/// Lays the band's words in five of twelve columns on one side (columns 8 to 12, or 1 to 5).
private struct NightBandColumns: Layout {
    let side: NightBandSide

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let width = proposal.width ?? 960
        let column = width * 5 / 12
        let height = subviews.map { $0.sizeThatFits(ProposedViewSize(width: column, height: nil)).height }.max() ?? 0
        return CGSize(width: width, height: height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        let column = bounds.width * 5 / 12
        let x = side == .trailing ? bounds.maxX - column : bounds.minX
        for subview in subviews {
            subview.place(at: CGPoint(x: x, y: bounds.minY), anchor: .topLeading,
                          proposal: ProposedViewSize(width: column, height: bounds.height))
        }
    }
}
