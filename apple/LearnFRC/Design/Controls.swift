import SwiftUI

// MARK: - Chip

/// A small pill for metadata and states (`.chip`), spec 4.7.
///
///     PitChip("Team 254")                 // plain: sunk fill
///     PitChip("Done", tone: .go)          // goSoft with a lit LED
///     PitChip("You", tone: .ink)          // the one emphatic tag
///
/// A chip is a label, never a control; for a tappable filter use `.toggleStyle(.filterChip)`.
struct PitChip: View {
    enum Tone: Sendable, Hashable { case plain, line, go, stop, ink }

    let text: String
    var tone: Tone
    var systemImage: String?
    var led: Bool?

    @Environment(\.colorScheme) private var colorScheme
    @ScaledMetric(relativeTo: .footnote) private var height: CGFloat = 28

    init(_ text: String, tone: Tone = .plain, systemImage: String? = nil, led: Bool? = nil) {
        self.text = text
        self.tone = tone
        self.systemImage = systemImage
        self.led = led
    }

    private var fill: Color {
        switch tone {
        case .plain: LF.Palette.sunk
        case .line: LF.Palette.surface
        case .go: LF.Palette.goSoft
        case .stop: LF.Palette.stopSoft
        case .ink: LF.Palette.ink
        }
    }

    private var foreground: Color {
        switch tone {
        case .plain, .line, .go: LF.Palette.ink
        case .stop: colorScheme == .dark ? LF.Palette.stop : LF.Palette.stopRing
        case .ink: LF.Palette.onInk
        }
    }

    /// The LED shown first: lit on a go chip unless told otherwise.
    private var ledState: Bool? {
        if let led { return led }
        return tone == .go ? true : nil
    }

    var body: some View {
        HStack(spacing: 6) {
            if let lit = ledState {
                LED(lit, size: .small, tone: tone == .stop ? .stop : .go)
            }
            if let systemImage {
                Image(systemName: systemImage)
                    .imageScale(.small)
                    .accessibilityHidden(true)
            }
            Text(text)
                .lineLimit(1)
        }
        .lfText(.chip, color: foreground)
        .dynamicTypeSize(...DynamicTypeSize.accessibility3)
        .padding(.horizontal, 10)
        .frame(minHeight: height)
        .background(fill, in: Capsule())
        .overlay {
            if tone == .line {
                Capsule().strokeBorder(LF.Palette.line, lineWidth: 1)
            }
        }
        .accessibilityElement(children: .combine)
    }
}

// MARK: - Filter chip

/// `Toggle` as a filter chip: 44pt tall, surface with a 1pt line border and a small LED that
/// lights when on, with a 1.5pt ink border and the `.isSelected` trait. Reads to VoiceOver as a
/// toggle.
struct PitFilterChipStyle: ToggleStyle {
    func makeBody(configuration: Configuration) -> some View {
        Button {
            configuration.isOn.toggle()
        } label: {
            configuration.label
        }
        .buttonStyle(PitFilterChipButtonStyle(isOn: configuration.isOn))
        .accessibilityRepresentation {
            Toggle(isOn: configuration.$isOn) { configuration.label }
        }
        .sensoryFeedback(.selection, trigger: configuration.isOn)
    }
}

extension ToggleStyle where Self == PitFilterChipStyle {
    /// A filter chip whose LED lights when on.
    static var filterChip: PitFilterChipStyle { PitFilterChipStyle() }
}

/// A `Button` drawn as a filter chip (jump chips, category chips). `isOn` draws the selected
/// state and adds `.isSelected`. `light: false` drops the LED, for chips that never switch on
/// (a suggested search, a jump to a section), where an unlit light reads as a radio button.
struct PitFilterChipButtonStyle: ButtonStyle {
    var isOn: Bool
    var light = true

    func makeBody(configuration: Configuration) -> some View {
        PitFilterChip(configuration: configuration, isOn: isOn, light: light)
    }
}

extension ButtonStyle where Self == PitFilterChipButtonStyle {
    /// A button drawn as a filter chip, selected when `isOn`.
    static func filterChip(isOn: Bool) -> PitFilterChipButtonStyle { PitFilterChipButtonStyle(isOn: isOn) }

    /// A chip that only acts (a suggestion, a jump): no LED, never selected.
    static var actionChip: PitFilterChipButtonStyle { PitFilterChipButtonStyle(isOn: false, light: false) }
}

private struct PitFilterChip: View {
    let configuration: ButtonStyleConfiguration
    let isOn: Bool
    var light = true

    @Environment(\.isFocused) private var isFocused
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var isHovering = false

    var body: some View {
        let shape = Capsule()
        HStack(spacing: 8) {
            if light {
                LED(isOn, size: .small)
            }
            configuration.label
        }
        .lfText(.chipButton, color: LF.Palette.ink)
        .padding(.horizontal, 16)
        .padding(.vertical, 6)
        .frame(minHeight: LF.Metrics.tap)
        .background(LF.Palette.surface, in: shape)
        .overlay {
            shape.strokeBorder(isOn ? LF.Palette.ink : (isHovering ? LF.Palette.lineStrong : LF.Palette.line),
                               lineWidth: isOn ? 1.5 : 1)
        }
        .overlay {
            if isFocused {
                Capsule().strokeBorder(LF.Palette.goInk, lineWidth: 2).padding(-4)
            }
        }
        .contentShape(shape)
        .scaleEffect(configuration.isPressed && !reduceMotion ? 0.985 : 1)
        .offset(y: reduceMotion ? 0 : (configuration.isPressed ? 1 : (isHovering ? -1 : 0)))
        .onHover { isHovering = $0 }
        #if os(iOS)
        .hoverEffectDisabled()
        #endif
        .focusEffectDisabled()
        .accessibilityAddTraits(isOn ? .isSelected : [])
        .animation(reduceMotion ? nil : LF.Motion.press, value: configuration.isPressed)
        .animation(reduceMotion ? nil : LF.Motion.hoverIn, value: isHovering)
    }
}

// MARK: - Segmented control

/// The site's segmented control (`.seg`), spec 4.8: a `sunk` track with equal segments and a
/// surface pill (1pt `edge` border in every appearance) that slides to the selection.
///
/// `.tabs` mode says "Tab n of count" for each segment; `.radio` reads as a choice. Arrow keys
/// move the selection when the control has keyboard focus. If the labels don't fit on one
/// line, it falls back to a column of filter chips.
struct PitSegmented<Value: Hashable>: View {
    enum Mode: Sendable, Hashable { case tabs, radio }

    @Binding var selection: Value
    let options: [(value: Value, title: String)]
    var mode: Mode
    var label: String

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.pitOnNight) private var onNight
    @FocusState private var isFocused: Bool
    @Namespace private var pill

    init(selection: Binding<Value>, options: [(value: Value, title: String)], mode: Mode = .tabs, label: String = "") {
        self._selection = selection
        self.options = options
        self.mode = mode
        self.label = label
    }

    var body: some View {
        ViewThatFits(in: .horizontal) {
            track
            chips
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(label)
        .sensoryFeedback(.selection, trigger: selection)
    }

    private var selectedIndex: Int? {
        options.firstIndex { $0.value == selection }
    }

    private func move(_ step: Int) -> KeyPress.Result {
        guard !options.isEmpty else { return .ignored }
        let index = selectedIndex ?? 0
        let next = min(max(index + step, 0), options.count - 1)
        select(options[next].value)
        return .handled
    }

    private func select(_ value: Value) {
        guard value != selection else { return }
        if reduceMotion {
            selection = value
        } else {
            withAnimation(LF.Motion.indicator) { selection = value }
        }
    }

    private var track: some View {
        HStack(spacing: 0) {
            ForEach(Array(options.enumerated()), id: \.offset) { index, option in
                let isSelected = option.value == selection
                Button {
                    select(option.value)
                } label: {
                    Text(option.title)
                        .lfText(.chipButton, color: isSelected ? roles.ink : roles.muted)
                        .lineLimit(1)
                        .fixedSize()
                        .padding(.horizontal, 12)
                        .frame(maxWidth: .infinity, minHeight: LF.Metrics.tap)
                        .background {
                            if isSelected {
                                selectedPill
                                    .matchedGeometryEffect(id: "pill", in: pill)
                            }
                        }
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(isSelected ? .isSelected : [])
                .accessibilityHint(mode == .tabs ? "Tab \(index + 1) of \(options.count)" : "")
            }
        }
        .dynamicTypeSize(...DynamicTypeSize.accessibility2)
        .padding(4)
        .background(roles.sunk, in: RoundedRectangle(cornerRadius: LF.Radius.smallControl, style: .continuous))
        .overlay {
            if isFocused {
                RoundedRectangle(cornerRadius: LF.Radius.smallControl + 2, style: .continuous)
                    .strokeBorder(roles.goInk, lineWidth: 2)
                    .padding(-4)
            }
        }
        .focusable()
        .focused($isFocused)
        .focusEffectDisabled()
        .onKeyPress(.leftArrow) { move(-1) }
        .onKeyPress(.rightArrow) { move(1) }
        .onKeyPress(.home) { move(-options.count) }
        .onKeyPress(.end) { move(options.count) }
    }

    private var roles: LF.Palette.Roles { LF.Palette.roles(onNight: onNight) }

    private var selectedPill: some View {
        let shape = RoundedRectangle(cornerRadius: LF.Radius.segment, style: .continuous)
        return shape
            .fill(onNight ? LF.Palette.nightLine : LF.Palette.surface)
            .overlay { shape.strokeBorder(onNight ? LF.Palette.nightText.opacity(0.42) : LF.Palette.edge, lineWidth: 1) }
            .shadow(color: onNight ? .clear : LF.Elevation.segPill.color, radius: LF.Elevation.segPill.radius, y: LF.Elevation.segPill.y)
    }

    /// The fallback when the labels don't fit: one filter chip per option.
    private var chips: some View {
        VStack(alignment: .leading, spacing: 8) {
            ForEach(Array(options.enumerated()), id: \.offset) { index, option in
                Button(option.title) { select(option.value) }
                    .buttonStyle(.filterChip(isOn: option.value == selection))
                    .accessibilityHint(mode == .tabs ? "Tab \(index + 1) of \(options.count)" : "")
            }
        }
    }
}

// MARK: - Page tabs

/// Page-level tabs (`.tabs`), spec 4.8: words over a bottom rule, the current one ink with a
/// 2pt `go` bar on the rule. Rarely needed in the app; a filter is `PitSegmented`.
struct PitTabs<Value: Hashable>: View {
    @Binding var selection: Value
    let tabs: [(value: Value, title: String)]

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Namespace private var bar

    init(selection: Binding<Value>, tabs: [(value: Value, title: String)]) {
        self._selection = selection
        self.tabs = tabs
    }

    var body: some View {
        ScrollView(.horizontal) {
            HStack(spacing: 24) {
                ForEach(Array(tabs.enumerated()), id: \.offset) { index, tab in
                    let isCurrent = tab.value == selection
                    Button {
                        if reduceMotion { selection = tab.value } else {
                            withAnimation(LF.Motion.indicator) { selection = tab.value }
                        }
                    } label: {
                        Text(tab.title)
                            .font(LF.Fonts.body(15, weight: .medium, relativeTo: .subheadline))
                            .foregroundStyle(isCurrent ? LF.Palette.ink : LF.Palette.muted)
                            .fixedSize()
                            .frame(minHeight: 48)
                            .overlay(alignment: .bottom) {
                                if isCurrent {
                                    RoundedRectangle(cornerRadius: LF.Radius.bar, style: .continuous)
                                        .fill(LF.Palette.go)
                                        .frame(height: 2)
                                        .matchedGeometryEffect(id: "bar", in: bar)
                                }
                            }
                            .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityAddTraits(isCurrent ? .isSelected : [])
                    .accessibilityHint("Tab \(index + 1) of \(tabs.count)")
                }
            }
            .dynamicTypeSize(...DynamicTypeSize.accessibility2)
        }
        .scrollIndicators(.hidden)
        .overlay(alignment: .bottom) { Rule() }
        .sensoryFeedback(.selection, trigger: selection)
    }
}

// MARK: - Checkbox, radio, switch

/// `Toggle` as the site's checkbox: a 22pt box (radius 7, 1pt `edge`), `go` with an `onGo`
/// tick when on. The whole row is the target (44pt). Reads as a toggle.
struct PitCheckboxStyle: ToggleStyle {
    func makeBody(configuration: Configuration) -> some View {
        PitCheckRow(configuration: configuration, round: false)
    }
}

/// `Toggle` as a radio button: a 22pt circle, `go` with an 8pt `onGo` dot when chosen. Tapping
/// chooses it (it doesn't un-choose); bind each option to "this one is the selection".
struct PitRadioStyle: ToggleStyle {
    func makeBody(configuration: Configuration) -> some View {
        PitCheckRow(configuration: configuration, round: true)
    }
}

extension ToggleStyle where Self == PitCheckboxStyle {
    static var pitCheckbox: PitCheckboxStyle { PitCheckboxStyle() }
}

extension ToggleStyle where Self == PitRadioStyle {
    static var pitRadio: PitRadioStyle { PitRadioStyle() }
}

private struct PitCheckRow: View {
    let configuration: ToggleStyleConfiguration
    let round: Bool

    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @ScaledMetric(relativeTo: .body) private var box: CGFloat = 22

    var body: some View {
        Button {
            if round { configuration.isOn = true } else { configuration.isOn.toggle() }
        } label: {
            HStack(alignment: .firstTextBaseline, spacing: 12) {
                mark
                    .alignmentGuide(.firstTextBaseline) { d in d[VerticalAlignment.center] + 5 }
                configuration.label
                    .font(LF.Fonts.body(15, relativeTo: .subheadline))
                    .lineHeight(.multiple(factor: 1.4))
                    .foregroundStyle(isEnabled ? LF.Palette.ink : LF.Palette.muted)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
            .frame(minHeight: LF.Metrics.tap)
            .contentShape(Rectangle())
        }
        .buttonStyle(PitCheckPressStyle())
        .accessibilityRepresentation {
            Toggle(isOn: configuration.$isOn) { configuration.label }
        }
        .accessibilityAddTraits(round && configuration.isOn ? .isSelected : [])
        .sensoryFeedback(.selection, trigger: configuration.isOn)
    }

    @ViewBuilder private var mark: some View {
        let on = configuration.isOn
        ZStack {
            if round {
                Circle().fill(on ? LF.Palette.go : LF.Palette.surface)
                Circle().strokeBorder(on ? LF.Palette.goInk : LF.Palette.edge, lineWidth: 1)
                Circle().fill(LF.Palette.onGo)
                    .frame(width: 8, height: 8)
                    .scaleEffect(on ? 1 : 0)
            } else {
                RoundedRectangle(cornerRadius: LF.Radius.check, style: .continuous)
                    .fill(on ? LF.Palette.go : LF.Palette.surface)
                RoundedRectangle(cornerRadius: LF.Radius.check, style: .continuous)
                    .strokeBorder(on ? LF.Palette.goInk : LF.Palette.edge, lineWidth: 1)
                Image(systemName: "checkmark")
                    .font(.system(size: 12, weight: .bold))
                    .foregroundStyle(LF.Palette.onGo)
                    .scaleEffect(on ? 1 : 0)
            }
        }
        .frame(width: box, height: box)
        .opacity(isEnabled ? 1 : 0.5)
        .animation(reduceMotion ? nil : LF.Motion.led, value: on)
        .accessibilityHidden(true)
    }
}

private struct PitCheckPressStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        PitCheckPress(configuration: configuration)
    }
}

private struct PitCheckPress: View {
    let configuration: ButtonStyleConfiguration
    @Environment(\.isFocused) private var isFocused
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        configuration.label
            .scaleEffect(configuration.isPressed && !reduceMotion ? 0.98 : 1)
            .overlay {
                if isFocused {
                    RoundedRectangle(cornerRadius: LF.Radius.s, style: .continuous)
                        .strokeBorder(LF.Palette.goInk, lineWidth: 2)
                        .padding(-4)
                }
            }
            .focusEffectDisabled()
            .animation(reduceMotion ? nil : LF.Motion.press, value: configuration.isPressed)
    }
}

/// `Toggle` as the site's switch: a 52 x 32 track (`sunk` with a 1pt `edge` ring, `go` with a
/// `goInk` ring when on) and a 26pt knob that slides 20pt, with "On" or "Off" beside it so the
/// state never rests on colour.
struct PitSwitchStyle: ToggleStyle {
    func makeBody(configuration: Configuration) -> some View {
        PitSwitch(configuration: configuration)
    }
}

extension ToggleStyle where Self == PitSwitchStyle {
    static var pitSwitch: PitSwitchStyle { PitSwitchStyle() }
}

private struct PitSwitch: View {
    let configuration: ToggleStyleConfiguration
    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        let on = configuration.isOn
        Button {
            configuration.isOn.toggle()
        } label: {
            HStack(spacing: 12) {
                configuration.label
                    .font(LF.Fonts.body(15, relativeTo: .subheadline))
                    .foregroundStyle(isEnabled ? LF.Palette.ink : LF.Palette.muted)
                    .frame(maxWidth: .infinity, alignment: .leading)
                Text(on ? "On" : "Off").lfText(.label)
                ZStack(alignment: on ? .trailing : .leading) {
                    Capsule().fill(on ? LF.Palette.go : LF.Palette.sunk)
                    Capsule().strokeBorder(on ? LF.Palette.goInk : LF.Palette.edge, lineWidth: 1)
                    Circle()
                        .fill(LF.Palette.surface)
                        .overlay { Circle().strokeBorder(LF.Palette.line, lineWidth: 1) }
                        .shadow(color: LF.Elevation.knob.color, radius: LF.Elevation.knob.radius, y: LF.Elevation.knob.y)
                        .frame(width: 26, height: 26)
                        .padding(3)
                }
                .frame(width: 52, height: 32)
                .opacity(isEnabled ? 1 : 0.5)
                .animation(reduceMotion ? nil : LF.Motion.led, value: on)
                .accessibilityHidden(true)
            }
            .frame(minHeight: LF.Metrics.tap)
            .contentShape(Rectangle())
        }
        .buttonStyle(PitCheckPressStyle())
        .accessibilityRepresentation {
            Toggle(isOn: configuration.$isOn) { configuration.label }
        }
        .sensoryFeedback(.selection, trigger: on)
    }
}

// MARK: - Stepper

/// The site's stepper (`.stepper`), spec 4.11: a `44 | value | 44` box with a 1pt `edge`
/// border, the value as a Display figure, the label above. Adjustable with VoiceOver swipes.
struct PitStepper: View {
    @Binding var value: Double
    var range: ClosedRange<Double>
    var step: Double
    var label: String
    var format: (Double) -> String

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    init(value: Binding<Double>, range: ClosedRange<Double>, step: Double = 1, label: String,
         format: @escaping (Double) -> String = { $0.formatted() }) {
        self._value = value
        self.range = range
        self.step = step
        self.label = label
        self.format = format
    }

    init(value: Binding<Int>, range: ClosedRange<Int>, step: Int = 1, label: String,
         format: @escaping (Int) -> String = { $0.formatted() }) {
        self._value = Binding(get: { Double(value.wrappedValue) }, set: { value.wrappedValue = Int($0.rounded()) })
        self.range = Double(range.lowerBound)...Double(range.upperBound)
        self.step = Double(step)
        self.label = label
        self.format = { format(Int($0.rounded())) }
    }

    private func change(by delta: Double) {
        value = min(max(value + delta, range.lowerBound), range.upperBound)
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(label).lfText(.label)
            HStack(spacing: 0) {
                stepButton("minus", label: "Decrease", enabled: value > range.lowerBound) { change(by: -step) }
                Text(format(value))
                    .lfText(.figure)
                    .frame(maxWidth: .infinity)
                    .contentTransition(.numericText())
                stepButton("plus", label: "Increase", enabled: value < range.upperBound) { change(by: step) }
            }
            .frame(minHeight: LF.Metrics.tap)
            .background(LF.Palette.surface, in: RoundedRectangle(cornerRadius: LF.Radius.m, style: .continuous))
            .overlay {
                RoundedRectangle(cornerRadius: LF.Radius.m, style: .continuous)
                    .strokeBorder(LF.Palette.edge, lineWidth: 1)
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(label)
        .accessibilityValue(format(value))
        .accessibilityAdjustableAction { direction in
            switch direction {
            case .increment: change(by: step)
            case .decrement: change(by: -step)
            @unknown default: break
            }
        }
    }

    private func stepButton(_ symbol: String, label: String, enabled: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: symbol)
                .font(.system(size: 18, weight: .medium))
                .foregroundStyle(enabled ? LF.Palette.ink : LF.Palette.lineStrong)
                .frame(width: 44, height: 44)
                .contentShape(Rectangle())
        }
        .buttonStyle(PitStepPressStyle())
        .disabled(!enabled)
        .accessibilityLabel(label)
    }
}

private struct PitStepPressStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        PitStepPress(configuration: configuration)
    }
}

private struct PitStepPress: View {
    let configuration: ButtonStyleConfiguration
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var isHovering = false

    var body: some View {
        configuration.label
            .background {
                RoundedRectangle(cornerRadius: LF.Radius.smallControl, style: .continuous)
                    .fill(isHovering ? LF.Palette.sunk : .clear)
            }
            .scaleEffect(configuration.isPressed && !reduceMotion ? 0.88 : 1)
            .onHover { isHovering = $0 }
            #if os(iOS)
            .hoverEffectDisabled()
            #endif
            .animation(reduceMotion ? nil : LF.Motion.led, value: configuration.isPressed)
    }
}

// MARK: - Disclosure

/// A disclosure header (spec 4.25): a 52pt row with the title, an optional count and a
/// chevron that turns over when open, over a bottom rule. Put the content under it and open it
/// with `LF.Motion.accordion`.
struct PitDisclosureRow: View {
    let title: String
    @Binding var isOpen: Bool
    var trailing: String?

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    init(title: String, isOpen: Binding<Bool>, trailing: String? = nil) {
        self.title = title
        self._isOpen = isOpen
        self.trailing = trailing
    }

    var body: some View {
        Button {
            withAnimation(reduceMotion ? LF.Motion.reduced : LF.Motion.accordion) { isOpen.toggle() }
        } label: {
            HStack(spacing: 12) {
                Text(title)
                    .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                    .foregroundStyle(LF.Palette.ink)
                    .frame(maxWidth: .infinity, alignment: .leading)
                if let trailing {
                    Text(trailing).lfText(.label)
                }
                Image(systemName: "chevron.down")
                    .font(.system(size: 15, weight: .medium))
                    .foregroundStyle(LF.Palette.muted)
                    .rotationEffect(.degrees(isOpen ? 180 : 0))
                    .frame(width: 44, height: 44)
                    .accessibilityHidden(true)
            }
            .frame(minHeight: 52)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .overlay(alignment: .bottom) { Rule() }
        .accessibilityValue(isOpen ? "Expanded" : "Collapsed")
        .accessibilityHint(isOpen ? "Hides the details" : "Shows the details")
    }
}

// MARK: - Menu field

/// A `Menu` drawn as an input box (spec 4.9): the current value, a `chevron.down` at the
/// trailing edge, the field's border and focus states.
struct PitMenuField<Content: View>: View {
    let value: String
    @ViewBuilder var content: Content

    init(_ value: String, @ViewBuilder content: () -> Content) {
        self.value = value
        self.content = content()
    }

    var body: some View {
        Menu {
            content
        } label: {
            HStack(spacing: 12) {
                Text(value)
                    .foregroundStyle(LF.Palette.ink)
                    .frame(maxWidth: .infinity, alignment: .leading)
                Image(systemName: "chevron.down")
                    .font(.system(size: 15, weight: .medium))
                    .foregroundStyle(LF.Palette.muted)
                    .accessibilityHidden(true)
            }
            .pitField()
            .contentShape(Rectangle())
        }
        .menuStyle(.button)
        .buttonStyle(.plain)
        .menuIndicator(.hidden)
    }
}

// MARK: - Appearance preview

/// The mini page drawn in the Settings appearance tiles (spec 4.27): ground, a surface card with
/// two sunk lines and a go meter. `.system` splits it diagonally between light and dark.
struct PitAppearancePreview: View {
    enum Kind: Sendable, Hashable { case system, light, dark }

    var kind: Kind

    init(_ kind: Kind) {
        self.kind = kind
    }

    var body: some View {
        Group {
            switch kind {
            case .light: mini.environment(\.colorScheme, .light)
            case .dark: mini.environment(\.colorScheme, .dark)
            case .system:
                ZStack {
                    mini.environment(\.colorScheme, .light)
                    mini.environment(\.colorScheme, .dark)
                        .mask(DiagonalHalf())
                }
            }
        }
        .aspectRatio(4 / 3, contentMode: .fit)
        .clipShape(RoundedRectangle(cornerRadius: LF.Radius.m - 4, style: .continuous))
        .accessibilityHidden(true)
    }

    private var mini: some View {
        ZStack {
            LF.Palette.ground
            VStack(alignment: .leading, spacing: 6) {
                Capsule().fill(LF.Palette.sunk).frame(height: 6)
                Capsule().fill(LF.Palette.sunk).frame(width: 40, height: 6)
                Capsule().fill(LF.Palette.sunk).frame(height: 6)
                    .overlay(alignment: .leading) {
                        GeometryReader { g in Capsule().fill(LF.Palette.go).frame(width: g.size.width * 0.6) }
                    }
                    .padding(.top, 4)
            }
            .padding(10)
            .background(LF.Palette.surface, in: RoundedRectangle(cornerRadius: 8, style: .continuous))
            .overlay { RoundedRectangle(cornerRadius: 8, style: .continuous).strokeBorder(LF.Palette.line, lineWidth: 1) }
            .padding(12)
        }
    }
}

private struct DiagonalHalf: Shape {
    func path(in rect: CGRect) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: rect.maxX, y: rect.minY))
        p.addLine(to: CGPoint(x: rect.maxX, y: rect.maxY))
        p.addLine(to: CGPoint(x: rect.minX, y: rect.maxY))
        p.closeSubpath()
        return p
    }
}
