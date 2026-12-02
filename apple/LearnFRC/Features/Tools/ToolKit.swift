import SwiftUI

// The pieces every calculator is built from, in Pit Lane: the header, the number field with
// its keypad and stepper box, filter chips, menus and checkboxes for the site's selects, the
// result frame, the fact rows, the working table and the folded sources and assumptions.
// Everything is prefixed `Tool` so it can't collide with another feature.

// MARK: - Copy

/// Display wording for lines the math files write for the old notebook (lowercase slugs).
/// The math files stay the site's ports, untouched; the screens set their words in sentence
/// case here.
enum ToolCopy {
    /// The line with its first letter capitalised: "using 63 of 100 lbf" reads "Using 63 of
    /// 100 lbf". Lines that start with a number or a symbol come back as they are.
    static func sentence(_ text: String) -> String {
        guard let first = text.first, first.isLowercase else { return text }
        return first.uppercased() + text.dropFirst()
    }

    /// A math file's verdict kicker ("verdict / passes the gauge rule") as a frame note:
    /// the slug in front dropped, the rest in sentence case ("Passes the gauge rule").
    static func note(fromKicker kicker: String) -> String {
        let prefix = "verdict / "
        let rest = kicker.hasPrefix(prefix) ? String(kicker.dropFirst(prefix.count)) : kicker
        return sentence(rest)
    }
}

// MARK: - The header

/// The top of every calculator: the way back to the tools when they aren't underneath, the
/// question as a plain h1 (never broken inside a word), the lede, the sourcing line and, where
/// it's a real tip, one more short sentence. From regular width a still can sit beside it.
struct ToolHeader: View {
    let title: String
    let lede: String
    let note: String
    var tip: String?
    var still: Still?
    var stillRatio: CGFloat = 16 / 10
    let layout: LearnLayout

    var body: some View {
        ToolHero(layout: layout, still: still, ratio: stillRatio) {
            VStack(alignment: .leading, spacing: 0) {
                ToolBackToTools()
                ToolTitle(text: title)
                    .frame(maxWidth: 640, alignment: .leading)
                    .padding(.top, 4)
                ToolLead(text: lede)
                Text(note)
                    .lfText(.small)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(maxWidth: 560, alignment: .leading)
                    .padding(.top, 20)
                if let tip {
                    Text(tip)
                        .lfText(.small)
                        .fixedSize(horizontal: false, vertical: true)
                        .padding(.top, 8)
                }
            }
        }
    }
}

/// The page's h1: plain text that never breaks inside a word, read once as a heading.
struct ToolTitle: View {
    let text: String

    var body: some View {
        LearnWholeWords(text: text) { string in
            Text(string)
                .lfText(.h1)
                .fixedSize(horizontal: false, vertical: true)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(text)
        .accessibilityAddTraits(.isHeader)
    }
}

/// The paragraph under an h1 (`lead`), its space above set by the column.
struct ToolLead: View {
    let text: String

    @Environment(\.pitMetrics) private var metrics

    var body: some View {
        Text(text)
            .lfText(.lead)
            .fixedSize(horizontal: false, vertical: true)
            .learnMeasure(52)
            .padding(.top, metrics.leadBelowH1)
    }
}

/// "Tools", a quiet text link back to the index, shown when the index isn't the screen
/// underneath (a tool opened from a lesson, a search or a link). Where it is, the system's
/// back button already goes there.
private struct ToolBackToTools: View {
    @Environment(AppModel.self) private var model
    @Environment(\.navigationTab) private var tab

    private var stack: [AppRoute] { model.paths[tab ?? model.selectedTab] ?? [] }

    private var toolsUnderneath: Bool {
        guard let index = stack.lastIndex(where: Self.isTool), index > 0 else { return false }
        return stack[index - 1] == .tools
    }

    private static func isTool(_ route: AppRoute) -> Bool {
        if case .tool = route { return true }
        return false
    }

    var body: some View {
        if !toolsUnderneath {
            Button {
                model.push(.tools, in: tab)
            } label: {
                HStack(spacing: 6) {
                    PitArrow(.back, size: 16)
                    Text("Tools")
                }
            }
            .buttonStyle(PitTextLinkStyle(tone: .muted, small: true, arrow: nil))
            .accessibilityLabel("Tools")
            .accessibilityHint("Opens all six calculators.")
        }
    }
}

/// A hero's words with a still beside them (the site's 7 and 5 columns) once the column is
/// 1024pt wide, the still under the words from regular width, and no still on a phone.
struct ToolHero<Words: View>: View {
    let layout: LearnLayout
    var still: Still?
    var ratio: CGFloat
    /// The caller laid this section across both of iPhone Duo's pages
    /// (`learnColumn(layout, spread: true)`), so the still can take the second page.
    var spreads: Bool
    @ViewBuilder var words: Words

    init(layout: LearnLayout, still: Still?, ratio: CGFloat, spreads: Bool = false, @ViewBuilder words: () -> Words) {
        self.layout = layout
        self.still = still
        self.ratio = ratio
        self.spreads = spreads
        self.words = words()
    }

    var body: some View {
        if let pages = layout.pages {
            if let still, spreads {
                // iPhone Duo's two pages: the words on one, the still on the other.
                LearnSpread(pages: pages, alignment: .center) {
                    words
                } trailing: {
                    StillView(still, ratio: ratio)
                }
            } else {
                // One of the two pages is a phone's column: words only.
                words
            }
        } else if let still, layout.toolSplits {
            ToolGridRow(spans: [7, 5], spacing: 24, alignment: .center) {
                words.frame(maxWidth: .infinity, alignment: .leading)
                StillView(still, ratio: ratio)
            }
        } else if let still, layout.isRegular {
            VStack(alignment: .leading, spacing: 40) {
                words
                StillView(still, ratio: ratio)
                    .frame(maxWidth: 560, alignment: .leading)
            }
        } else {
            words
        }
    }
}

/// A section's h2 with its lead: beside it from 1024pt (the site's `sechead`, 7 and 5,
/// bottom-aligned), under it below that.
struct ToolSectionHead: View {
    let title: String
    var lead: String?
    let layout: LearnLayout

    @Environment(\.pitMetrics) private var metrics

    private var heading: some View {
        LearnWholeWords(text: title) { string in
            Text(string)
                .lfText(.h2)
                .fixedSize(horizontal: false, vertical: true)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(title)
        .accessibilityAddTraits(.isHeader)
    }

    private func leadText(_ lead: String) -> some View {
        Text(lead)
            .lfText(.lead)
            .fixedSize(horizontal: false, vertical: true)
    }

    var body: some View {
        if let lead, layout.toolSplits {
            ToolGridRow(spans: [7, 5], spacing: 24, alignment: .bottom) {
                heading.frame(maxWidth: .infinity, alignment: .leading)
                leadText(lead).frame(maxWidth: .infinity, alignment: .leading)
            }
        } else {
            VStack(alignment: .leading, spacing: 0) {
                heading
                    .frame(maxWidth: 620, alignment: .leading)
                if let lead {
                    leadText(lead)
                        .learnMeasure(56)
                        .padding(.top, metrics.leadBelowH1)
                }
            }
        }
    }
}

// MARK: - Layout

extension LearnLayout {
    /// The column is wide enough for the site's 7 and 5 split: a calculator's inputs beside
    /// its result, a header beside its still (1024pt and up; below that they stack).
    var toolSplits: Bool { column.contentWidth >= 1024 }

    /// The layout for what sits inside the inputs frame of a split (`ToolInputsAndResult`):
    /// seven of twelve columns less the frame's padding, so the fields inside choose their
    /// phone or regular forms by the room they really have. The page's own layout otherwise.
    var toolInputs: LearnLayout {
        guard toolSplits else { return self }
        return .page(max(0, (column.contentWidth - 24) * 7 / 12 - 56))
    }
}

/// Lays its subviews side by side in shares of the site's twelve columns (`spans`), with
/// `spacing` between them, each offered its share of the width.
struct ToolGridRow: Layout {
    enum Placement: Sendable, Hashable { case top, center, bottom }

    var spans: [Int]
    var spacing: CGFloat = 24
    var alignment: Placement = .top

    private func columnWidths(for total: CGFloat, count: Int) -> [CGFloat] {
        let shares = Array(spans.prefix(count)) + Array(repeating: 1, count: max(0, count - spans.count))
        let sum = CGFloat(max(1, shares.reduce(0, +)))
        let usable = max(0, total - spacing * CGFloat(max(0, count - 1)))
        return shares.map { usable * CGFloat($0) / sum }
    }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        // With no width offered (an ideal size), the row is as wide as its parts want to be.
        let total = proposal.width ?? subviews.map { $0.sizeThatFits(.unspecified).width }.reduce(0, +)
            + spacing * CGFloat(max(0, subviews.count - 1))
        let widths = columnWidths(for: total, count: subviews.count)
        var height: CGFloat = 0
        for index in subviews.indices {
            height = max(height, subviews[index].sizeThatFits(ProposedViewSize(width: widths[index], height: nil)).height)
        }
        return CGSize(width: total, height: height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        let widths = columnWidths(for: bounds.width, count: subviews.count)
        var x = bounds.minX
        for index in subviews.indices {
            let size = subviews[index].sizeThatFits(ProposedViewSize(width: widths[index], height: nil))
            let y: CGFloat = switch alignment {
            case .top: bounds.minY
            case .center: bounds.minY + (bounds.height - size.height) / 2
            case .bottom: bounds.maxY - size.height
            }
            subviews[index].place(at: CGPoint(x: x, y: y), anchor: .topLeading,
                                  proposal: ProposedViewSize(width: widths[index], height: size.height))
            x += widths[index] + spacing
        }
    }
}

/// Lays children out in rows and wraps them, like the site's `flex flex-wrap`. A child too
/// wide for a line of its own is offered the line's width and wraps inside it.
struct ToolFlowLayout: Layout {
    var spacing: CGFloat = 8
    var lineSpacing: CGFloat = 8

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let rows = arrange(width: proposal.width ?? .infinity, subviews: subviews)
        let width = rows.map(\.width).max() ?? 0
        let height = rows.reduce(0) { $0 + $1.height } + CGFloat(max(0, rows.count - 1)) * lineSpacing
        return CGSize(width: proposal.width.map { min($0, width) } ?? width, height: height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        var y = bounds.minY
        for row in arrange(width: bounds.width, subviews: subviews) {
            var x = bounds.minX
            for (index, size) in row.items {
                subviews[index].place(at: CGPoint(x: x, y: y + (row.height - size.height) / 2),
                                      proposal: ProposedViewSize(size))
                x += size.width + spacing
            }
            y += row.height + lineSpacing
        }
    }

    private struct Row {
        var items: [(index: Int, size: CGSize)] = []
        var width: CGFloat = 0
        var height: CGFloat = 0
    }

    private func arrange(width maxWidth: CGFloat, subviews: Subviews) -> [Row] {
        var rows: [Row] = []
        var current = Row()
        for index in subviews.indices {
            var size = subviews[index].sizeThatFits(.unspecified)
            if size.width > maxWidth {
                let wrapped = subviews[index].sizeThatFits(ProposedViewSize(width: maxWidth, height: nil))
                size = CGSize(width: min(wrapped.width, maxWidth), height: wrapped.height)
            }
            let needed = current.items.isEmpty ? size.width : current.width + spacing + size.width
            if needed > maxWidth, !current.items.isEmpty {
                rows.append(current)
                current = Row()
            }
            current.width = current.items.isEmpty ? size.width : current.width + spacing + size.width
            current.height = max(current.height, size.height)
            current.items.append((index, size))
        }
        if !current.items.isEmpty { rows.append(current) }
        return rows
    }
}

/// Two columns from regular width (iPad, Mac), one on a phone. `spans` shares the row out in
/// the site's twelve columns (6 and 6 unless told otherwise).
struct ToolColumns<Leading: View, Trailing: View>: View {
    let layout: LearnLayout
    var spacing: CGFloat = 28
    var spans: [Int] = [6, 6]
    @ViewBuilder var leading: Leading
    @ViewBuilder var trailing: Trailing

    var body: some View {
        if layout.isRegular {
            ToolGridRow(spans: spans, spacing: spacing) {
                VStack(alignment: .leading, spacing: 0) { leading }
                    .frame(maxWidth: .infinity, alignment: .leading)
                VStack(alignment: .leading, spacing: 0) { trailing }
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
        } else {
            VStack(alignment: .leading, spacing: spacing) {
                leading
                trailing
            }
        }
    }
}

/// A calculator's inputs and its result: side by side (7 and 5) from 1024pt, the result first
/// on a narrower column, where the answer leads the page.
struct ToolInputsAndResult<Inputs: View, Answer: View>: View {
    let layout: LearnLayout
    @ViewBuilder var inputs: Inputs
    @ViewBuilder var result: Answer

    var body: some View {
        if layout.toolSplits {
            ToolGridRow(spans: [7, 5], spacing: 24) {
                VStack(alignment: .leading, spacing: 0) { inputs }
                    .frame(maxWidth: .infinity, alignment: .leading)
                VStack(alignment: .leading, spacing: 0) { result }
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
        } else {
            VStack(alignment: .leading, spacing: 24) {
                result
                inputs
            }
        }
    }
}

/// Fields two-up from regular width, stacked on a phone and at the accessibility sizes.
struct ToolFieldGrid<Content: View>: View {
    let layout: LearnLayout
    var columns: Int = 2
    @ViewBuilder var content: Content

    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    var body: some View {
        let count = layout.isRegular && !dynamicTypeSize.isAccessibilitySize ? columns : 1
        if count > 1 {
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 18, alignment: .top), count: count),
                      alignment: .leading, spacing: 20) {
                content
            }
        } else {
            VStack(alignment: .leading, spacing: 20) { content }
        }
    }
}

// MARK: - Focus and the keypad

/// The bar above the number pad: previous and next field, the live result, and Done (the pad
/// has no return key). The result rides on this bar while typing, so nothing floats over the
/// field being edited. Only while one of `order` is focused; nothing on the Mac, where Tab
/// and Return move between fields.
struct ToolKeyboardBar: ViewModifier {
    let focus: FocusState<String?>.Binding
    let order: [String]
    /// The headline figures in a few characters: "1.04 g · 46.1°".
    var summary: String?

    func body(content: Content) -> some View {
        #if os(iOS)
        content.toolbar {
            if let current = focus.wrappedValue, let index = order.firstIndex(of: current) {
                ToolbarItemGroup(placement: .keyboard) {
                    Button {
                        focus.wrappedValue = order[index - 1]
                    } label: {
                        Label("Previous field", systemImage: "chevron.up")
                    }
                    .disabled(index == 0)
                    Button {
                        focus.wrappedValue = order[index + 1]
                    } label: {
                        Label("Next field", systemImage: "chevron.down")
                    }
                    .disabled(index >= order.count - 1)
                    Spacer()
                    if let summary, !summary.isEmpty {
                        Text(summary)
                            .font(LF.Fonts.display(15, relativeTo: .footnote).monospacedDigit())
                            .foregroundStyle(LF.Palette.ink)
                            .lineLimit(1)
                            .fixedSize()
                            .dynamicTypeSize(...DynamicTypeSize.accessibility1)
                            .accessibilityLabel("Result: \(summary)")
                        Spacer()
                    }
                    Button("Done") { focus.wrappedValue = nil }
                        .fontWeight(.semibold)
                }
            }
        }
        #else
        content
        #endif
    }
}

/// Which keypad a number field gets.
enum ToolKeypad: Sendable {
    /// Digits and the decimal point.
    case decimal
    /// Digits only, for counts.
    case integer
}

/// A labelled number field: label above, the keypad for numbers, the hint below. Text is kept
/// with a "." decimal point, the way the site reads it; a person whose region writes "1,5"
/// sees and types a comma.
///
/// With `step` it's the site's stepper box (`44 | value | 44`, one border round all three),
/// for counts you nudge in the pit, and VoiceOver can swipe up and down to change it. At the
/// accessibility sizes the number keeps the row and the − and + go under it.
struct ToolNumberField: View {
    let label: String
    @Binding var text: String
    let field: String
    let focus: FocusState<String?>.Binding
    var hint: String?
    var prompt: String?
    var keypad: ToolKeypad = .decimal
    var step: Double?
    var minimum: Double = 0
    /// False when the label is printed once above a pair of fields (VoiceOver still reads it).
    var showsLabel = true
    /// A unit printed inside the box before the number, like the site's "$".
    var prefix: String?
    var next: () -> Void = {}

    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @ScaledMetric(relativeTo: .body) private var scaledStepSide: CGFloat = 44
    /// The − and + buttons grow with the text, but only to 64pt.
    private var stepSide: CGFloat { min(scaledStepSide, 64) }
    /// The box's vertical padding (`pitField`), which the tap bands cover.
    @ScaledMetric(relativeTo: .callout) private var boxPadding: CGFloat = 11

    private var separator: String { Locale.current.decimalSeparator ?? "." }

    /// The text as shown and typed, with the region's decimal separator.
    private var shown: Binding<String> {
        let separator = separator
        guard separator != "." else { return $text }
        return Binding(get: { text.replacingOccurrences(of: ".", with: separator) },
                       set: { text = $0.replacingOccurrences(of: separator, with: ".") })
    }

    private var isFocused: Bool { focus.wrappedValue == field }

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            if showsLabel {
                FieldLabel(label)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityHidden(true)
            }
            if let step, dynamicTypeSize.isAccessibilitySize {
                // At the largest sizes the number keeps the row and the buttons go under it.
                input
                HStack(spacing: 8) {
                    looseStepButton("minus", label: "Decrease \(label)") { nudge(-step) }
                    looseStepButton("plus", label: "Increase \(label)") { nudge(step) }
                }
            } else if let step {
                stepperBox(step: step)
            } else {
                input
            }
            if let hint {
                FieldHint(hint)
                    .accessibilityHidden(true)
            }
        }
        .id(ToolFocusScroll.anchor(field))
    }

    private var textField: some View {
        TextField(label, text: shown, prompt: Text(verbatim: prompt ?? "").foregroundStyle(LF.Palette.muted))
            .focused(focus, equals: field)
            #if os(iOS)
            .keyboardType(keypad == .integer ? .numberPad : .decimalPad)
            #endif
            .autocorrectionDisabled()
            .onSubmit(next)
            .accessibilityHint(hint ?? "")
            .modifier(ToolAdjustable(step: step) { nudge($0) })
    }

    private var prefixText: some View {
        Text(prefix ?? "")
            .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
            .foregroundStyle(LF.Palette.muted)
            .accessibilityHidden(true)
    }

    /// The plain input box.
    private var input: some View {
        HStack(spacing: 6) {
            if prefix != nil { prefixText }
            textField
        }
        .pitField(focused: isFocused)
        .monospacedDigit()
        .overlay { paddingTargets }
    }

    /// The stepper box: − and + inside the field's own border, the value centred as a figure.
    private func stepperBox(step: Double) -> some View {
        let shape = RoundedRectangle(cornerRadius: LF.Radius.m, style: .continuous)
        return HStack(spacing: 0) {
            stepButton("minus", label: "Decrease \(label)", enabled: canDecrease(by: step)) { nudge(-step) }
            HStack(spacing: 4) {
                if prefix != nil { prefixText }
                textField
                    .textFieldStyle(.plain)
                    .multilineTextAlignment(.center)
                    .font(LF.Fonts.display(20, relativeTo: .title3).monospacedDigit())
                    .foregroundStyle(isEnabled ? LF.Palette.ink : LF.Palette.muted)
                    .tint(LF.Palette.goInk)
            }
            .padding(.vertical, boxPadding)
            .frame(maxWidth: .infinity)
            .overlay { paddingTargets }
            stepButton("plus", label: "Increase \(label)", enabled: true) { nudge(step) }
        }
        .frame(minHeight: 48)
        .background { shape.fill(isEnabled ? LF.Palette.surface : LF.Palette.sunk) }
        .overlay {
            shape.strokeBorder(isEnabled ? (isFocused ? LF.Palette.goInk : LF.Palette.edge) : LF.Palette.line, lineWidth: 1)
        }
        .overlay {
            if isFocused && isEnabled {
                RoundedRectangle(cornerRadius: LF.Radius.m + 3, style: .continuous)
                    .strokeBorder(LF.Palette.goSoft, lineWidth: 3)
                    .padding(-3)
                    .allowsHitTesting(false)
            }
        }
        .animation(reduceMotion ? nil : LF.Motion.hoverOut, value: isFocused)
    }

    private func canDecrease(by step: Double) -> Bool {
        let current = JS.parseFloat(text)
        return !current.isFinite || current > minimum
    }

    /// The box's padding is drawn around the text view, not part of it, so a tap there would
    /// go nowhere; these bands focus the field (the text view keeps its own touches).
    private var paddingTargets: some View {
        VStack(spacing: 0) {
            band
            Spacer(minLength: 0)
            band
        }
    }

    private var band: some View {
        Color.clear
            .frame(height: boxPadding)
            .contentShape(Rectangle())
            .onTapGesture { focus.wrappedValue = field }
            .accessibilityHidden(true)
    }

    /// A − or + inside the stepper box.
    private func stepButton(_ symbol: String, label: String, enabled: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: symbol)
                .font(.system(size: 18, weight: .medium))
                .foregroundStyle(isEnabled && enabled ? LF.Palette.ink : LF.Palette.lineStrong)
                .frame(width: stepSide, height: stepSide)
                .contentShape(Rectangle())
        }
        .buttonStyle(ToolStepPressStyle())
        .disabled(!enabled)
        .accessibilityLabel(label)
        // The field itself is adjustable for VoiceOver; these are for touch.
        .accessibilityHidden(true)
    }

    /// A − or + on its own line under the field, at the accessibility sizes.
    private func looseStepButton(_ symbol: String, label: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: symbol)
                .frame(width: stepSide, height: stepSide)
        }
        .buttonStyle(.iconLine)
        .accessibilityLabel(label)
        .accessibilityHidden(true)
    }

    private func nudge(_ delta: Double) {
        let current = JS.parseFloat(text)
        let base = current.isFinite ? current : 0
        text = JS.string(JS.max(minimum, base + delta))
    }
}

/// A stepper button's press (scale 0.88, spring) and hover (`sunk`).
private struct ToolStepPressStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        ToolStepPress(configuration: configuration)
    }
}

private struct ToolStepPress: View {
    let configuration: ButtonStyleConfiguration
    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var isHovering = false

    var body: some View {
        configuration.label
            .background {
                RoundedRectangle(cornerRadius: LF.Radius.smallControl, style: .continuous)
                    .fill(isHovering && isEnabled ? LF.Palette.sunk : .clear)
                    .padding(2)
            }
            .scaleEffect(configuration.isPressed && !reduceMotion ? 0.88 : 1)
            .onHover { isHovering = $0 }
            #if os(iOS)
            .hoverEffectDisabled()
            #endif
            .animation(reduceMotion ? nil : LF.Motion.led, value: configuration.isPressed)
    }
}

/// Swipe up and down on a stepped field with VoiceOver to change it.
private struct ToolAdjustable: ViewModifier {
    let step: Double?
    let nudge: (Double) -> Void

    func body(content: Content) -> some View {
        if let step {
            content.accessibilityAdjustableAction { direction in
                switch direction {
                case .increment: nudge(step)
                case .decrement: nudge(-step)
                @unknown default: break
                }
            }
        } else {
            content
        }
    }
}

// MARK: - Choices

/// A pick-one-of-these row of filter chips (presets, the site's `chip` with `aria-pressed`):
/// the chosen chip gets its lit LED and an ink edge, so the state never rests on colour.
/// Wraps onto new lines. At the accessibility sizes the whole group steps down together to the
/// largest size at which its longest chip still fits a line, so the chips stay one size and
/// none is cut short.
struct ToolChips<Value: Hashable>: View {
    let label: String
    let options: [(value: Value, title: String)]
    let selected: Value?
    let select: (Value) -> Void

    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    private var steps: [DynamicTypeSize] {
        [.accessibility5, .accessibility4, .accessibility3, .accessibility2, .accessibility1, .xxxLarge, .xxLarge, .large]
            .filter { $0 <= dynamicTypeSize }
    }

    private var longest: String { options.map(\.title).max { $0.count < $1.count } ?? "" }

    var body: some View {
        Group {
            if dynamicTypeSize.isAccessibilitySize {
                ViewThatFits(in: .horizontal) {
                    ForEach(steps, id: \.self) { size in
                        ToolIdealWidth {
                            Button(longest) {}
                                .buttonStyle(.filterChip(isOn: true))
                                .fixedSize()
                                .hidden()
                                .accessibilityHidden(true)
                            chips
                        }
                        .dynamicTypeSize(...size)
                    }
                    chips.dynamicTypeSize(...DynamicTypeSize.large)
                }
            } else {
                chips
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(label)
        .sensoryFeedback(.selection, trigger: selected)
    }

    private var chips: some View {
        ToolFlowLayout(spacing: 8, lineSpacing: 8) {
            ForEach(options.indices, id: \.self) { index in
                let option = options[index]
                let isOn = option.value == selected
                Button {
                    select(option.value)
                } label: {
                    Text(option.title)
                        .multilineTextAlignment(.leading)
                }
                .buttonStyle(.filterChip(isOn: isOn))
                .accessibilityLabel(option.title)
                .accessibilityAddTraits(isOn ? [.isSelected] : [])
            }
        }
    }
}

/// Reports its first subview's width as its ideal width (a hidden probe) and otherwise is its
/// second subview, so a `ViewThatFits` can judge a wrapping group by one item in it.
private struct ToolIdealWidth: Layout {
    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        guard subviews.count == 2 else { return .zero }
        guard proposal.width == nil else { return subviews[1].sizeThatFits(proposal) }
        let probe = subviews[0].sizeThatFits(.unspecified).width
        let content = subviews[1].sizeThatFits(ProposedViewSize(width: probe, height: proposal.height))
        return CGSize(width: probe, height: content.height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        guard subviews.count == 2 else { return }
        subviews[0].place(at: bounds.origin, anchor: .topLeading, proposal: .zero)
        subviews[1].place(at: bounds.origin, anchor: .topLeading, proposal: ProposedViewSize(bounds.size))
    }
}

/// A labelled select as a menu in the input box (`PitMenuField`'s look), with the hint below.
/// The value never breaks inside a word ("Trapezoi / dal") at the largest sizes.
struct ToolMenuPicker<Value: Hashable>: View {
    let label: String
    let options: [(value: Value, title: String)]
    @Binding var selection: Value
    var hint: String?
    /// False for a unit menu set beside its field, which the field's label already names.
    var showsLabel = true

    private var title: String { options.first { $0.value == selection }?.title ?? "" }

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            if showsLabel {
                FieldLabel(label)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityHidden(true)
            }
            Menu {
                Picker(label, selection: $selection) {
                    ForEach(options.indices, id: \.self) { index in
                        Text(options[index].title).tag(options[index].value)
                    }
                }
                .pickerStyle(.inline)
            } label: {
                HStack(alignment: .center, spacing: 12) {
                    LearnWholeWords(text: title) { string in
                        Text(string)
                            .foregroundStyle(LF.Palette.ink)
                            .multilineTextAlignment(.leading)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    Image(systemName: "chevron.down")
                        .font(.system(size: 15, weight: .medium))
                        .foregroundStyle(LF.Palette.muted)
                        .accessibilityHidden(true)
                }
                .pitField()
                .contentShape(RoundedRectangle(cornerRadius: LF.Radius.m, style: .continuous))
            }
            .menuStyle(.button)
            .buttonStyle(.plain)
            .menuIndicator(.hidden)
            .accessibilityLabel(label)
            .accessibilityValue(title)
            .accessibilityHint(hint ?? "")
            if let hint {
                FieldHint(hint)
                    .accessibilityHidden(true)
            }
        }
    }
}

/// A checkbox row: the sentence, and a quiet line under it. The whole row is the target.
struct ToolCheckbox: View {
    let title: String
    var detail: String?
    @Binding var isOn: Bool

    var body: some View {
        Toggle(isOn: $isOn) {
            VStack(alignment: .leading, spacing: 3) {
                LearnWholeWords(text: title) { string in
                    Text(string)
                        .foregroundStyle(LF.Palette.ink)
                        .multilineTextAlignment(.leading)
                        .fixedSize(horizontal: false, vertical: true)
                }
                if let detail {
                    FieldHint(detail)
                }
            }
        }
        .toggleStyle(.pitCheckbox)
    }
}

/// A caption and a segmented choice ("Lengths in  in | mm"): the site's `seg` as radios.
struct ToolUnitSwitch<Value: Hashable>: View {
    let caption: String
    let options: [(value: Value, title: String)]
    let selected: Value
    let select: (Value) -> Void

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(alignment: .center, spacing: 12) {
                captionText
                    .fixedSize()
                segments
                    .fixedSize()
            }
            VStack(alignment: .leading, spacing: 6) {
                captionText
                segments
            }
        }
    }

    @ViewBuilder private var captionText: some View {
        if !caption.isEmpty {
            FieldLabel(caption)
                .accessibilityHidden(true)
        }
    }

    private var segments: some View {
        PitSegmented(selection: Binding(get: { selected }, set: { select($0) }),
                     options: options.map { (value: $0.value, title: $0.title) },
                     mode: .radio,
                     label: caption)
    }
}

/// A folded group of inputs ("Advanced: ..."), the site's small disclosure.
struct ToolDisclosure<Content: View>: View {
    let label: String
    @Binding var isOpen: Bool
    @ViewBuilder var content: Content

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Rule()
            PitDisclosureRow(title: label, isOpen: $isOpen)
            if isOpen {
                content
                    .padding(.top, 18)
                    .padding(.bottom, 6)
                    .transition(.opacity)
            }
        }
    }
}

// MARK: - Results

/// Hands the result frame's visibility to the page, so the floating readout can show the
/// figures while the frame is scrolled away.
@MainActor @Observable
final class ToolHeadlineTracker {
    var isOnScreen = true
}

extension View {
    /// Marks this view as the page's headline result: when it scrolls off, the page's
    /// readout bar takes over.
    func toolHeadline() -> some View {
        modifier(ToolHeadlineReporter())
    }
}

private struct ToolHeadlineReporter: ViewModifier {
    @Environment(ToolHeadlineTracker.self) private var tracker: ToolHeadlineTracker?

    func body(content: Content) -> some View {
        content.onScrollVisibilityChange(threshold: 0.15) { visible in
            tracker?.isOnScreen = visible
        }
    }
}

/// What a calculator concludes: the kicker, the sentence, what it means, three figures (the
/// first is the headline) and any facts that go with them. The page shows it in its result
/// frame (`ToolVerdictFrame`), or, on iPhone Duo, on a page or half of the screen of its own
/// (`ToolReadoutPanel`).
struct ToolVerdict {
    let kicker: String
    let line: String
    let message: String
    let figures: [(value: String, label: String)]
    /// The headline figure's unit, printed small beside it ("V", "A", "g").
    var unit: String?
    /// Fact rows after the other figures (the conductor, the motor).
    var facts: [(term: String, value: String)] = []

    /// The frame bar's note: the kicker in sentence case.
    var note: String { ToolCopy.note(fromKicker: kicker) }

    /// The figures after the headline, then the facts, as fact rows.
    var factRows: [(term: String, value: String)] {
        figures.dropFirst().map { (term: ToolCopy.sentence($0.label), value: $0.value) } + facts
    }
}

/// The headline figure of a result: Funnel Display, tabular, huge, shrinking to fit one line;
/// its unit small and muted in the system face (units carry symbols Funnel doesn't have).
struct ToolVerdictFigure: View {
    let value: String
    var unit: String?
    var size: CGFloat

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: max(4, size * 0.06)) {
            Text(value)
                .font(LF.Fonts.display(size, relativeTo: .largeTitle).monospacedDigit())
                .tracking(size * -0.025)
                .foregroundStyle(LF.Palette.ink)
                .lineLimit(1)
                .minimumScaleFactor(0.35)
            if let unit {
                Text(unit)
                    .font(LF.Fonts.system(size * 0.36, relativeTo: .title2))
                    .foregroundStyle(LF.Palette.muted)
                    .lineLimit(1)
                    .fixedSize()
            }
        }
        .accessibilityElement(children: .combine)
    }
}

/// A result in the site's frame: its title and note in the bar, the headline figure huge with
/// its label, the verdict in words, the summary, and the rest as fact rows.
struct ToolResultFrame: View {
    let title: String
    var note: String?
    let figure: String
    var unit: String?
    var figureLabel: String?
    var words: String?
    var summary: String?
    var facts: [(term: String, value: String)] = []
    /// A short pane (iPhone Duo bent like a laptop): a smaller figure.
    var short = false
    /// The facts beside the figure rather than under it (a short pane wide enough for both).
    var factsBeside = false

    @Environment(\.pitRegular) private var regular
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    init(title: String, note: String? = nil, figure: String, unit: String? = nil, figureLabel: String? = nil,
         words: String? = nil, summary: String? = nil, facts: [(term: String, value: String)] = [], short: Bool = false,
         factsBeside: Bool = false) {
        self.title = title
        self.note = note
        self.figure = figure
        self.unit = unit
        self.figureLabel = figureLabel
        self.words = words
        self.summary = summary
        self.facts = facts
        self.short = short
        self.factsBeside = factsBeside
    }

    /// A verdict's frame ("Verdict", its kicker as the note).
    init(verdict: ToolVerdict, short: Bool = false, factsBeside: Bool = false) {
        let first = verdict.figures.first
        self.init(title: "Verdict", note: verdict.note, figure: first?.value ?? "", unit: verdict.unit,
                  figureLabel: first.map { ToolCopy.sentence($0.label) }, words: verdict.line,
                  summary: verdict.message, facts: verdict.factRows, short: short, factsBeside: factsBeside)
    }

    private var figureSize: CGFloat { short ? 44 : (regular ? 84 : 56) }

    private var headline: some View {
        VStack(alignment: .leading, spacing: 0) {
            ToolVerdictFigure(value: figure, unit: unit, size: figureSize)
            if let figureLabel {
                LabelText(figureLabel)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, 10)
            }
            if let words {
                Text(words)
                    .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                    .lineHeight(.multiple(factor: 1.4))
                    .foregroundStyle(LF.Palette.ink)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityAddTraits(.isHeader)
                    .padding(.top, 18)
            }
            if let summary {
                Text(summary)
                    .lfText(.small)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, words == nil ? 14 : 6)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    var body: some View {
        PitFrame(title: title, note: note) {
            if factsBeside && !facts.isEmpty && !dynamicTypeSize.isAccessibilitySize {
                ToolGridRow(spans: [1, 1], spacing: 24) {
                    headline
                    ToolTerms(rows: facts)
                }
            } else {
                stacked
            }
        }
    }

    private var stacked: some View {
        VStack(alignment: .leading, spacing: 0) {
            headline
            if !facts.isEmpty {
                ToolTerms(rows: facts)
                    .padding(.top, 18)
            }
        }
    }
}

/// The verdict's frame where the page shows it: beside the inputs, or above them on a narrow
/// column. It steps aside while the verdict has a place of its own: iPhone Duo's other page,
/// or the top half in laptop posture (`ToolReadoutPanel`).
struct ToolVerdictFrame: View {
    let verdict: ToolVerdict
    let layout: LearnLayout

    @Environment(\.fold) private var fold

    init(_ verdict: ToolVerdict, layout: LearnLayout) {
        self.verdict = verdict
        self.layout = layout
    }

    var body: some View {
        if layout.role == .page && !fold.isLaptop {
            ToolResultFrame(verdict: verdict)
                .toolHeadline()
        }
    }
}

/// The calculator's answer on a part of the screen of its own, on iPhone Duo: the page beside
/// the inputs with the inner screen held upright, or the top half above them bent like a
/// laptop. It never scrolls away, so the answer stays in sight while the numbers change. A
/// calculator with a verdict shows its result frame; the others show their readout figures.
struct ToolReadoutPanel: View {
    let verdict: ToolVerdict?
    let readout: [ToolReadout]
    let layout: LearnLayout

    /// The laptop's top half: wide and short.
    private var isHalf: Bool { layout.role.isHalf }

    var body: some View {
        Group {
            if let verdict {
                // Side by side when the half is wide enough for both (iPhone Duo's is 615pt).
                ToolResultFrame(verdict: verdict, short: isHalf, factsBeside: isHalf && layout.contentWidth >= 520)
            } else {
                figuresFrame
            }
        }
        .learnColumn(layout)
        .pitWidth(layout.contentWidth)
        .padding(.top, isHalf ? 14 : 20)
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Result")
    }

    private var figuresFrame: some View {
        PitFrame(title: "Result") {
            if let first = readout.first {
                ToolBigFigure(value: first.value, unit: first.unit, size: isHalf ? 36 : 40)
            }
            if readout.count > 1 {
                Rule()
                    .padding(.top, 14)
                ToolFlowLayout(spacing: 20, lineSpacing: 8) {
                    ForEach(readout.indices.dropFirst(), id: \.self) { index in
                        CountText(readout[index].value, unit: readout[index].unit, size: 20)
                    }
                }
                .padding(.top, 14)
            }
        }
    }
}

/// The figures the floating readout shows while the result frame is scrolled away.
struct ToolReadout: Hashable, Sendable {
    let value: String
    let unit: String
}

/// The bar that floats above the keypad (or the bottom edge) once the result frame has
/// scrolled away, so the answer stays in sight while you change the numbers. A floating
/// surface (`pitFloat`): at most 544pt wide, at the trailing edge, clear of the safe area.
struct ToolReadoutBar: View {
    let figures: [ToolReadout]

    @Environment(\.dynamicTypeSize) private var typeSize

    /// Every figure, or only the main one at the largest text sizes, where three would stack
    /// into a bar that covers a third of a phone.
    private var shown: [ToolReadout] {
        typeSize >= .xxxLarge ? Array(figures.prefix(1)) : figures
    }

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 14) {
            LabelText("Result")
                .fixedSize()
            ToolFlowLayout(spacing: 18, lineSpacing: 6) {
                ForEach(shown.indices, id: \.self) { index in
                    CountText(shown[index].value, unit: shown[index].unit, size: 18)
                }
            }
        }
        .dynamicTypeSize(...DynamicTypeSize.accessibility1)
        .padding(.horizontal, 18)
        .padding(.vertical, 12)
        .frame(maxWidth: 544, alignment: .leading)
        .pitFloat()
        .padding(.horizontal, 16)
        .padding(.bottom, 12)
        .frame(maxWidth: .infinity, alignment: .trailing)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Result")
        .accessibilityValue(figures.map { "\($0.value) \($0.unit)" }.joined(separator: ", "))
    }
}

/// Fact rows (the site's `Fact`): a quiet term and a 15pt value, a rule between rows. The
/// value sits at the end of the term's line while both fit, under it when they don't (long
/// values, and every row at the accessibility sizes).
struct ToolTerms: View {
    let rows: [(term: String, value: String)]

    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            ForEach(rows.indices, id: \.self) { index in
                if index > 0 { Rule() }
                row(rows[index])
                    .padding(.vertical, 10)
                    .accessibilityElement(children: .combine)
            }
        }
    }

    private func termText(_ term: String) -> some View {
        Text(term)
            .lfText(.small)
    }

    private func valueText(_ value: String) -> some View {
        Text(value)
            .font(LF.Fonts.body(15, weight: .medium, relativeTo: .subheadline))
            .monospacedDigit()
            .foregroundStyle(LF.Palette.ink)
    }

    @ViewBuilder
    private func row(_ row: (term: String, value: String)) -> some View {
        let stacked = VStack(alignment: .leading, spacing: 2) {
            termText(row.term)
                .fixedSize(horizontal: false, vertical: true)
            valueText(row.value)
                .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        if dynamicTypeSize.isAccessibilitySize {
            stacked
        } else {
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .firstTextBaseline, spacing: 16) {
                    termText(row.term)
                        .fixedSize()
                    Spacer(minLength: 8)
                    valueText(row.value)
                        .fixedSize()
                }
                stacked
            }
        }
    }
}

/// A figure in ink with its unit beside it, wrapping the unit under it when they don't fit.
struct ToolBigFigure: View {
    let value: String
    let unit: String
    var size: CGFloat = 34

    var body: some View {
        ToolFlowLayout(spacing: 6, lineSpacing: 2) {
            Text(value)
                .font(LF.Fonts.display(size, relativeTo: .title).monospacedDigit())
                .tracking(size * -0.025)
                .foregroundStyle(LF.Palette.ink)
                .lineLimit(1)
                .minimumScaleFactor(0.5)
            Text(unit)
                .lfText(.figureUnit)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(value) \(unit)")
    }
}

/// "The working": every formula a calculator uses, with the entered numbers substituted in,
/// as a boxed table (what, formula, with your numbers). On a narrow column each row stacks.
struct ToolWorking: View {
    let rows: [(title: String, formula: String, worked: String)]
    let layout: LearnLayout

    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    var body: some View {
        let wide = layout.isRegular && !dynamicTypeSize.isAccessibilitySize
        PitCard(padding: 0) {
            Text("The working")
                .lfText(.label, color: LF.Palette.ink)
                .accessibilityAddTraits(.isHeader)
                .padding(.horizontal, LF.Metrics.frameBarPadding)
                .frame(maxWidth: .infinity, minHeight: LF.Metrics.frameBarHeight, alignment: .leading)
            Rule()
            if wide {
                ToolGridRow(spans: [3, 5, 4], spacing: 20) {
                    LabelText("What")
                    LabelText("Formula")
                    LabelText("With your numbers")
                }
                .padding(.horizontal, 20)
                .padding(.vertical, 12)
                .accessibilityHidden(true)
                Rule(color: LF.Palette.lineStrong)
            }
            ForEach(rows.indices, id: \.self) { index in
                if index > 0 { Rule() }
                row(rows[index], wide: wide)
            }
        }
    }

    private func row(_ row: (title: String, formula: String, worked: String), wide: Bool) -> some View {
        let title = Text(row.title)
            .font(LF.Fonts.body(15, weight: .medium, relativeTo: .subheadline))
            .foregroundStyle(LF.Palette.ink)
            .fixedSize(horizontal: false, vertical: true)
        let formula = Text(row.formula)
            .font(LF.Fonts.code(.footnote))
            .foregroundStyle(LF.Palette.ink)
            .fixedSize(horizontal: false, vertical: true)
        let worked = Text(row.worked)
            .font(LF.Fonts.code(.footnote))
            .monospacedDigit()
            .foregroundStyle(LF.Palette.ink)
            .fixedSize(horizontal: false, vertical: true)
        return Group {
            if wide {
                ToolGridRow(spans: [3, 5, 4], spacing: 20) {
                    title.frame(maxWidth: .infinity, alignment: .leading)
                    formula.frame(maxWidth: .infinity, alignment: .leading)
                    worked.frame(maxWidth: .infinity, alignment: .leading)
                }
            } else {
                VStack(alignment: .leading, spacing: 6) {
                    title
                    formula
                    worked
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.vertical, 12)
        .padding(.horizontal, 20)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(row.title)
        .accessibilityValue("\(row.formula). \(row.worked)")
    }
}

/// A note in a well: a bold first line and a paragraph. `led` lights the well's LED when the
/// note is good news (nothing flagged).
struct ToolNote: View {
    let kicker: String
    let text: String
    var led: LEDState?

    var body: some View {
        PitWell(led: led) {
            Text(kicker)
                .font(LF.Fonts.body(15, weight: .semibold, relativeTo: .callout))
                .foregroundStyle(LF.Palette.ink)
                .fixedSize(horizontal: false, vertical: true)
            Text(text)
                .fixedSize(horizontal: false, vertical: true)
        }
        .learnMeasure(68)
    }
}

/// A correction worth seeing before the numbers (`nb-error` on the old sheet): a well with a
/// stop LED and medium ink text. Static, so it isn't announced like a form error.
struct ToolMarginWarning: View {
    let text: String

    var body: some View {
        PitWell(led: .stop) {
            Text(text)
                .font(LF.Fonts.body(15, weight: .medium, relativeTo: .callout))
                .foregroundStyle(LF.Palette.ink)
                .fixedSize(horizontal: false, vertical: true)
        }
        .learnMeasure(64)
    }
}

/// A list of sentences with the site's small dots in front (prose bullets).
struct ToolBullets: View {
    let items: [String]
    var size: CGFloat = 15
    var color: Color = LF.Palette.muted
    var dot: Color = LF.Palette.go

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            ForEach(items.indices, id: \.self) { index in
                HStack(alignment: .firstTextBaseline, spacing: 12) {
                    Circle()
                        .fill(dot)
                        .frame(width: 7, height: 7)
                        .alignmentGuide(.firstTextBaseline) { d in d[.bottom] + 1.5 }
                        .accessibilityHidden(true)
                    ToolRichText(items[index], size: size, color: color)
                }
            }
        }
    }
}

// MARK: - Sources and assumptions

/// One column of the notes: a heading over a rule, then bullets. A bullet may carry Markdown
/// links (`[MatWeb](https://...)`), which open in place when they point at the site.
struct ToolNoteColumn {
    let heading: String
    /// A paragraph before the bullets.
    var intro: String?
    let bullets: [String]
    var footnote: String?
}

/// "Sources and assumptions": folded until asked for, then the sources and the limits.
struct ToolBackOfSheet<Extra: View>: View {
    let title: String
    let columns: [ToolNoteColumn]
    let layout: LearnLayout
    @ViewBuilder var extra: Extra

    @State private var isOpen = false

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Rule()
            PitDisclosureRow(title: "Sources and assumptions", isOpen: $isOpen)
                .accessibilityLabel("Sources and assumptions: \(title)")

            if isOpen {
                VStack(alignment: .leading, spacing: 30) {
                    Text(title)
                        .lfText(.h3)
                        .fixedSize(horizontal: false, vertical: true)
                    if layout.isWide {
                        HStack(alignment: .top, spacing: 32) {
                            ForEach(columns.indices, id: \.self) { index in
                                ToolNoteColumnView(column: columns[index])
                                    .frame(maxWidth: .infinity, alignment: .leading)
                            }
                        }
                    } else {
                        ForEach(columns.indices, id: \.self) { index in
                            ToolNoteColumnView(column: columns[index])
                        }
                    }
                    extra
                }
                .padding(.top, 24)
                .padding(.bottom, 32)
                .transition(.opacity)
            }
        }
    }
}

extension ToolBackOfSheet where Extra == EmptyView {
    init(title: String, columns: [ToolNoteColumn], layout: LearnLayout) {
        self.init(title: title, columns: columns, layout: layout) { EmptyView() }
    }
}

private struct ToolNoteColumnView: View {
    let column: ToolNoteColumn

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(column.heading)
                .lfText(.h4)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.bottom, 12)
            Rule()
            if let intro = column.intro {
                ToolRichText(intro, size: 15)
                    .padding(.top, 16)
            }
            ToolBullets(items: column.bullets)
                .padding(.top, 16)
            if let footnote = column.footnote {
                Text(footnote)
                    .lfText(.small)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, 16)
            }
        }
        .learnMeasure(60)
    }
}

/// Running text that may hold Markdown links (goInk, medium, a soft goInk rule under them,
/// tappable) and `**bold**`. Plain text otherwise, so formulas with underscores ("I_limit")
/// are never read as emphasis.
struct ToolRichText: View {
    let text: String
    var size: CGFloat
    var color: Color

    init(_ text: String, size: CGFloat = 16, color: Color = LF.Palette.muted) {
        self.text = text
        self.size = size
        self.color = color
    }

    private var attributed: AttributedString {
        guard text.contains("](") || text.contains("**"),
              var parsed = try? AttributedString(markdown: text, options: .init(interpretedSyntax: .inlineOnlyPreservingWhitespace))
        else { return AttributedString(text) }
        for run in parsed.runs where run.link != nil {
            parsed[run.range].foregroundColor = LF.Palette.goInk
            parsed[run.range].font = LF.Fonts.body(size, weight: .medium)
            parsed[run.range].underlineStyle = Text.LineStyle(pattern: .solid, color: LF.Palette.goInk.opacity(0.32))
        }
        return parsed
    }

    var body: some View {
        Text(attributed)
            .lfProse(size, lineHeight: 1.5, color: color)
            .tint(LF.Palette.goInk)
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity, alignment: .leading)
    }
}

/// A tappable table row (the gauge ladder): under a pointer the row fills with `sunk` at 55%,
/// more while held; keyboard focus draws the goInk ring. The row draws its own rules.
struct ToolTableRowStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        ToolTableRow(configuration: configuration)
    }
}

private struct ToolTableRow: View {
    let configuration: ButtonStyleConfiguration
    @Environment(\.isFocused) private var isFocused
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var isHovering = false

    private var wash: Double {
        if configuration.isPressed { return 0.8 }
        return isHovering ? 0.55 : 0
    }

    var body: some View {
        configuration.label
            .background(LF.Palette.sunk.opacity(wash))
            .overlay {
                if isFocused {
                    Rectangle().strokeBorder(LF.Palette.goInk, lineWidth: 2)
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

/// A − button that removes a row (a stage, a mechanism, a motor): the 44pt line icon button.
struct ToolRemoveButton: View {
    let label: String
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Image(systemName: "minus")
        }
        .buttonStyle(.iconLine)
        .accessibilityLabel(label)
    }
}

/// Brings the field being typed in to the upper third of the page. The system scrolls a
/// focused field only to the top of the keyboard, where iOS's floating keypad bar sits over it.
enum ToolFocusScroll {
    static func anchor(_ field: String) -> String { "tool-field-" + field }
}
