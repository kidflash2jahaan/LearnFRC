import SwiftUI

// MARK: - Labels

/// A small label (`label` role, Funnel Sans 500 at 13, muted): meta, counts, timestamps,
/// column heads, frame notes. Sentence case. Never a kicker above a heading.
struct LabelText: View {
    let text: String
    var color: Color?

    init(_ text: String, color: Color? = nil) {
        self.text = text
        self.color = color
    }

    var body: some View {
        Text(text).lfText(.label, color: color)
    }
}

/// A headline figure with its unit: "42 lessons". The figure is Funnel Display 500, tabular,
/// in ink; the unit is SF (on purpose: units carry symbols Funnel doesn't have) in muted.
struct CountText: View {
    let value: String
    var unit: String?
    var size: CGFloat

    @Environment(\.pitOnNight) private var onNight

    init(_ value: Int, unit: String? = nil, size: CGFloat = 20) {
        self.init(value.formatted(), unit: unit, size: size)
    }

    init(_ value: String, unit: String? = nil, size: CGFloat = 20) {
        self.value = value
        self.unit = unit
        self.size = size
    }

    var body: some View {
        let roles = LF.Palette.roles(onNight: onNight)
        HStack(alignment: .firstTextBaseline, spacing: 4) {
            Text(value)
                .font(LF.Fonts.display(size, relativeTo: .title3).monospacedDigit())
                .tracking(size * -0.02)
                .foregroundStyle(roles.ink)
                // A figure is never split across lines; the unit wraps instead.
                .lineLimit(1)
                .fixedSize()
            if let unit {
                Text(unit)
                    .font(LF.Fonts.system(max(13, size * 0.62), relativeTo: .callout))
                    .foregroundStyle(roles.muted)
            }
        }
        .accessibilityElement(children: .combine)
    }
}

/// The site's stat: a figure over a label 10pt below.
struct Figure: View {
    enum Size: Sendable, Hashable { case xl, l, m }

    let value: String
    var unit: String?
    var label: String
    var size: Size

    init(value: String, unit: String? = nil, label: String, size: Size = .m) {
        self.value = value
        self.unit = unit
        self.label = label
        self.size = size
    }

    private var role: LF.TextRole {
        switch size {
        case .xl: .figureXL
        case .l: .figureL
        case .m: .figure
        }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .firstTextBaseline, spacing: 4) {
                Text(value)
                    .lfText(role)
                    .lineLimit(1)
                    .fixedSize()
                if let unit {
                    Text(unit).lfText(.figureUnit)
                }
            }
            LabelText(label)
                .fixedSize(horizontal: false, vertical: true)
        }
        .accessibilityElement(children: .combine)
    }
}

/// A row of figures separated by vertical rules (a department's four figures, a frame's
/// stats). Two by two on a compact column, one column (figure over label, a rule between) at the
/// accessibility text sizes.
struct FigureStrip: View {
    struct Item: Identifiable, Sendable, Hashable {
        var id: String { label }
        var value: String
        var unit: String?
        var label: String

        init(value: String, unit: String? = nil, label: String) {
            self.value = value
            self.unit = unit
            self.label = label
        }
    }

    let figures: [Item]
    var size: Figure.Size

    @Environment(\.pitRegular) private var regular
    @Environment(\.dynamicTypeSize) private var typeSize

    init(figures: [Item], size: Figure.Size = .m) {
        self.figures = figures
        self.size = size
    }

    var body: some View {
        Group {
            if typeSize >= .accessibility1 {
                VStack(alignment: .leading, spacing: 0) {
                    ForEach(Array(figures.enumerated()), id: \.offset) { index, item in
                        if index > 0 { Rule() }
                        cell(item)
                    }
                }
            } else if regular || figures.count <= 2 {
                row(figures)
            } else {
                VStack(spacing: 0) {
                    ForEach(Array(pairs.enumerated()), id: \.offset) { index, pair in
                        if index > 0 { Rule() }
                        row(pair)
                    }
                }
            }
        }
    }

    private var pairs: [[Item]] {
        stride(from: 0, to: figures.count, by: 2).map { Array(figures[$0..<min($0 + 2, figures.count)]) }
    }

    private func row(_ items: [Item]) -> some View {
        HStack(alignment: .top, spacing: 0) {
            ForEach(Array(items.enumerated()), id: \.offset) { index, item in
                if index > 0 { Rule(.vertical) }
                cell(item)
            }
        }
        .fixedSize(horizontal: false, vertical: true)
    }

    private func cell(_ item: Item) -> some View {
        Figure(value: item.value, unit: item.unit, label: item.label, size: size)
            .padding(.vertical, 16)
            .padding(.horizontal, 16)
            .frame(maxWidth: .infinity, alignment: .leading)
    }
}

// MARK: - Rule

/// A 1pt rule (`line`, or `nightLine` on a night band), horizontal by default.
struct Rule: View {
    var axis: Axis
    var color: Color?

    @Environment(\.pitOnNight) private var onNight

    init(_ axis: Axis = .horizontal, color: Color? = nil) {
        self.axis = axis
        self.color = color
    }

    var body: some View {
        let fill = color ?? LF.Palette.roles(onNight: onNight).line
        Group {
            if axis == .horizontal {
                Rectangle().fill(fill).frame(height: 1).frame(maxWidth: .infinity)
            } else {
                Rectangle().fill(fill).frame(width: 1).frame(maxHeight: .infinity)
            }
        }
        .accessibilityHidden(true)
    }
}

// MARK: - Breadcrumb

/// A breadcrumb (spec 4.14): `small` muted links with 44pt targets, "/" separators in
/// `lineStrong`, the current item in ink.
struct PitBreadcrumb: View {
    struct Item: Identifiable {
        let id = UUID()
        var title: String
        var action: (() -> Void)?
    }

    let items: [Item]

    init(_ items: [Item]) {
        self.items = items
    }

    var body: some View {
        HStack(spacing: 8) {
            ForEach(Array(items.enumerated()), id: \.element.id) { index, item in
                // Each "/" sits with the crumb after it.
                HStack(spacing: 8) {
                    if index > 0 {
                        Text("/")
                            .lfText(.small, color: LF.Palette.lineStrong)
                            .accessibilityHidden(true)
                    }
                    if let action = item.action {
                        Button(item.title, action: action)
                            .buttonStyle(.plain)
                            .lfText(.small)
                            .frame(minHeight: LF.Metrics.tap)
                            .contentShape(Rectangle())
                    } else {
                        Text(item.title)
                            .lfText(.small, color: LF.Palette.ink)
                            .frame(minHeight: LF.Metrics.tap)
                    }
                }
            }
        }
        .lineLimit(1)
    }
}
