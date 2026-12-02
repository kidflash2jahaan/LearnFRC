import SwiftUI

// MARK: - Meter

/// Progress through a department, a lesson or the week (`.meter`), spec 4.12: a `sunk` capsule
/// track with a 1pt line and a `go` fill. The figure is always printed with it, never the bar
/// alone.
///
///     MeterView(value: 0.42, label: "Progress")                 // "Progress ......... 42%"
///     MeterView(value: 3 / 5, label: "This week", valueText: "3 of 5")
///     MeterView(value: done / total, style: .slim)              // bar with the % beside it
///
/// The bar animates only when the value changes while on screen (600ms), never on appear,
/// and not at all under Reduce Motion. With Increase Contrast the fill gets a 1pt `goInk` edge.
struct MeterView: View {
    enum Style: Sendable, Hashable {
        /// 8pt track, the default.
        case regular
        /// 6pt track, for rows.
        case slim
        /// 12pt track, for the certificate and the dashboard.
        case large
    }

    let value: Double
    var label: String?
    var valueText: String?
    var style: Style

    init(value: Double, label: String? = nil, valueText: String? = nil, style: Style = .regular) {
        self.value = value
        self.label = label
        self.valueText = valueText
        self.style = style
    }

    private var fraction: Double { value.isFinite ? min(max(value, 0), 1) : 0 }
    private var percentText: String { "\(Int((fraction * 100).rounded()))%" }
    private var figure: String { valueText ?? percentText }

    var body: some View {
        Group {
            if let label {
                VStack(alignment: .leading, spacing: 8) {
                    // The figure sits at the end of the label's line while both fit whole, and
                    // under the label when they don't (the largest sizes), so neither breaks.
                    ViewThatFits(in: .horizontal) {
                        HStack(alignment: .firstTextBaseline) {
                            LabelText(label).fixedSize()
                            Spacer(minLength: 8)
                            figureText
                        }
                        VStack(alignment: .leading, spacing: 2) {
                            LabelText(label)
                            figureText
                        }
                    }
                    MeterBar(fraction: fraction, style: style)
                }
            } else {
                HStack(spacing: 10) {
                    MeterBar(fraction: fraction, style: style)
                    figureText
                }
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(label ?? "Progress")
        .accessibilityValue(valueText.map { "\($0), \(percentText)" } ?? percentText)
    }

    private var figureText: some View {
        Text(figure)
            .lfText(.label)
            .monospacedDigit()
            .fixedSize()
    }
}

/// The meter's bar alone (hidden from VoiceOver: the figure beside it carries the value).
struct MeterBar: View {
    let fraction: Double
    var style: MeterView.Style = .regular

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.colorSchemeContrast) private var contrast
    @Environment(\.pitOnNight) private var onNight

    private var height: CGFloat {
        switch style {
        case .regular: 8
        case .slim: 6
        case .large: 12
        }
    }

    var body: some View {
        let roles = LF.Palette.roles(onNight: onNight)
        GeometryReader { proxy in
            Capsule()
                .fill(LF.Palette.go)
                .overlay {
                    if contrast == .increased {
                        Capsule().strokeBorder(LF.Palette.goInk, lineWidth: 1)
                    }
                }
                .frame(width: fraction > 0 ? max(height, proxy.size.width * fraction) : 0)
                .frame(maxWidth: .infinity, alignment: .leading)
                .animation(reduceMotion ? nil : LF.Motion.meter, value: fraction)
        }
        .frame(height: height)
        // The track's border sits under the fill, so the fill's own edge (goInk in high
        // contrast) shows all the way round instead of running into the grey.
        .background {
            Capsule().fill(roles.sunk)
                .overlay { Capsule().strokeBorder(roles.line, lineWidth: 1) }
        }
        .clipShape(Capsule())
        .accessibilityHidden(true)
    }
}

// MARK: - Ring

/// A progress ring (`.ring`), spec 4.13: a `sunk` track and a `go` trim from 12 o'clock, an
/// ink check drawn in when full. `fresh: true` fills it from empty (a completion that just
/// happened); otherwise it sits at its value. One element for VoiceOver: "label, N percent".
struct PitRing<Center: View>: View {
    let value: Double
    let max: Double
    var size: CGFloat
    var stroke: CGFloat
    var label: String
    var fresh: Bool
    @ViewBuilder var center: Center

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.colorSchemeContrast) private var contrast
    @State private var shown: Double?
    @State private var checkDrawn = false

    init(value: Double, max: Double, size: CGFloat = 64, stroke: CGFloat = 6, label: String,
         fresh: Bool = false, @ViewBuilder center: () -> Center) {
        self.value = value
        self.max = max
        self.size = size
        self.stroke = stroke
        self.label = label
        self.fresh = fresh
        self.center = center()
    }

    private var fraction: Double {
        guard max > 0, value.isFinite else { return 0 }
        return Swift.min(Swift.max(value / max, 0), 1)
    }

    private var drawn: Double { shown ?? fraction }
    private var isFull: Bool { fraction >= 1 }

    var body: some View {
        ZStack {
            Circle()
                .inset(by: stroke / 2)
                .stroke(LF.Palette.sunk, lineWidth: stroke)
            if drawn > 0 {
                if contrast == .increased {
                    arc.stroke(LF.Palette.goInk, style: StrokeStyle(lineWidth: stroke, lineCap: .round))
                    arc.stroke(LF.Palette.go, style: StrokeStyle(lineWidth: Swift.max(stroke - 2, 1), lineCap: .round))
                } else {
                    arc.stroke(LF.Palette.go, style: StrokeStyle(lineWidth: stroke, lineCap: .round))
                }
            }
            if isFull {
                RingCheck()
                    .trim(from: 0, to: checkDrawn || reduceMotion ? 1 : 0)
                    .stroke(LF.Palette.ink, style: StrokeStyle(lineWidth: 3 * size / 64, lineCap: .round, lineJoin: .round))
            } else {
                center
            }
        }
        .frame(width: size, height: size)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(label)
        .accessibilityValue("\(Int((fraction * 100).rounded())) percent")
        .onAppear(perform: appear)
        .onChange(of: fraction) { _, _ in
            shown = nil
            if isFull { drawCheck(after: 0) }
        }
    }

    private var arc: some Shape {
        Circle()
            .inset(by: stroke / 2)
            .trim(from: 0, to: drawn)
            .rotation(.degrees(-90))
    }

    private func appear() {
        guard fresh, !reduceMotion else {
            checkDrawn = true
            return
        }
        shown = 0
        withAnimation(LF.Motion.ring) { shown = fraction }
        if isFull { drawCheck(after: 0.9) }
    }

    private func drawCheck(after delay: Double) {
        guard !reduceMotion else {
            checkDrawn = true
            return
        }
        checkDrawn = false
        withAnimation(LF.Motion.markDraw.delay(delay)) { checkDrawn = true }
    }
}

extension PitRing where Center == EmptyView {
    init(value: Double, max: Double, size: CGFloat = 64, stroke: CGFloat = 6, label: String, fresh: Bool = false) {
        self.init(value: value, max: max, size: size, stroke: stroke, label: label, fresh: fresh) { EmptyView() }
    }
}

/// The ring's check: `M22 32.5 l7 7 l13 -14` in a 64 box.
private struct RingCheck: Shape {
    func path(in rect: CGRect) -> Path {
        let s = rect.width / 64
        var p = Path()
        p.move(to: CGPoint(x: rect.minX + 22 * s, y: rect.minY + 32.5 * s))
        p.addLine(to: CGPoint(x: rect.minX + 29 * s, y: rect.minY + 39.5 * s))
        p.addLine(to: CGPoint(x: rect.minX + 42 * s, y: rect.minY + 25.5 * s))
        return p
    }
}

// MARK: - Pips

/// A grid of pips (certificate lessons, "3 of 5" this week): 10pt tall, radius 5, `sunk` with a
/// 1pt line, `go` when on. Hidden from VoiceOver: the figure is printed beside it.
struct PitPips: View {
    let count: Int
    let on: Int
    var columns: Int

    @Environment(\.colorSchemeContrast) private var contrast
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    init(count: Int, on: Int, columns: Int = 10) {
        self.count = count
        self.on = on
        self.columns = columns
    }

    var body: some View {
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 5), count: Swift.max(1, columns)), spacing: 5) {
            ForEach(0..<Swift.max(0, count), id: \.self) { index in
                let lit = index < on
                let shape = RoundedRectangle(cornerRadius: LF.Radius.pip, style: .continuous)
                shape
                    .fill(lit ? LF.Palette.go : LF.Palette.sunk)
                    .overlay {
                        if !lit {
                            shape.strokeBorder(LF.Palette.line, lineWidth: 1)
                        } else if contrast == .increased {
                            shape.strokeBorder(LF.Palette.goInk, lineWidth: 1)
                        }
                    }
                    .frame(height: 10)
            }
        }
        .animation(reduceMotion ? nil : .timingCurve(0.2, 0.8, 0.2, 1, duration: 0.2), value: on)
        .accessibilityHidden(true)
    }
}

/// One quiz pip's state.
enum QuizPipState: Sendable, Hashable {
    case idle, now, right, wrong
}

/// The quiz's question pips: 28 x 6, radius 3, 6 apart. Idle `sunk`, the current one `ink`,
/// right `go`, wrong `stop`. A pip springs (scale y 1.8 to 1) when it's answered.
struct QuizPips: View {
    let states: [QuizPipState]

    init(states: [QuizPipState]) {
        self.states = states
    }

    var body: some View {
        HStack(spacing: 6) {
            ForEach(Array(states.enumerated()), id: \.offset) { _, state in
                QuizPip(state: state)
            }
        }
        .accessibilityHidden(true)
    }
}

private struct QuizPip: View {
    let state: QuizPipState
    @Environment(\.colorSchemeContrast) private var contrast
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private var fill: Color {
        switch state {
        case .idle: LF.Palette.sunk
        case .now: LF.Palette.ink
        case .right: LF.Palette.go
        case .wrong: LF.Palette.stop
        }
    }

    private var answered: Bool { state == .right || state == .wrong }

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: LF.Radius.quizPip, style: .continuous)
        let pip = shape
            .fill(fill)
            .overlay {
                if state == .idle {
                    // Unanswered: outlined, or it's the card's own grey and disappears.
                    shape.strokeBorder(LF.Palette.lineStrong, lineWidth: 1)
                } else if state == .right && contrast == .increased {
                    shape.strokeBorder(LF.Palette.goInk, lineWidth: 1)
                }
            }
            .frame(width: 28, height: 6)
        if reduceMotion {
            pip
        } else {
            pip.keyframeAnimator(initialValue: 1.0, trigger: answered) { content, scale in
                content.scaleEffect(x: 1, y: scale)
            } keyframes: { _ in
                MoveKeyframe(answered ? 1.8 : 1.0)
                LinearKeyframe(1.0, duration: 0.38, timingCurve: .bezier(
                    startControlPoint: UnitPoint(x: 0.34, y: 1.56), endControlPoint: UnitPoint(x: 0.64, y: 1)))
            }
        }
    }
}

// MARK: - Lane

/// Steps in order (`.lane`), spec 4.13: a 12pt LED column joined by a 2pt line, each step's
/// name and its department. Used for a path's steps, the first-run steps and a start plan.
/// A lit LED always comes with its word ("Done", "Next") when the plan is in progress.
struct PitLane: View {
    struct Step: Identifiable, Sendable, Hashable {
        var id: String { "\(title)|\(detail ?? "")" }
        var title: String
        var detail: String?
        var lit: Bool
        /// "Done" or "Next", shown as a label so the state never rests on colour.
        var word: String?

        init(title: String, detail: String? = nil, lit: Bool = false, word: String? = nil) {
            self.title = title
            self.detail = detail
            self.lit = lit
            self.word = word
        }
    }

    let steps: [Step]

    init(steps: [Step]) {
        self.steps = steps
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            ForEach(Array(steps.enumerated()), id: \.offset) { index, step in
                HStack(alignment: .top, spacing: 14) {
                    LED(step.lit)
                        .padding(.top, 4)
                    VStack(alignment: .leading, spacing: 2) {
                        HStack(alignment: .firstTextBaseline, spacing: 8) {
                            Text(step.title)
                                .font(LF.Fonts.body(15, weight: .medium, relativeTo: .subheadline))
                                .foregroundStyle(LF.Palette.ink)
                            if let word = step.word {
                                Text(word).lfText(.label, color: step.lit ? LF.Palette.goInk : nil)
                            }
                        }
                        if let detail = step.detail {
                            Text(detail).lfText(.label)
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                .frame(minHeight: 40, alignment: .top)
                .overlay(alignment: .topLeading) {
                    if index < steps.count - 1 {
                        RoundedRectangle(cornerRadius: LF.Radius.bar, style: .continuous)
                            .fill(LF.Palette.line)
                            .frame(width: 2)
                            .frame(maxHeight: .infinity)
                            .padding(.top, 20)
                            .padding(.bottom, -6)
                            .offset(x: 5)
                            .accessibilityHidden(true)
                    }
                }
                .accessibilityElement(children: .combine)
            }
        }
    }
}
