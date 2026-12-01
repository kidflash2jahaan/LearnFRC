import SwiftUI

// MARK: - LED

/// The site's LED (`.led`), spec 4.6: a small light that means on, start here, selected, done,
/// saved, your row or live. Never decoration, and always beside words that say the same thing
/// (it is hidden from VoiceOver). In a list of lessons or modules a lit LED means done and
/// nothing else.
///
/// Off: `sunk` with a 1.5pt `lineStrong` ring. On: `go` with a 1.5pt `goInk` ring and a 4pt
/// `goSoft` halo. Stop: `stop`, `stopRing`, `stopSoft`. It pops (0.6 to 1, spring) when it
/// changes; `pulse` adds the live halo.
struct LED: View {
    enum Size: Sendable, Hashable { case regular, small }
    enum Tone: Sendable, Hashable { case go, stop }

    var on: Bool
    var size: Size
    var tone: Tone
    var pulse: Bool

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.pitOnNight) private var onNight
    @State private var pulsing = false

    init(_ on: Bool, size: Size = .regular, tone: Tone = .go, pulse: Bool = false) {
        self.on = on
        self.size = size
        self.tone = tone
        self.pulse = pulse
    }

    private var diameter: CGFloat { size == .regular ? 12 : 8 }

    private var fill: Color {
        guard on else { return onNight ? LF.Palette.night2 : LF.Palette.sunk }
        return tone == .go ? LF.Palette.go : LF.Palette.stop
    }

    private var ring: Color {
        guard on else { return onNight ? LF.Palette.nightRing : LF.Palette.lineStrong }
        return tone == .go ? LF.Palette.goInk : LF.Palette.stopRing
    }

    private var halo: Color {
        if tone == .stop { return LF.Palette.stopSoft }
        return onNight ? LF.Palette.go.opacity(0.25) : LF.Palette.goSoft
    }

    var body: some View {
        let light = ZStack {
            if on {
                Circle()
                    .fill(halo)
                    .frame(width: diameter + 8, height: diameter + 8)
            }
            if on && pulse && !reduceMotion {
                Circle()
                    .fill(LF.Palette.go)
                    .frame(width: diameter, height: diameter)
                    .scaleEffect(pulsing ? 2.1 : 1)
                    .opacity(pulsing ? 0 : 0.55)
                    .onAppear {
                        withAnimation(LF.Motion.pulse) { pulsing = true }
                    }
            }
            Circle()
                .fill(fill)
                .overlay { Circle().strokeBorder(ring, lineWidth: 1.5) }
                .frame(width: diameter, height: diameter)
        }
        .frame(width: diameter, height: diameter)
        .animation(reduceMotion ? nil : .timingCurve(0.2, 0.8, 0.2, 1, duration: 0.16), value: on)

        Group {
            if reduceMotion {
                light
            } else {
                light.keyframeAnimator(initialValue: 1.0, trigger: on) { content, scale in
                    content.scaleEffect(scale)
                } keyframes: { _ in
                    MoveKeyframe(0.6)
                    LinearKeyframe(1.0, duration: PitTokens.Duration.spring, timingCurve: .bezier(
                        startControlPoint: UnitPoint(x: 0.34, y: 1.56), endControlPoint: UnitPoint(x: 0.64, y: 1)))
                }
            }
        }
        .accessibilityHidden(true)
    }
}

/// A small check inside text (`checkmark`, semibold, `goInk`), in place of 1.0's pen checks.
struct CheckGlyph: View {
    var size: CGFloat = 16

    init(size: CGFloat = 16) {
        self.size = size
    }

    var body: some View {
        Image(systemName: "checkmark")
            .font(.system(size: size, weight: .semibold))
            .foregroundStyle(LF.Palette.goInk)
            .accessibilityHidden(true)
    }
}

/// A finished thing in a row or a header: a go chip with its lit LED ("Done", "Department
/// finished"), and an optional caption under it.
struct DoneMark: View {
    let title: String
    var caption: String?

    init(title: String = "Done", caption: String? = nil) {
        self.title = title
        self.caption = caption
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            PitChip(title, tone: .go)
            if let caption {
                LabelText(caption)
            }
        }
        .accessibilityElement(children: .combine)
    }
}

// MARK: - Empty state

/// What's empty and how to fill it (spec 4.18): a dashed `lineStrong` box, an off LED, a title,
/// a sentence and at most one `.lineSmall` action. Never invents rows, people or numbers.
struct PitEmptyState<Actions: View>: View {
    let title: String
    var message: String?
    @ViewBuilder var actions: Actions

    init(title: String, message: String? = nil, @ViewBuilder actions: () -> Actions) {
        self.title = title
        self.message = message
        self.actions = actions()
    }

    var body: some View {
        HStack(alignment: .top, spacing: 16) {
            LED(false)
                .padding(.top, 6)
            VStack(alignment: .leading, spacing: 6) {
                Text(title)
                    .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                    .foregroundStyle(LF.Palette.ink)
                if let message {
                    Text(message)
                        .font(LF.Fonts.body(15, relativeTo: .subheadline))
                        .lineHeight(.multiple(factor: 1.5))
                        .foregroundStyle(LF.Palette.muted)
                        .fixedSize(horizontal: false, vertical: true)
                }
                if Actions.self != EmptyView.self {
                    HStack(spacing: 12) { actions }
                        .buttonStyle(.lineSmall)
                        .padding(.top, 6)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(.vertical, LF.Metrics.emptyPaddingVertical)
        .padding(.horizontal, LF.Metrics.emptyPaddingHorizontal)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background { PitBoxBackground(radius: LF.Radius.l, fill: .clear, border: LF.Palette.lineStrong, dashed: true) }
        .accessibilityElement(children: .contain)
    }
}

extension PitEmptyState where Actions == EmptyView {
    init(title: String, message: String? = nil) {
        self.init(title: title, message: message) { EmptyView() }
    }
}

extension PitEmptyState where Actions == Button<Text> {
    /// An empty state with its one action.
    init(title: String, message: String? = nil, actionTitle: String, action: @escaping () -> Void) {
        self.init(title: title, message: message) { Button(actionTitle, action: action) }
    }
}

// MARK: - Notices

/// A message about the screen itself (spec 4.18): `.error` is the site's `stopSoft` box with a
/// stop LED; `.offline` and `.info` are wells. Retry goes in `actions` ("Try again", drawn
/// `.lineSmall`).
struct PitNotice<Actions: View>: View {
    enum Kind: Sendable, Hashable { case error, offline, info }

    let kind: Kind
    let title: String
    var message: String?
    var lit: Bool
    @ViewBuilder var actions: Actions

    init(kind: Kind, title: String, message: String? = nil, lit: Bool = false, @ViewBuilder actions: () -> Actions) {
        self.kind = kind
        self.title = title
        self.message = message
        self.lit = lit
        self.actions = actions()
    }

    var body: some View {
        switch kind {
        case .error:
            HStack(alignment: .top, spacing: 12) {
                LED(true, tone: .stop)
                    .padding(.top, 4)
                text(titleColor: LF.Palette.stop, messageColor: LF.Palette.ink)
            }
            .padding(.vertical, 14)
            .padding(.horizontal, 16)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(LF.Palette.stopSoft, in: RoundedRectangle(cornerRadius: LF.Radius.m, style: .continuous))
            .accessibilityElement(children: .contain)
        case .offline, .info:
            PitWell(led: kind == .info && lit ? .on : .off) {
                text(titleColor: LF.Palette.ink, messageColor: LF.Palette.ink)
            }
        }
    }

    private func text(titleColor: Color, messageColor: Color) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title)
                .font(LF.Fonts.body(15, weight: .semibold, relativeTo: .subheadline))
                .foregroundStyle(titleColor)
            if let message {
                Text(message)
                    .font(LF.Fonts.body(14, relativeTo: .subheadline))
                    .lineHeight(.multiple(factor: 1.45))
                    .foregroundStyle(messageColor)
                    .fixedSize(horizontal: false, vertical: true)
            }
            if Actions.self != EmptyView.self {
                HStack(spacing: 12) { actions }
                    .buttonStyle(.lineSmall)
                    .padding(.top, 8)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

extension PitNotice where Actions == EmptyView {
    init(kind: Kind, title: String, message: String? = nil, lit: Bool = false) {
        self.init(kind: kind, title: title, message: message, lit: lit) { EmptyView() }
    }
}

// MARK: - Skeleton

/// A loading placeholder shaped like the content: `sunk`, radius 10 (6 when 20pt tall or less),
/// breathing between full and 55% opacity every 1.4s. Still under Reduce Motion. No gradient.
struct SkeletonBlock: View {
    var height: CGFloat = 16
    var width: CGFloat?

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var dim = false

    init(height: CGFloat = 16, width: CGFloat? = nil) {
        self.height = height
        self.width = width
    }

    var body: some View {
        RoundedRectangle(cornerRadius: height <= 20 ? LF.Radius.micro : LF.Radius.s, style: .continuous)
            .fill(LF.Palette.sunk)
            .opacity(dim && !reduceMotion ? 0.55 : 1)
            .frame(width: width, height: height)
            .frame(maxWidth: width == nil ? .infinity : nil, alignment: .leading)
            .onAppear {
                guard !reduceMotion else { return }
                withAnimation(LF.Motion.skeleton) { dim = true }
            }
            .accessibilityLabel("Loading")
    }
}

// MARK: - Confetti

/// The one-shot moment when a quiz or a department is finished (spec 4.19): a `go` disc with a
/// halo springs in, an ink check draws, six `go` dots fly out, and it all fades within 900ms.
/// Fires each time `trigger` changes (never at 0). Absent under Reduce Motion, hidden from
/// VoiceOver. Place it as an overlay on the card that fired it.
struct PitConfetti: View {
    var trigger: Int

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    init(trigger: Int) {
        self.trigger = trigger
    }

    var body: some View {
        if reduceMotion || trigger == 0 {
            Color.clear.frame(width: 0, height: 0).accessibilityHidden(true)
        } else {
            Color.clear
                .frame(width: 0, height: 0)
                .keyframeAnimator(initialValue: 1.0, trigger: trigger) { content, t in
                    content.overlay { ConfettiDrawing(ms: t * 900) }
                } keyframes: { _ in
                    MoveKeyframe(0.0)
                    LinearKeyframe(1.0, duration: 0.9)
                }
                .allowsHitTesting(false)
                .accessibilityHidden(true)
        }
    }
}

/// The confetti at `ms` milliseconds into its 900ms run.
private struct ConfettiDrawing: View {
    let ms: Double

    static let offsets: [CGPoint] = [
        CGPoint(x: -46, y: -30), CGPoint(x: 44, y: -36), CGPoint(x: -58, y: 10),
        CGPoint(x: 60, y: 6), CGPoint(x: -30, y: 44), CGPoint(x: 34, y: 46),
    ]

    var body: some View {
        if ms < 900 {
            let fade = ms < 660 ? 1 : max(0, 1 - (ms - 660) / 240)
            let disc = PitBezier.spring(min(1, ms / 320))
            let check = PitBezier.easeEnter(min(1, max(0, (ms - 120) / 260)))
            let fly = PitBezier.easeEnter(min(1, max(0, (ms - 140) / 620)))
            ZStack {
                ForEach(0..<Self.offsets.count, id: \.self) { i in
                    Circle()
                        .fill(LF.Palette.go)
                        .frame(width: 8, height: 8)
                        .offset(x: Self.offsets[i].x * fly, y: Self.offsets[i].y * fly)
                        .opacity(ms < 140 ? 0 : 1)
                }
                Circle()
                    .fill(LF.Palette.goSoft)
                    .frame(width: 72, height: 72)
                    .scaleEffect(disc)
                Circle()
                    .fill(LF.Palette.go)
                    .frame(width: 56, height: 56)
                    .scaleEffect(disc)
                ConfettiCheck()
                    .trim(from: 0, to: check)
                    .stroke(LF.Palette.ink, style: StrokeStyle(lineWidth: 3, lineCap: .round, lineJoin: .round))
                    .frame(width: 56, height: 56)
            }
            .opacity(fade)
        }
    }
}

private struct ConfettiCheck: Shape {
    func path(in rect: CGRect) -> Path {
        let s = rect.width / 64
        var p = Path()
        p.move(to: CGPoint(x: rect.minX + 21 * s, y: rect.minY + 33 * s))
        p.addLine(to: CGPoint(x: rect.minX + 29 * s, y: rect.minY + 41 * s))
        p.addLine(to: CGPoint(x: rect.minX + 44 * s, y: rect.minY + 24 * s))
        return p
    }
}

/// The site's curves evaluated by hand, for motion drawn from elapsed time.
nonisolated enum PitBezier {
    static func easeEnter(_ x: Double) -> Double { value(x, LF.Motion.Curve.easeEnter) }
    static func spring(_ x: Double) -> Double { value(x, LF.Motion.Curve.spring) }

    /// y for a given x on a CSS cubic-bezier, by Newton's method then bisection.
    static func value(_ x: Double, _ c: PitTokens.Bezier) -> Double {
        if x <= 0 { return 0 }
        if x >= 1 { return 1 }
        func sample(_ t: Double, _ a: Double, _ b: Double) -> Double {
            let u = 1 - t
            return 3 * u * u * t * a + 3 * u * t * t * b + t * t * t
        }
        func slope(_ t: Double, _ a: Double, _ b: Double) -> Double {
            let u = 1 - t
            return 3 * u * u * a + 6 * u * t * (b - a) + 3 * t * t * (1 - b)
        }
        var t = x
        for _ in 0..<8 {
            let err = sample(t, c.x1, c.x2) - x
            let d = slope(t, c.x1, c.x2)
            if abs(err) < 1e-6 { return sample(t, c.y1, c.y2) }
            if abs(d) < 1e-6 { break }
            t -= err / d
        }
        var lo = 0.0, hi = 1.0
        t = x
        for _ in 0..<30 {
            let v = sample(t, c.x1, c.x2)
            if abs(v - x) < 1e-6 { break }
            if v < x { lo = t } else { hi = t }
            t = (lo + hi) / 2
        }
        return sample(t, c.y1, c.y2)
    }
}
