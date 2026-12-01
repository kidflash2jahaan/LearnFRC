import SwiftUI
import WidgetKit

/// "Continue learning": the next lesson, one tap from the Home Screen, Lock Screen or Mac
/// desktop. Tapping opens `learnfrc://lesson/<id>`.
struct ContinueLearningWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: LearnFRCWidgetKind.continueLearning, provider: SnapshotProvider()) { entry in
            ContinueLearningEntryView(entry: entry)
        }
        .configurationDisplayName("Continue learning")
        .description("The lesson you're on, ready to pick up.")
        .supportedFamilies(Self.families)
        .contentMarginsDisabled()
    }

    static var families: [WidgetFamily] {
        #if os(iOS)
        [.systemSmall, .systemMedium, .accessoryRectangular, .accessoryInline]
        #else
        [.systemSmall, .systemMedium]
        #endif
    }
}

struct ContinueLearningEntryView: View {
    let entry: LearnFRCEntry

    @Environment(\.widgetFamily) private var family

    var body: some View {
        ContinueLearningContent(entry: entry, family: family)
            .pitStyled()
            .widgetURL(entry.upNext.url)
            .containerBackground(for: .widget) {
                if family.isAccessory { Color.clear } else { WidgetPit.Palette.ground }
            }
    }
}

/// Picks the layout for a family. Takes the family as a value so previews can show any size.
struct ContinueLearningContent: View {
    let entry: LearnFRCEntry
    let family: WidgetFamily

    @Environment(\.widgetContentMargins) private var margins

    var body: some View {
        switch family {
        #if os(iOS)
        case .accessoryRectangular:
            ContinueRectangular(upNext: entry.upNext)
                .dynamicTypeSize(...DynamicTypeSize.xLarge)
        case .accessoryInline:
            ContinueInline(upNext: entry.upNext)
        #endif
        case .systemSmall:
            ContinueSmall(upNext: entry.upNext)
                .padding(margins.scaled(0.9, min: 12))
                .dynamicTypeSize(...DynamicTypeSize.xLarge)
        default:
            ContinueMedium(upNext: entry.upNext, week: entry.week)
                .padding(margins.scaled(0.9, min: 12))
                .dynamicTypeSize(...DynamicTypeSize.xLarge)
        }
    }
}

// MARK: - Small

/// The small one, straight on the ground: a lit LED and the department, the lesson's title,
/// and how long it takes.
struct ContinueSmall: View {
    let upNext: UpNext

    @Environment(\.pitStyle) private var style

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            ContinueHead(upNext: upNext)
            Text(upNext.title)
                .widgetTitle(17)
                .foregroundStyle(style.ink)
                .lineLimit(3)
                .minimumScaleFactor(0.8)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, 8)
            Spacer(minLength: 6)
            if let minutes = upNext.minutesText {
                WidgetLabel(minutes)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(upNext.spokenSummary)
        .accessibilityAddTraits(.isLink)
    }
}

/// The line above the title: a lit LED (this is where you are) and the department, or
/// "LearnFRC" before a lesson is chosen.
struct ContinueHead: View {
    let upNext: UpNext

    var body: some View {
        HStack(spacing: 8) {
            WidgetLED(on: !upNext.isPlaceholder)
            WidgetLabel(upNext.department.isEmpty ? upNext.kicker : upNext.department)
                .lineLimit(1)
        }
    }
}

// MARK: - Medium

/// The medium one: the small one's words on the left, the go button's face on the right, and
/// the week's count under the title.
struct ContinueMedium: View {
    let upNext: UpNext
    let week: WeekStatus

    @Environment(\.pitStyle) private var style

    var body: some View {
        HStack(alignment: .bottom, spacing: 14) {
            VStack(alignment: .leading, spacing: 0) {
                ContinueHead(upNext: upNext)
                ViewThatFits(in: .vertical) {
                    titleBlock(lines: 2, module: true)
                    titleBlock(lines: 2, module: false)
                    titleBlock(lines: 2, module: false, size: 17)
                    titleBlock(lines: 1, module: false)
                }
                .padding(.top, 8)
                Spacer(minLength: 6)
                weekNote
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            GoButtonFace(title: upNext.action, size: 15)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(upNext.spokenSummary) \(week.spokenSummary).")
        .accessibilityAddTraits(.isLink)
    }

    private func titleBlock(lines: Int, module: Bool, size: CGFloat = 19) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(upNext.title)
                .widgetTitle(size)
                .foregroundStyle(style.ink)
                .lineLimit(lines)
                .minimumScaleFactor(0.85)
                .fixedSize(horizontal: false, vertical: true)
            if module, !upNext.module.isEmpty {
                WidgetLabel(upNext.module, size: 12)
                    .lineLimit(1)
                    .truncationMode(.tail)
            }
        }
    }

    /// "3 of 5 this week": the count, never a countdown.
    private var weekNote: some View {
        HStack(alignment: .firstTextBaseline, spacing: 5) {
            Text(week.figure)
                .font(WidgetFonts.label(13))
                .monospacedDigit()
                .foregroundStyle(style.ink)
                .widgetAccentable()
            WidgetLabel(week.label)
                .lineLimit(1)
                .layoutPriority(-1)
        }
    }
}

// MARK: - Lock Screen

#if os(iOS)
/// Lock Screen, rectangular: "Next lesson" (and its length) over the lesson title.
struct ContinueRectangular: View {
    let upNext: UpNext

    private var head: String {
        if upNext.isPlaceholder { return upNext.kicker }
        return upNext.isFirst ? "Start here" : "Next lesson"
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 1) {
            HStack(spacing: 4) {
                Image(systemName: "book.pages")
                    .font(.system(size: 11, weight: .semibold))
                Text([head, upNext.minutesText].compactMap { $0 }.joined(separator: " · "))
                    .font(WidgetFonts.label(12, relativeTo: .caption2))
                    .lineLimit(1)
                    .minimumScaleFactor(0.75)
            }
            .widgetAccentable()
            Text(upNext.title)
                .widgetTitle(15.5)
                .lineLimit(2)
                .minimumScaleFactor(0.8)
                .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(upNext.spokenSummary)
    }
}

/// Lock Screen, one line above the clock.
struct ContinueInline: View {
    let upNext: UpNext

    var body: some View {
        Label(upNext.isPlaceholder ? "Pick your next lesson" : "Next: \(upNext.title)", systemImage: "book.pages")
            .accessibilityLabel(upNext.spokenSummary)
    }
}
#endif

// MARK: - Helpers

extension WidgetFamily {
    /// Lock Screen and other accessory families (none on macOS).
    var isAccessory: Bool {
        #if os(iOS)
        switch self {
        case .accessoryCircular, .accessoryRectangular, .accessoryInline: true
        default: false
        }
        #else
        false
        #endif
    }
}

extension EdgeInsets {
    /// The system's widget margins, tightened a little for layouts that sit on the ground.
    func scaled(_ factor: CGFloat, min minimum: CGFloat) -> EdgeInsets {
        func s(_ v: CGFloat) -> CGFloat { Swift.max(minimum, (v * factor).rounded()) }
        return EdgeInsets(top: s(top), leading: s(leading), bottom: s(bottom), trailing: s(trailing))
    }
}

// MARK: - Previews

#Preview("Small", as: .systemSmall) {
    ContinueLearningWidget()
} timeline: {
    WidgetPreviewData.entry(WidgetPreviewData.sample)
    WidgetPreviewData.entry(WidgetPreviewData.empty)
    WidgetPreviewData.entry(WidgetPreviewData.longTitle)
    WidgetPreviewData.entry(WidgetPreviewData.noLesson)
}

#Preview("Medium", as: .systemMedium) {
    ContinueLearningWidget()
} timeline: {
    WidgetPreviewData.entry(WidgetPreviewData.sample)
    WidgetPreviewData.entry(WidgetPreviewData.empty)
    WidgetPreviewData.entry(WidgetPreviewData.longTitle)
    WidgetPreviewData.entry(WidgetPreviewData.goalMet)
}

#if os(iOS)
#Preview("Lock Screen, rectangular", as: .accessoryRectangular) {
    ContinueLearningWidget()
} timeline: {
    WidgetPreviewData.entry(WidgetPreviewData.sample)
    WidgetPreviewData.entry(WidgetPreviewData.empty)
    WidgetPreviewData.entry(WidgetPreviewData.longTitle)
}

#Preview("Lock Screen, inline", as: .accessoryInline) {
    ContinueLearningWidget()
} timeline: {
    WidgetPreviewData.entry(WidgetPreviewData.sample)
}
#endif
