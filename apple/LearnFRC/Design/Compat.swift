import SwiftUI

// The notebook kit's names, kept compiling while each work package converts its screens
// (spec 4.30). Everything here is deprecated so every build counts what's left, and the whole
// file is deleted at cleanup. Shims draw the Pit Lane piece, or nothing.

// MARK: - Palette, fonts, metrics, motion

extension LF.Palette {
    @available(*, deprecated, renamed: "ground")
    static var paper: Color { ground }
    @available(*, deprecated, renamed: "surface")
    static var card: Color { surface }
    @available(*, deprecated, renamed: "muted")
    static var graphite: Color { muted }
    @available(*, deprecated, renamed: "line")
    static var rule: Color { line }
    @available(*, deprecated, renamed: "sunk")
    static var kraft: Color { sunk }
    @available(*, deprecated, message: "Pit Lane has no graph paper")
    static var grid: Color { .clear }
    /// Text and links: `goInk`. A fill or meter: `go`. A selected fill: `goSoft`.
    @available(*, deprecated, renamed: "goInk")
    static var blue: Color { goInk }
    /// Fills that carried text: an interim night band until the package converts it.
    @available(*, deprecated, renamed: "night")
    static var blueButton: Color { night }
    @available(*, deprecated, renamed: "nightText")
    static var onBlue: Color { nightText }
    @available(*, deprecated, renamed: "sunk")
    static var rowWash: Color { sunk }
    @available(*, deprecated, renamed: "sunk")
    static var hoverWash: Color { sunk }
    @available(*, deprecated, renamed: "sunk")
    static var highlightWash: Color { sunk }
    @available(*, deprecated, renamed: "goSoft")
    static var selectionWash: Color { goSoft }
}

extension LF.Fonts {
    /// Pit Lane has no monospace voice: labels read as Funnel Sans 500 until converted
    /// (`LabelText`, `lfText(.label)`, figures through `CountText`, code through `code()`).
    @available(*, deprecated, message: "Pit Lane: see .claude-scratch/app-redesign/spec.md 4.0")
    static func mono(_ size: CGFloat = 13, weight: Font.Weight = .regular, relativeTo: Font.TextStyle = .caption) -> Font {
        body(size, weight: .medium, relativeTo: relativeTo)
    }

    /// Handwriting is gone: a plain 15pt line.
    @available(*, deprecated, message: "Pit Lane: see .claude-scratch/app-redesign/spec.md 4.0")
    static func note(_ size: CGFloat = 20, relativeTo: Font.TextStyle = .callout) -> Font {
        body(15, relativeTo: .callout)
    }
}

extension LF.Metrics {
    @available(*, deprecated, message: "Pit Lane borders are 1pt")
    static var stroke: CGFloat { 1 }
    @available(*, deprecated, message: "Pit Lane borders are 1pt; errors are stop, not heavy")
    static var heavyStroke: CGFloat { 1 }
    @available(*, deprecated, message: "Pit Lane borders are 1pt")
    static var hairline: CGFloat { 1 }
    @available(*, deprecated, message: "Pit Lane has no graph paper")
    static var gridStep: CGFloat { 23 }
    @available(*, deprecated, renamed: "measure")
    static var readableWidth: CGFloat { measure }
}

extension LF.Motion {
    @available(*, deprecated, renamed: "hoverIn")
    static var hover: Animation { hoverIn }
    @available(*, deprecated, renamed: "reveal")
    static var arrive: Animation { reveal }
    @available(*, deprecated, renamed: "accordion")
    static var settle: Animation { accordion }
    @available(*, deprecated, renamed: "meter")
    static var draw: Animation { meter }
    @available(*, deprecated, renamed: "led")
    static var stamp: Animation { led }
}

extension LF {
    /// Tilts are gone: every case lies flat.
    @available(*, deprecated, message: "Pit Lane: see .claude-scratch/app-redesign/spec.md 4.0")
    enum Tilt: Sendable, Hashable {
        case none, left, right
        case degrees(Double)

        static func preset(_ index: Int) -> Tilt { .none }

        var degrees: Double { 0 }
    }

    /// Hard offset drops are gone: every shadow is invisible.
    @available(*, deprecated, message: "Pit Lane: see .claude-scratch/app-redesign/spec.md 4.0")
    struct Shadow: Sendable, Hashable {
        let x: CGFloat
        let y: CGFloat
        let color: Color

        static let none = Shadow(x: 0, y: 0, color: .clear)
        static let card = Shadow(x: 0, y: 0, color: .clear)
        static let lifted = Shadow(x: 0, y: 0, color: .clear)
        static let ink = Shadow(x: 0, y: 0, color: .clear)
        static let ghost = Shadow(x: 0, y: 0, color: .clear)

        var isVisible: Bool { false }
    }
}

extension FontFace {
    @available(*, deprecated, renamed: "textRegular")
    static var bodyRegular: FontFace { .textRegular }
    @available(*, deprecated, renamed: "textMedium")
    static var bodyMedium: FontFace { .textMedium }
    @available(*, deprecated, renamed: "textSemiBold")
    static var bodySemiBold: FontFace { .textSemiBold }
    @available(*, deprecated, renamed: "textSemiBold")
    static var bodyBold: FontFace { .textSemiBold }
    @available(*, deprecated, renamed: "textSemiBold")
    static var bodyExtraBold: FontFace { .textSemiBold }
    @available(*, deprecated, renamed: "displayMedium")
    static var displaySmall: FontFace { .displayMedium }
    @available(*, deprecated, renamed: "displayMedium")
    static var displayLarge: FontFace { .displayMedium }
    @available(*, deprecated, renamed: "textRegular")
    static var monoRegular: FontFace { .textRegular }
    @available(*, deprecated, renamed: "textMedium")
    static var monoBold: FontFace { .textMedium }
    @available(*, deprecated, renamed: "textRegular")
    static var pen: FontFace { .textRegular }
    /// No bundled face is monospaced any more.
    @available(*, deprecated, message: "Pit Lane: code uses LF.Fonts.code()")
    var isMono: Bool { false }
}

extension EnvironmentValues {
    @available(*, deprecated, renamed: "pitPressed")
    var notebookCardPressed: Bool {
        get { pitPressed }
        set { pitPressed = newValue }
    }
}

/// 1.0's raw notebook tokens, kept only for the feature files that still read them. Every
/// movement is neutral, so nothing lands, drops or tilts.
@available(*, deprecated, message: "Pit Lane: see .claude-scratch/app-redesign/spec.md 4.0")
nonisolated enum SiteTokens {
    typealias RGBA = PitTokens.RGBA

    enum Movement {
        static let liftRise: CGFloat = 0
        static let pressTravel: CGFloat = 1
        static let settleRise: CGFloat = 0
        static let straightenAngle: Double = 0
        static let straightenRise: CGFloat = 0
        static let inkDrop: CGFloat = 0
        static let inkScale: CGFloat = 1
    }

    enum Tilt {
        static let standard: Double = 0
        static let presets: [Double] = [0, 0, 0, 0]
        static let brand: Double = 0
    }

    enum Duration {
        static let press: Double = 0.09
        static let hover: Double = 0.15
        static let lift: Double = 0.18
        static let enter: Double = 0.36
        static let draw: Double = 0.6
    }

    enum Ease {
        static let out = PitTokens.Curve.ease
        static let move = PitTokens.Curve.easeEnter
        static let draw = PitTokens.Curve.easeEnter
    }
}

// MARK: - Cards and boxes

/// 1.0's index card: now a `PitCard`. Tilt and tape are ignored; `lift` makes it linked.
@available(*, deprecated, message: "Pit Lane: see .claude-scratch/app-redesign/spec.md 4.0")
struct NotebookCard<Content: View>: View {
    var lift: Bool
    var padding: CGFloat?
    var alignment: HorizontalAlignment
    @ViewBuilder var content: Content

    init(tilt: LF.Tilt = .none,
         tape: Bool = false,
         lift: Bool = false,
         padding: CGFloat? = nil,
         alignment: HorizontalAlignment = .leading,
         tapeAngle: Double? = nil,
         @ViewBuilder content: () -> Content) {
        self.lift = lift
        self.padding = padding
        self.alignment = alignment
        self.content = content()
    }

    var body: some View {
        PitCard(linked: lift, padding: padding, alignment: alignment) { content }
    }
}

@available(*, deprecated, renamed: "PitTileButtonStyle")
typealias NotebookCardButtonStyle = PitTileButtonStyle

extension ButtonStyle where Self == PitTileButtonStyle {
    @available(*, deprecated, renamed: "tile")
    static var notebookCard: PitTileButtonStyle { PitTileButtonStyle() }
}

/// 1.0's hand-drawn box: now a continuous rounded rectangle (22 for `.a` and `.b`, 10 for `.s`).
@available(*, deprecated, message: "Pit Lane: use RoundedRectangle(cornerRadius: LF.Radius.l or .s, style: .continuous)")
nonisolated struct HandShape: InsettableShape {
    enum Size: Sendable, Hashable, CaseIterable {
        case a, b, s

        var radius: CGFloat { self == .s ? 10 : 22 }
    }

    var size: Size
    var insetAmount: CGFloat = 0

    init(_ size: Size = .a) {
        self.size = size
    }

    func inset(by amount: CGFloat) -> HandShape {
        var shape = self
        shape.insetAmount += amount
        return shape
    }

    func path(in rect: CGRect) -> Path {
        let r = rect.insetBy(dx: insetAmount, dy: insetAmount)
        guard r.width > 0, r.height > 0 else { return Path() }
        return RoundedRectangle(cornerRadius: max(0, size.radius - insetAmount), style: .continuous).path(in: r)
    }
}

/// Tape is gone: an empty shape.
@available(*, deprecated, message: "Pit Lane has no tape")
nonisolated struct TapeShape: Shape {
    func path(in rect: CGRect) -> Path { Path() }
}

/// Tape is gone: draws nothing.
@available(*, deprecated, message: "Pit Lane has no tape")
struct TapeStrip: View {
    init(angle: Double = -3.4, width: CGFloat = 88, height: CGFloat = 24) {}

    var body: some View {
        Color.clear.frame(width: 0, height: 0).accessibilityHidden(true)
    }

    static let angles: [Double] = [0]

    static func angle(for index: Int) -> Double { 0 }
}

extension View {
    /// 1.0's box: now `.pitCard(radius:)`.
    @available(*, deprecated, message: "Pit Lane: use .pitCard(radius:)")
    func notebookBox(radius: HandShape.Size = .a, shadow: LF.Shadow = .card) -> some View {
        pitCard(radius: radius.radius)
    }

    /// 1.0's floating sheet: now `.pitFloat()`.
    @available(*, deprecated, renamed: "pitFloat")
    func notebookSurface() -> some View {
        pitFloat(radius: LF.Radius.m)
    }

    /// 1.0's graph-paper ground: now `.groundBackground()`.
    @available(*, deprecated, renamed: "groundBackground")
    func paperBackground(ruled: Bool = true) -> some View {
        groundBackground()
    }
}

/// 1.0's box drawing: now `PitBoxBackground` (1pt border, no drop).
@available(*, deprecated, message: "Pit Lane: use PitBoxBackground(radius:fill:border:dashed:)")
struct NotebookBoxBackground: View {
    var size: HandShape.Size = .a
    var shadow: LF.Shadow = .card
    var fill: Color = LF.Palette.surface
    var border: Color = LF.Palette.line
    var borderWidth: CGFloat = 1
    var dashed: Bool = false

    var body: some View {
        PitBoxBackground(radius: size.radius, fill: fill, border: border, dashed: dashed)
    }
}

/// 1.0's paper: now the plain ground.
@available(*, deprecated, renamed: "groundBackground")
struct PaperBackground: View {
    init(offset: CGPoint = .zero, ruled: Bool = true) {}

    var body: some View {
        LF.Palette.ground
            .ignoresSafeArea()
            .allowsHitTesting(false)
            .accessibilityHidden(true)
    }
}

/// 1.0's dashed callout: now a `PitWell`.
@available(*, deprecated, renamed: "PitWell")
struct NoteCallout<Content: View>: View {
    @ViewBuilder var content: Content

    init(@ViewBuilder content: () -> Content) {
        self.content = content()
    }

    var body: some View {
        PitWell { content }
    }
}

/// 1.0's blue band: an interim night box (radius 22, padding 20), so the text its call sites
/// set to `onBlue` stays readable until the package converts it to a `FigureStrip` or a
/// `NightBand`.
@available(*, deprecated, message: "Pit Lane: use FigureStrip in a PitFrame, or NightBand")
struct SlabView<Content: View>: View {
    @ViewBuilder var content: Content

    init(@ViewBuilder content: () -> Content) {
        self.content = content()
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 4) { content }
            .foregroundStyle(LF.Palette.nightText)
            .tint(LF.Palette.nightText)
            .environment(\.pitOnNight, true)
            .padding(20)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(LF.Palette.night, in: RoundedRectangle(cornerRadius: LF.Radius.l, style: .continuous))
    }
}

// MARK: - Rules

/// 1.0's 2pt ink rule: now `Rule()`.
@available(*, deprecated, renamed: "Rule")
struct InkRule: View {
    var color: Color = LF.Palette.line
    var thickness: CGFloat = 1

    var body: some View { Rule() }
}

/// 1.0's dashed hairline: now a solid `Rule()`.
@available(*, deprecated, renamed: "Rule")
struct DashedRule: View {
    var color: Color = LF.Palette.line
    var thickness: CGFloat = 1

    var body: some View { Rule() }
}

// MARK: - Buttons and controls

/// 1.0's button style: primary is now the ink button, ghost the line button, destructive the
/// danger button.
@available(*, deprecated, renamed: "PitButtonStyle")
struct InkButtonStyle: ButtonStyle {
    enum Kind: Sendable, Hashable { case primary, ghost, destructive }
    enum Size: Sendable, Hashable { case small, regular, large }

    var kind: Kind
    var size: Size
    var fullWidth: Bool

    init(_ kind: Kind = .primary, size: Size = .regular, fullWidth: Bool = false) {
        self.kind = kind
        self.size = size
        self.fullWidth = fullWidth
    }

    func makeBody(configuration: Configuration) -> some View {
        let variant: PitButtonStyle.Variant = switch kind {
        case .primary: .ink
        case .ghost: .line
        case .destructive: .danger
        }
        let pitSize: PitButtonStyle.Size = switch size {
        case .small: .small
        case .regular: .regular
        case .large: .large
        }
        return PitButtonStyle(variant, size: pitSize, fullWidth: fullWidth).makeBody(configuration: configuration)
    }
}

/// 1.0's tag: now a `PitChip` (`on: true` is a go chip with a lit LED).
@available(*, deprecated, renamed: "PitChip")
struct TagView: View {
    let text: String
    var on: Bool
    var systemImage: String?

    init(_ text: String, on: Bool = false, systemImage: String? = nil) {
        self.text = text
        self.on = on
        self.systemImage = systemImage
    }

    var body: some View {
        PitChip(text, tone: on ? .go : .plain, systemImage: systemImage)
    }
}

@available(*, deprecated, renamed: "PitFilterChipStyle")
typealias TagToggleStyle = PitFilterChipStyle

extension ToggleStyle where Self == PitFilterChipStyle {
    @available(*, deprecated, renamed: "filterChip")
    static var tag: PitFilterChipStyle { PitFilterChipStyle() }
}

/// 1.0's tab strip: now a `PitSegmented` in tabs mode.
@available(*, deprecated, message: "Pit Lane: use PitSegmented(selection:options:mode:label:) or PitTabs")
struct InkTabStrip<Value: Hashable>: View {
    @Binding var selection: Value
    let tabs: [(value: Value, title: String)]

    init(selection: Binding<Value>, tabs: [(value: Value, title: String)]) {
        self._selection = selection
        self.tabs = tabs
    }

    var body: some View {
        PitSegmented(selection: $selection, options: tabs, mode: .tabs)
    }
}

// MARK: - Text

/// 1.0's mono slug: now `LabelText` (size and weight are ignored; rewrite the copy).
@available(*, deprecated, message: "Pit Lane: use LabelText and rewrite the copy in sentence case")
struct SlugText: View {
    let text: String
    var color: Color?

    init(_ text: String, color: Color? = nil, size: CGFloat = 12.5, weight: Font.Weight = .regular) {
        self.text = text
        self.color = color
    }

    var body: some View {
        LabelText(text, color: color)
    }
}

/// 1.0's pen-stroke kicker: renders a plain label until the call is deleted.
@available(*, deprecated, message: "Pit Lane: delete the kicker")
struct SectionLabel: View {
    let text: String

    init(_ text: String) {
        self.text = text
    }

    var body: some View {
        LabelText(text)
    }
}

/// 1.0's handwritten note: a plain `small` line until the call is deleted or rewritten.
@available(*, deprecated, message: "Pit Lane: delete the note, or keep the fact as a small sentence")
struct MarkerText: View {
    let text: String

    init(_ text: String, size: CGFloat = 20, angle: Double = -1.2) {
        self.text = text
    }

    var body: some View {
        Text(text)
            .lfText(.small)
            .fixedSize(horizontal: false, vertical: true)
    }
}

/// 1.0's overhang renderer: draws each line as laid out.
@available(*, deprecated, message: "Pit Lane: no longer needed")
struct PenOverhangRenderer: TextRenderer {
    func draw(layout: Text.Layout, in context: inout GraphicsContext) {
        for line in layout {
            context.draw(line)
        }
    }
}

/// 1.0's wordmark: now `Wordmark` (drawn from the site's paths).
@available(*, deprecated, message: "Pit Lane: use Wordmark(height:label:)")
struct LearnFRCWordmark: View {
    var size: CGFloat

    init(size: CGFloat = 22) {
        self.size = size
    }

    var body: some View {
        Wordmark(height: size * 0.85, label: "LearnFRC")
    }
}

// MARK: - Marks

/// 1.0's stamp: now a `DoneMark` (a go chip and its caption).
@available(*, deprecated, message: "Pit Lane: use DoneMark(title:caption:) or PitRing")
struct StampView: View {
    let title: String
    var caption: String?

    init(_ title: String = "Completed", caption: String? = nil, footnote: String? = nil, lands: Bool = true) {
        self.title = title
        self.caption = caption
    }

    var body: some View {
        DoneMark(title: title, caption: caption)
    }
}

/// 1.0's pending stamp: now a `PitRing` with the percent inside.
@available(*, deprecated, message: "Pit Lane: use PitRing(value:max:)")
struct PendingStampView: View {
    let percent: Int
    var caption: String

    init(percent: Int, caption: String = "Not finished yet") {
        self.percent = percent
        self.caption = caption
    }

    var body: some View {
        PitRing(value: Double(percent), max: 100, size: 64, label: caption) {
            Text("\(min(max(percent, 0), 100))%")
                .font(LF.Fonts.display(15, relativeTo: .callout).monospacedDigit())
                .foregroundStyle(LF.Palette.ink)
        }
    }
}

/// 1.0's pen check shape (`M12 48 L44 76 L108 12` in a 120 x 90 box), kept for the call sites
/// that still draw it.
@available(*, deprecated, message: "Pit Lane: use CheckGlyph or an LED")
nonisolated struct PenCheckShape: Shape {
    func path(in rect: CGRect) -> Path {
        let sx = rect.width / 120, sy = rect.height / 90
        var p = Path()
        p.move(to: CGPoint(x: rect.minX + 12 * sx, y: rect.minY + 48 * sy))
        p.addLine(to: CGPoint(x: rect.minX + 44 * sx, y: rect.minY + 76 * sy))
        p.addLine(to: CGPoint(x: rect.minX + 108 * sx, y: rect.minY + 12 * sy))
        return p
    }
}

/// 1.0's small check: now `CheckGlyph`.
@available(*, deprecated, renamed: "CheckGlyph")
struct PenCheckMark: View {
    var size: CGFloat = 18

    var body: some View {
        CheckGlyph(size: size)
    }
}

/// 1.0's completion burst: now `PitConfetti`.
@available(*, deprecated, renamed: "PitConfetti")
struct CompletionBurst: View {
    var trigger: Int
    var ticks: Int = 6

    var body: some View {
        PitConfetti(trigger: trigger)
    }
}
