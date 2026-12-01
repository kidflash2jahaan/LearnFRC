import SwiftUI

/// One quiz option's state (spec 4.20).
enum QuizOptionState: Sendable, Hashable {
    /// Not picked, not checked.
    case idle
    /// Picked, before checking.
    case picked
    /// Checked and right.
    case right
    /// Checked and wrong.
    case wrong
    /// Another option once the question is checked.
    case dimmed
}

/// A quiz option as a button (the site's `.q` option): `28 | text | 22`, min height 56, radius 14.
///
///     Button { pick(i) } label: { Text(option) }
///         .buttonStyle(QuizOptionStyle(letter: "A", state: state))
///
/// Idle options rest on `edge` and rise 1pt under a pointer; a picked one gets the 1.5pt ink
/// border and an ink key; right is `goSoft` with a `goInk` tick, wrong `stopSoft` with a stop
/// cross; the others drop to a `line` border and muted text once checked (no opacity, so they
/// stay readable). At the accessibility sizes the key sits above the text.
struct QuizOptionStyle: ButtonStyle {
    var letter: String
    var state: QuizOptionState

    init(letter: String, state: QuizOptionState) {
        self.letter = letter
        self.state = state
    }

    func makeBody(configuration: Configuration) -> some View {
        QuizOptionFace(configuration: configuration, letter: letter, state: state)
    }
}

private struct QuizOptionFace: View {
    let configuration: ButtonStyleConfiguration
    let letter: String
    let state: QuizOptionState

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.isFocused) private var isFocused
    @State private var isHovering = false

    private var interactive: Bool { state == .idle || state == .picked }

    private var fill: Color {
        switch state {
        case .right: LF.Palette.goSoft
        case .wrong: LF.Palette.stopSoft
        default: LF.Palette.surface
        }
    }

    private var border: Color {
        switch state {
        case .idle: isHovering ? LF.Palette.lineStrong : LF.Palette.edge
        case .picked: LF.Palette.ink
        case .right: LF.Palette.goInk
        case .wrong: LF.Palette.stop
        case .dimmed: LF.Palette.line
        }
    }

    private var travel: CGFloat {
        guard interactive, !reduceMotion else { return 0 }
        if configuration.isPressed { return 1 }
        return isHovering && state == .idle ? -1 : 0
    }

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: LF.Radius.m, style: .continuous)
        let text = configuration.label
            .lfText(.quizOption, color: state == .dimmed ? LF.Palette.muted : LF.Palette.ink)
            .frame(maxWidth: .infinity, alignment: .leading)
        Group {
            if typeSize.isAccessibilitySize {
                VStack(alignment: .leading, spacing: 10) {
                    HStack {
                        QuizOptionKey(letter: letter, state: state)
                        Spacer(minLength: 0)
                        QuizMark(state: state)
                    }
                    text
                }
            } else {
                HStack(alignment: .center, spacing: 12) {
                    QuizOptionKey(letter: letter, state: state)
                    text
                    QuizMark(state: state)
                }
            }
        }
        .padding(.vertical, 12)
        .padding(.horizontal, 14)
        .frame(maxWidth: .infinity, minHeight: 56, alignment: .leading)
        .background(fill, in: shape)
        .overlay { shape.strokeBorder(border, lineWidth: state == .picked ? 1.5 : 1) }
        .overlay {
            if isFocused {
                RoundedRectangle(cornerRadius: LF.Radius.m + 3, style: .continuous)
                    .strokeBorder(LF.Palette.goInk, lineWidth: 2)
                    .padding(-4)
            }
        }
        .contentShape(shape)
        .scaleEffect(interactive && configuration.isPressed && !reduceMotion ? 0.985 : 1)
        .offset(y: travel)
        .onHover { isHovering = $0 && interactive }
        #if os(iOS)
        .hoverEffectDisabled()
        #endif
        .focusEffectDisabled()
        .animation(reduceMotion ? nil : LF.Motion.press, value: configuration.isPressed)
        .animation(reduceMotion ? nil : LF.Motion.hoverIn, value: isHovering)
    }
}

/// The option's letter key: 28pt square, radius 8, `label` text. Ink when picked, `go` when
/// right (it pops to 1.08), `stop` when wrong.
struct QuizOptionKey: View {
    let letter: String
    let state: QuizOptionState

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @ScaledMetric(relativeTo: .footnote) private var side: CGFloat = 28

    private var fill: Color {
        switch state {
        case .idle, .dimmed: LF.Palette.sunk
        case .picked: LF.Palette.ink
        case .right: LF.Palette.go
        case .wrong: LF.Palette.stop
        }
    }

    private var text: Color {
        switch state {
        case .idle, .dimmed: LF.Palette.muted
        case .picked: LF.Palette.onInk
        case .right: LF.Palette.onGo
        case .wrong: LF.Palette.onStop
        }
    }

    var body: some View {
        Text(letter)
            .lfText(.label, color: text)
            .dynamicTypeSize(...DynamicTypeSize.accessibility2)
            .frame(width: max(28, side), height: max(28, side))
            .background(fill, in: RoundedRectangle(cornerRadius: LF.Radius.key, style: .continuous))
            .scaleEffect(state == .right && !reduceMotion ? 1.08 : 1)
            .animation(reduceMotion ? nil : LF.Motion.led, value: state)
            .accessibilityHidden(true)
    }
}

/// The mark at the end of a checked option: a `goInk` tick (drawn in) or a `stop` cross.
struct QuizMark: View {
    let state: QuizOptionState

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var drawn = false

    var body: some View {
        ZStack {
            switch state {
            case .right:
                QuizTick()
                    .trim(from: 0, to: drawn || reduceMotion ? 1 : 0)
                    .stroke(LF.Palette.goInk, style: StrokeStyle(lineWidth: 2.4, lineCap: .round, lineJoin: .round))
            case .wrong:
                QuizCross()
                    .trim(from: 0, to: drawn || reduceMotion ? 1 : 0)
                    .stroke(LF.Palette.stop, style: StrokeStyle(lineWidth: 2.4, lineCap: .round, lineJoin: .round))
            default:
                Color.clear
            }
        }
        .frame(width: 22, height: 22)
        .onAppear { draw() }
        .onChange(of: state) { _, _ in
            drawn = false
            draw()
        }
        .accessibilityHidden(true)
    }

    private func draw() {
        guard state == .right || state == .wrong, !reduceMotion else { return }
        withAnimation(state == .right ? LF.Motion.markDraw : LF.Motion.timing(LF.Motion.Curve.easeEnter, 0.3)) {
            drawn = true
        }
    }
}

private struct QuizTick: Shape {
    func path(in rect: CGRect) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: rect.minX + rect.width * 0.18, y: rect.minY + rect.height * 0.52))
        p.addLine(to: CGPoint(x: rect.minX + rect.width * 0.42, y: rect.minY + rect.height * 0.76))
        p.addLine(to: CGPoint(x: rect.minX + rect.width * 0.84, y: rect.minY + rect.height * 0.26))
        return p
    }
}

private struct QuizCross: Shape {
    func path(in rect: CGRect) -> Path {
        let inset = rect.insetBy(dx: rect.width * 0.24, dy: rect.height * 0.24)
        var p = Path()
        p.move(to: CGPoint(x: inset.minX, y: inset.minY))
        p.addLine(to: CGPoint(x: inset.maxX, y: inset.maxY))
        p.move(to: CGPoint(x: inset.maxX, y: inset.minY))
        p.addLine(to: CGPoint(x: inset.minX, y: inset.maxY))
        return p
    }
}
