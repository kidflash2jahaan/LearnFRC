import SwiftUI

// MARK: - Buttons

/// The site's buttons (`.btn`), spec 4.1.
///
/// - `.go`: the one green action on a screen (go fill, ink text). A screen may have none.
/// - `.ink`: the usual filled button (ink fill, `onInk` text).
/// - `.line`: secondary (surface, 1pt line border). `.inkGhost` is the old name.
/// - `.ghost`: quiet (no fill until hovered).
/// - `.danger`: destructive (surface, `stop` text). `.inkDestructive` is the old name.
/// - `.night`: the line button inside a `NightBand`.
///
/// Sizes: small 44, regular 52, large 56 tall; `icon` is a 44 square. Labels are Funnel Sans
/// 500 in sentence case, a verb and an object, centred, and wrap (the button grows) at large
/// text sizes. Press: down 1pt and 0.985 for 90ms. Hover: up 1pt.
struct PitButtonStyle: ButtonStyle {
    enum Variant: Sendable, Hashable { case go, ink, line, ghost, danger, night }
    enum Size: Sendable, Hashable { case small, regular, large, icon }

    var variant: Variant
    var size: Size
    var fullWidth: Bool

    init(_ variant: Variant = .ink, size: Size = .regular, fullWidth: Bool = false) {
        self.variant = variant
        self.size = size
        self.fullWidth = fullWidth
    }

    func makeBody(configuration: Configuration) -> some View {
        PitButton(configuration: configuration, variant: variant, size: size, fullWidth: fullWidth)
    }
}

extension ButtonStyle where Self == PitButtonStyle {
    /// The one green action on a screen.
    static var go: PitButtonStyle { PitButtonStyle(.go) }
    static var goSmall: PitButtonStyle { PitButtonStyle(.go, size: .small) }
    static var goLarge: PitButtonStyle { PitButtonStyle(.go, size: .large) }
    static var goFull: PitButtonStyle { PitButtonStyle(.go, fullWidth: true) }
    static var goLargeFull: PitButtonStyle { PitButtonStyle(.go, size: .large, fullWidth: true) }
    /// The usual filled button.
    static var ink: PitButtonStyle { PitButtonStyle(.ink) }
    static var inkSmall: PitButtonStyle { PitButtonStyle(.ink, size: .small) }
    static var inkLarge: PitButtonStyle { PitButtonStyle(.ink, size: .large) }
    static var inkFull: PitButtonStyle { PitButtonStyle(.ink, fullWidth: true) }
    /// Secondary: surface with a 1pt line border.
    static var line: PitButtonStyle { PitButtonStyle(.line) }
    static var lineSmall: PitButtonStyle { PitButtonStyle(.line, size: .small) }
    static var lineFull: PitButtonStyle { PitButtonStyle(.line, fullWidth: true) }
    /// Quiet: no fill until hovered.
    static var ghost: PitButtonStyle { PitButtonStyle(.ghost) }
    static var ghostSmall: PitButtonStyle { PitButtonStyle(.ghost, size: .small) }
    /// Destructive: `stop` text, a `stopSoft` hover.
    static var danger: PitButtonStyle { PitButtonStyle(.danger) }
    static var dangerSmall: PitButtonStyle { PitButtonStyle(.danger, size: .small) }
    /// The line button inside a `NightBand`.
    static var night: PitButtonStyle { PitButtonStyle(.night) }
    /// A 44pt square icon button, quiet.
    static var iconGhost: PitButtonStyle { PitButtonStyle(.ghost, size: .icon) }
    /// A 44pt square icon button with a line border.
    static var iconLine: PitButtonStyle { PitButtonStyle(.line, size: .icon) }
    /// 1.0's name for the secondary button: now the line button.
    static var inkGhost: PitButtonStyle { PitButtonStyle(.line) }
    /// 1.0's name for the small secondary button: now the small line button.
    static var inkGhostSmall: PitButtonStyle { PitButtonStyle(.line, size: .small) }
    /// 1.0's name for the destructive button: now the danger button.
    static var inkDestructive: PitButtonStyle { PitButtonStyle(.danger) }
}

/// The icon-only button (`.iconGhost`, `.iconLine`): a 44pt square.
struct PitIconButtonStyle: ButtonStyle {
    var variant: PitButtonStyle.Variant = .ghost

    func makeBody(configuration: Configuration) -> some View {
        PitButton(configuration: configuration, variant: variant, size: .icon, fullWidth: false)
    }
}

private struct PitButton: View {
    let configuration: ButtonStyleConfiguration
    let variant: PitButtonStyle.Variant
    let size: PitButtonStyle.Size
    let fullWidth: Bool

    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.isFocused) private var isFocused
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.pitOnNight) private var onNight
    @State private var isHovering = false

    @ScaledMetric(relativeTo: .callout) private var verticalPadding: CGFloat = 10

    private var isPressed: Bool { configuration.isPressed && isEnabled }
    private var hovered: Bool { isHovering && isEnabled }

    /// Inside a night band the line button is the night button and the ink button turns light.
    private var resolvedVariant: PitButtonStyle.Variant {
        guard onNight else { return variant }
        return variant == .line ? .night : variant
    }

    private var role: LF.TextRole {
        switch size {
        case .small: .buttonSmall
        case .regular, .icon: .button
        case .large: .buttonLarge
        }
    }

    private var minHeight: CGFloat {
        switch size {
        case .small, .icon: 44
        case .regular: 52
        case .large: 56
        }
    }

    private var horizontalPadding: CGFloat {
        switch size {
        case .small: 16
        case .regular: 22
        case .large: 26
        case .icon: 0
        }
    }

    private var radius: CGFloat {
        size == .small || size == .icon ? LF.Radius.smallControl : LF.Radius.m
    }

    private var fill: Color {
        guard isEnabled else { return onNight ? LF.Palette.night2 : LF.Palette.sunk }
        switch resolvedVariant {
        case .go: return hovered ? LF.Palette.goStep : LF.Palette.go
        case .ink: return onNight ? LF.Palette.nightText : (hovered ? LF.Palette.inkHover : LF.Palette.ink)
        case .line: return hovered ? LF.Palette.lineHover : LF.Palette.surface
        case .ghost: return hovered || isPressed ? LF.Palette.roles(onNight: onNight).sunk : .clear
        case .danger: return hovered ? LF.Palette.stopSoft : LF.Palette.surface
        case .night: return hovered ? LF.Palette.nightText.opacity(0.08) : .clear
        }
    }

    private var foreground: Color {
        guard isEnabled else { return onNight ? LF.Palette.nightMuted : LF.Palette.muted }
        switch resolvedVariant {
        case .go: return LF.Palette.onGo
        case .ink: return onNight ? LF.Palette.onGo : LF.Palette.onInk
        case .line: return LF.Palette.ink
        case .ghost: return LF.Palette.roles(onNight: onNight).ink
        case .danger: return LF.Palette.stop
        case .night: return LF.Palette.nightText
        }
    }

    private var border: Color {
        guard isEnabled else { return onNight ? .clear : LF.Palette.line }
        switch resolvedVariant {
        case .go, .ink, .ghost: return .clear
        case .line: return hovered ? LF.Palette.lineStrong : LF.Palette.line
        case .danger: return hovered ? LF.Palette.stop : LF.Palette.line
        case .night: return hovered ? LF.Palette.nightText : LF.Palette.nightText.opacity(0.42)
        }
    }

    private var travel: CGFloat {
        guard isEnabled, !reduceMotion else { return 0 }
        if isPressed { return 1 }
        if hovered { return -1 }
        return 0
    }

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: radius, style: .continuous)
        configuration.label
            .labelStyle(PitButtonLabelStyle(iconSize: size == .small ? 16 : 18))
            .lfText(role, color: foreground)
            .multilineTextAlignment(.center)
            .environment(\.pitHovered, hovered)
            .padding(.vertical, size == .icon ? 0 : verticalPadding)
            .padding(.horizontal, horizontalPadding)
            .frame(minWidth: size == .icon ? 44 : nil, maxWidth: fullWidth ? .infinity : nil, minHeight: minHeight)
            .background { shape.fill(fill) }
            .overlay { shape.strokeBorder(border, lineWidth: 1) }
            .overlay {
                if isFocused && isEnabled {
                    RoundedRectangle(cornerRadius: radius + 3, style: .continuous)
                        .strokeBorder(onNight ? LF.Palette.go : LF.Palette.goInk, lineWidth: 2)
                        .padding(-5)
                }
            }
            .contentShape(shape)
            .scaleEffect(isPressed && !reduceMotion ? 0.985 : 1)
            .offset(y: travel)
            .onHover { isHovering = $0 }
            #if os(iOS)
            .hoverEffectDisabled()   // the drawn hover replaces the system pointer highlight
            #endif
            .focusEffectDisabled()
            .animation(reduceMotion ? nil : LF.Motion.press, value: isPressed)
            .animation(reduceMotion ? nil : (hovered ? LF.Motion.hoverIn : LF.Motion.hoverOut), value: hovered)
    }
}

/// Icon and title 10 apart, the icon at the button's icon size.
private struct PitButtonLabelStyle: LabelStyle {
    var iconSize: CGFloat

    func makeBody(configuration: Configuration) -> some View {
        HStack(spacing: 10) {
            configuration.icon
                .font(.system(size: iconSize, weight: .medium))
                .accessibilityHidden(true)
            configuration.title
        }
    }
}

// MARK: - Rows

/// A whole row as the button (`.rows a`): lessons, articles, search results, settings rows.
/// Min height 56, content leading. Under a pointer the row fills with `sunk` at 40% (70% while
/// held) and a `PitArrow` inside nudges; it doesn't slide. The style draws no borders: put
/// rows in `PitRows { }`, or draw a `Rule()` above the first and below each.
struct PitRowButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        PitRow(configuration: configuration)
    }
}

extension ButtonStyle where Self == PitRowButtonStyle {
    /// A full-width tappable row.
    static var row: PitRowButtonStyle { PitRowButtonStyle() }
    /// 1.0's name for `.row`.
    static var inkRow: PitRowButtonStyle { PitRowButtonStyle() }
}

private struct PitRow: View {
    let configuration: ButtonStyleConfiguration
    @Environment(\.isFocused) private var isFocused
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var isHovering = false

    private var wash: Double {
        if configuration.isPressed { return 0.7 }
        return isHovering ? 0.4 : 0
    }

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: LF.Radius.s, style: .continuous)
        configuration.label
            .foregroundStyle(LF.Palette.ink)
            .environment(\.pitHovered, isHovering)
            .padding(.vertical, 10)
            .frame(maxWidth: .infinity, minHeight: LF.Metrics.rowMinHeight, alignment: .leading)
            .background { shape.fill(LF.Palette.sunk.opacity(wash)) }
            .overlay {
                if isFocused {
                    shape.inset(by: 2).strokeBorder(LF.Palette.goInk, lineWidth: 2)
                }
            }
            .contentShape(Rectangle())
            .onHover { isHovering = $0 }
            #if os(iOS)
            .hoverEffectDisabled()
            #endif
            .focusEffectDisabled()
            .animation(reduceMotion ? nil : (isHovering ? LF.Motion.hoverIn : LF.Motion.hoverOut), value: isHovering)
            .animation(reduceMotion ? nil : LF.Motion.press, value: configuration.isPressed)
    }
}

/// A list of rows with a 1pt rule above the first and below every row (the site's `.rows`).
///
///     PitRows {
///         ForEach(lessons) { lesson in Button { ... } label: { ... }.buttonStyle(.row) }
///     }
struct PitRows<Content: View>: View {
    @ViewBuilder var content: Content

    init(@ViewBuilder content: () -> Content) {
        self.content = content()
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Rule()
            ForEach(subviews: content) { subview in
                subview
                Rule()
            }
        }
    }
}

// MARK: - Text actions

/// A text action (`.link-arrow`): 44pt tall, Funnel Sans 500, a trailing arrow that nudges 3pt
/// under a pointer, an underline on pointer hover only, 0.7 opacity while pressed.
///
/// `.textLink` (ink), `.textLinkGo` (goInk), `.textLinkMuted` (muted, ink on hover).
struct PitTextLinkStyle: ButtonStyle {
    enum Tone: Sendable, Hashable { case ink, go, muted }

    var tone: Tone = .ink
    var small: Bool = false
    var arrow: PitArrow.Kind? = .forward

    func makeBody(configuration: Configuration) -> some View {
        PitTextLink(configuration: configuration, tone: tone, small: small, arrow: arrow)
    }
}

extension ButtonStyle where Self == PitTextLinkStyle {
    static var textLink: PitTextLinkStyle { PitTextLinkStyle() }
    static var textLinkGo: PitTextLinkStyle { PitTextLinkStyle(tone: .go) }
    static var textLinkMuted: PitTextLinkStyle { PitTextLinkStyle(tone: .muted) }
}

private struct PitTextLink: View {
    let configuration: ButtonStyleConfiguration
    let tone: PitTextLinkStyle.Tone
    let small: Bool
    let arrow: PitArrow.Kind?

    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.isFocused) private var isFocused
    @Environment(\.pitOnNight) private var onNight
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var isHovering = false

    private var color: Color {
        let roles = LF.Palette.roles(onNight: onNight)
        guard isEnabled else { return roles.muted }
        switch tone {
        case .ink: return roles.ink
        case .go: return roles.goInk
        case .muted: return isHovering ? roles.ink : roles.muted
        }
    }

    var body: some View {
        HStack(spacing: 6) {
            configuration.label
                .underline(isHovering, color: color)
            if let arrow {
                PitArrow(arrow, size: 16)
            }
        }
        .font(LF.Fonts.body(small ? 15 : 16, weight: .medium, relativeTo: small ? .subheadline : .callout))
        .foregroundStyle(color)
        .environment(\.pitHovered, isHovering)
        .opacity(configuration.isPressed ? 0.7 : 1)
        .frame(minHeight: LF.Metrics.tap)
        .overlay {
            if isFocused {
                RoundedRectangle(cornerRadius: LF.Radius.micro, style: .continuous)
                    .strokeBorder(onNight ? LF.Palette.go : LF.Palette.goInk, lineWidth: 2)
                    .padding(.horizontal, -4)
                    .padding(.vertical, 6)
            }
        }
        .contentShape(Rectangle())
        .onHover { isHovering = $0 }
        #if os(iOS)
        .hoverEffectDisabled()
        #endif
        .focusEffectDisabled()
        .animation(reduceMotion ? nil : LF.Motion.press, value: configuration.isPressed)
    }
}
